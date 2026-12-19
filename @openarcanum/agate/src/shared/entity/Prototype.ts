import type Manager from './Manager'
import type { GameObjectOptions } from '../serialize/GameObject'
import Components from './components'
import Entity, { type ComponentConstructor, type ComponentPrototype } from './Entity'
import Component from './components/Component'
import Utils from '../misc/Utils'
import { entityDocument, isRecord, type RawEntityDocument } from './EntityData'

const proxyApply = Reflect.apply,
  proxyWeakMap = WeakMap,
  proxyGet = WeakMap.prototype.get,
  proxySet = WeakMap.prototype.set,
  proxyHas = WeakMap.prototype.has
const proxyTargets = new proxyWeakMap<object, object>()
interface NativeProxyGetMint {
  readonly target: object
  readonly handler: object
  readonly get: Function
}
const nativeProxyConstructor = Proxy,
  nativeProxyGlobal = globalThis,
  nativeProxyReflect = Reflect,
  nativeProxyReflectGet = Reflect.get,
  nativeProxyDescriptor = Object.getOwnPropertyDescriptor,
  nativeProxyOwn = Object.hasOwn,
  nativeProxyParent = Object.getPrototypeOf,
  nativeProxyHandlerPrototype = Object.prototype,
  nativeProxyGets = new proxyWeakMap<object, NativeProxyGetMint>()
/** Consumed get-trap metadata only. The caller must independently prove the
 * complete target/prototype/fallback DATA lookup before executing the proxy.
 * No Node classifier, getter, supplied callback or property read is invoked. */
export function readPrototypeNativeComponentGetTarget(value: unknown): object | null {
  try {
    if (!value || (typeof value !== 'object' && typeof value !== 'function')) return null
    const mint = proxyApply(proxyGet, nativeProxyGets, [value]) as NativeProxyGetMint | undefined
    if (!mint) return null
    // property() below uses the live lexical Reflect.get. Descriptor checks must
    // precede that lexical identity read so an accessor is never used to admit it.
    const global = nativeProxyDescriptor(nativeProxyGlobal, 'Reflect')
    if (!global || !nativeProxyOwn(global, 'value') || global.value !== nativeProxyReflect) return null
    if (Reflect !== nativeProxyReflect) return null
    const reflectGet = nativeProxyDescriptor(nativeProxyReflect, 'get'),
      get = nativeProxyDescriptor(mint.handler, 'get')
    if (
      !reflectGet ||
      !nativeProxyOwn(reflectGet, 'value') ||
      reflectGet.value !== nativeProxyReflectGet ||
      !get ||
      !nativeProxyOwn(get, 'value') ||
      get.value !== mint.get
    )
      return null
    return mint.target
  } catch {
    return null
  }
}

/** The private handler forwards descriptor operations when its prototype
 * supplies no traps. Unknown proxies never expose a placement write target. */
export function readPrototypeNativeDescriptorTarget(value: object): object | null {
  const mint = proxyApply(proxyGet, nativeProxyGets, [value]) as NativeProxyGetMint | undefined
  if (
    !mint ||
    nativeProxyParent(mint.handler) !== nativeProxyHandlerPrototype ||
    nativeProxyDescriptor(nativeProxyHandlerPrototype, 'getOwnPropertyDescriptor') ||
    nativeProxyDescriptor(nativeProxyHandlerPrototype, 'defineProperty') ||
    nativeProxyDescriptor(nativeProxyHandlerPrototype, 'deleteProperty') ||
    nativeProxyDescriptor(nativeProxyHandlerPrototype, 'isExtensible')
  )
    return null
  return mint.target
}

interface ProxyNode {
  _prototype?: ProxyNode
  _parent?: ProxyNode
  _originalData?: object
  _propName?: string
  entity?: Entity
}
interface Settable extends ProxyNode {
  set(value: unknown): unknown
  toPlainObject(): unknown
}
function isObject(value: unknown): value is object {
  return value !== null && typeof value === 'object'
}
function node(value: unknown): ProxyNode | undefined {
  return isObject(value) ? value : undefined
}
function property(object: object, key: PropertyKey): unknown {
  const reflect = Reflect,
    get = reflect.get
  if (get === nativeProxyReflectGet) return (object as Record<PropertyKey, unknown>)[key]
  return proxyApply(get, reflect, [object, key])
}
function componentClass(name: string) {
  return Object.prototype.hasOwnProperty.call(Components, name)
    ? Components[name as keyof typeof Components]
    : undefined
}

export default class Prototype extends Entity {
  constructor(manager: Manager, options: GameObjectOptions = {}) {
    super(manager, options)
  }
  /** Pools may contain the last instance proxy. Reset its target before init()
   * assigns a new owner: old handlers/parent links must not publish bootstrap
   * writes or retain omitted fields and observers across prototypes. */
  static resetPooledComponent(component: Component, Constructor: ComponentConstructor): Component {
    const target = (proxyApply(proxyGet, proxyTargets, [component]) || component) as Component
    if (
      !proxyApply(proxyHas, proxyTargets, [component]) &&
      !Object.hasOwn(target, 'entity') &&
      !Object.hasOwn(target, '_originalData')
    )
      return target
    const keys = Reflect.ownKeys(target)
    if (
      !Object.isExtensible(target) ||
      keys.some(key => Object.getOwnPropertyDescriptor(target, key)?.configurable !== true)
    )
      throw new Error('Pooled component has immutable stale state')
    const defaults = new Constructor()
    for (const key of keys) Reflect.deleteProperty(target, key)
    Object.defineProperties(target, Object.getOwnPropertyDescriptors(defaults))
    return target
  }
  /** Internal structural admission only: unwrap only a proxy created by this
   * module. This grants no allocation, lineage or mutable write authority. */
  static componentStructureTarget(component: object): object | null {
    return proxyApply(proxyGet, proxyTargets, [component]) ?? null
  }
  onAddComponent(
    name: string,
    data: Record<string, unknown>,
    component: Component,
    _prototype?: ComponentPrototype | null,
  ): Component {
    Prototype.setPropertiesFromData(name, data, component)
    return component
  }
  static addComponentsToEntity(
    entity: Entity,
    data: RawEntityDocument,
    prototype: Prototype,
  ): Record<string, Component> {
    const instanceType = data.Base?.type,
      prototypeType = prototype.base?.type
    if (typeof instanceType === 'string' && typeof prototypeType === 'string' && instanceType !== prototypeType)
      return Prototype.addNativeCrossTypeComponents(entity, data, prototype)
    const components: Record<string, Component> = {}
    for (const [key, raw] of Object.entries(data)) {
      const Constructor = componentClass(key)
      if (!Constructor) {
        Utils.logError(`Unknown component: ${key}`)
        continue
      }
      if (!isRecord(raw)) throw new TypeError(`Converted component ${key} must be an object.`)
      components[key] = entity.addComponent(Constructor, raw, prototype)
    }
    for (const Constructor of prototype.components) {
      if (entity.components.includes(Constructor)) continue
      const key = Constructor.componentName || Constructor.name
      components[key] = entity.addComponent(Constructor, {}, prototype)
    }
    return components
  }
  /** Native serialized instances retain their own type independently of the
   * numeric prototype ID. Food using a Generic PRO is verified in the original
   * loader and accessor; its compatible slots have already been resolved by
   * the converter. Do not add Generic components or inherit its named fields.
   * Other type pairs remain unsupported until their runtime contract is known. */
  private static addNativeCrossTypeComponents(
    entity: Entity,
    data: RawEntityDocument,
    prototype: Prototype,
  ): Record<string, Component> {
    const invalid = (detail: string): never => {
      throw new Error(`Native cross-type entity requires a complete Food document from a Generic prototype: ${detail}`)
    }
    if (data.Base?.type !== 'Food' || prototype.base.type !== 'Generic') invalid('unsupported type pair')
    const base = data.Base!,
      names = ['Base', 'Visual', 'Spell', 'Item', 'Food']
    if (
      Object.keys(data).length !== names.length ||
      names.some(name => !Object.hasOwn(data, name) || !isRecord(data[name]))
    )
      invalid('component families')
    if (
      !Number.isSafeInteger(base.prototype) ||
      base.prototype !== prototype.base.prototype ||
      entity.manager.prototypes.get(String(base.prototype)) !== prototype
    )
      invalid('numeric prototype identity')
    const flags = (value: unknown) => Array.isArray(value) && value.every(flag => typeof flag === 'string')
    const point = (value: unknown) =>
      Array.isArray(value) && value.length === 2 && value.every(n => typeof n === 'number' && Number.isFinite(n))
    const item = data.Item as Record<string, unknown>,
      food = data.Food as Record<string, unknown>,
      visual = data.Visual as Record<string, unknown>,
      spell = data.Spell as Record<string, unknown>
    if (
      !point(base.location) ||
      !point(base.offset) ||
      !flags(base.flags) ||
      !flags(item.flags) ||
      !flags(food.flags) ||
      !flags(spell.flags) ||
      !isRecord(visual.classes) ||
      !isRecord(visual.classes.current) ||
      !isRecord(visual.render)
    )
      invalid('resolved component data')
    const components: Record<string, Component> = {}
    for (const name of names) {
      const Constructor = componentClass(name)!,
        raw = data[name] as Record<string, unknown>
      // These baselines are neither manager prototypes nor pooled components.
      // Each owns a typed snapshot so vectors/flags and nested change paths keep
      // their normal APIs without borrowing another entity's mutable defaults.
      const baseline = new Constructor()
      Prototype.setPropertiesFromData(Entity.componentToName(Constructor), structuredClone(raw), baseline)
      const resolved: ComponentPrototype = {
        wrapComponent(key, values, component) {
          return Prototype.wrapComponentToProxy(key, values, component, baseline)
        },
      }
      components[name] = entity.addComponent(Constructor, raw, resolved)
    }
    return components
  }
  static createPrototypeComponentsFromData(prototype: Prototype, data: RawEntityDocument): Record<string, Component> {
    const components: Record<string, Component> = {}
    for (const [key, raw] of Object.entries(data)) {
      const Constructor = componentClass(key)
      if (!Constructor) {
        Utils.logError(`Unknown component: ${key}`)
        continue
      }
      if (!isRecord(raw)) throw new TypeError(`Converted component ${key} must be an object.`)
      if (key === 'Npc' && !raw.waypoints) raw.waypoints = []
      if (key === 'Visual') {
        if (!isRecord(raw.render)) raw.render = {}
        const render = raw.render as Record<string, unknown>
        if (!render.flags) render.flags = []
      }
      components[key] = prototype.addComponent(Constructor, raw, null)
    }
    return components
  }
  loadComponents(raw: unknown): void {
    Prototype.createPrototypeComponentsFromData(this, entityDocument(raw))
  }
  static dispatchPropertyChange(object: ProxyNode, key: PropertyKey, value: unknown): void {
    if (
      typeof key !== 'string' ||
      (!Prototype.isSetableObject(object) && !Prototype.isPrototypeProperty(key, object._prototype))
    )
      return
    const path: string[] = []
    let current: ProxyNode | undefined = object
    let entity: Entity | undefined
    while (current) {
      const name = current._prototype?._propName
      if (name) path.unshift(name)
      if (current.entity) entity = current.entity
      current = current._parent
    }
    if (!entity) return
    let changes: Record<string, unknown> = entity.getUpdateState()
    for (const name of path) {
      if (!isRecord(changes[name])) changes[name] = {}
      changes = changes[name] as Record<string, unknown>
    }
    changes[key] = value
    entity.triggerUpdate()
  }
  static isSetableObject(value: unknown): value is Settable {
    return (
      isObject(value) &&
      typeof property(value, 'set') === 'function' &&
      typeof property(value, 'toPlainObject') === 'function'
    )
  }
  static setPropertyFromData(name: PropertyKey, value: unknown, target: object): void {
    const previous = property(target, name)
    if (Prototype.isSetableObject(previous)) previous.set(value)
    else Reflect.set(target, name, value)
  }
  static setPropertiesFromData(name: string, data: unknown, target: object): void {
    if (isRecord(data)) {
      for (const [key, value] of Object.entries(data)) {
        const previous = property(target, key)
        if (Prototype.isSetableObject(previous)) {
          previous.set(value)
          data[key] = previous.toPlainObject()
          Reflect.set(previous, '_originalData', data[key])
          Reflect.set(previous, '_propName', key)
        } else if (Array.isArray(value)) Reflect.set(target, key, structuredClone(value))
        else if (isObject(value)) {
          const nested = isObject(previous) ? previous : {}
          Reflect.set(target, key, nested)
          Prototype.setPropertiesFromData(key, value, nested)
        } else Reflect.set(target, key, value)
      }
    }
    Reflect.set(target, '_originalData', data)
    Reflect.set(target, '_propName', name)
  }
  wrapComponent(name: string, data: Record<string, unknown>, component: Component): Component {
    const prototype = node(property(this, name))
    if (!prototype) throw new Error(`Prototype is missing component ${name}.`)
    return Prototype.wrapComponentToProxy(name, data, component, prototype)
  }
  static canBeProxified(key: PropertyKey, value: unknown, prototype: unknown): boolean {
    return isObject(value) && Prototype.isPrototypeProperty(key, prototype)
  }
  static isValueObject(value: unknown): value is object {
    return isObject(value)
  }
  static isPrototypeProperty(key: PropertyKey, prototype: unknown): boolean {
    const original = node(prototype)?._originalData
    return !!original && key in original
  }
  static wrapComponentToProxy<T extends object>(
    name: string,
    raw: unknown,
    object: T,
    prototype: ProxyNode,
    parent: ProxyNode = object,
  ): T {
    // Pools return the previous proxy. Load its actual target so initialization
    // cannot publish changes through the old entity or stack proxy handlers.
    object = (proxyApply(proxyGet, proxyTargets, [object]) || object) as T
    parent = proxyApply(proxyGet, proxyTargets, [parent]) || parent
    if (Prototype.isSetableObject(prototype) && Prototype.isSetableObject(object)) object.set(raw)
    else {
      const data = isRecord(raw) ? raw : {}
      const prototypeData = prototype._originalData || {}
      for (const key of new Set([...Object.keys(prototypeData), ...Object.keys(data)])) {
        let value = data[key]
        // Ordinary JSON arrays replace a whole collection, including an
        // explicit empty array. They are not sparse object-property overrides.
        // Copy inherited arrays too, so inventories/key lists belong to an
        // instance. Flags, locations and waypoint lists keep their set() API.
        const inheritedValue = property(prototype, key)
        if (
          (Array.isArray(value) || (value === undefined && Array.isArray(property(prototypeData, key)))) &&
          !Prototype.isSetableObject(property(object, key)) &&
          !Prototype.isSetableObject(inheritedValue)
        ) {
          Reflect.set(object, key, structuredClone(value === undefined ? property(prototypeData, key) : value))
          continue
        }
        if (value === undefined) {
          const inherited = property(prototype, key)
          if (Prototype.isSetableObject(inherited)) value = inherited._originalData || inherited.toPlainObject()
          else if (isRecord(property(prototypeData, key))) value = {}
          else {
            Reflect.deleteProperty(object, key)
            continue
          }
        }
        if (Prototype.canBeProxified(key, value, prototype)) {
          const parentPrototype = node(property(prototype, key))
          if (!parentPrototype) {
            Prototype.setPropertyFromData(key, value, object)
            continue
          }
          let nested = property(object, key)
          if (!isObject(nested)) {
            const Constructor: unknown = property(parentPrototype, 'constructor')
            nested = typeof Constructor === 'function' ? Reflect.construct(Constructor, []) : {}
          }
          Reflect.set(
            object,
            key,
            Prototype.wrapComponentToProxy(key, value, nested as object, parentPrototype, object),
          )
        } else Prototype.setPropertyFromData(key, value, object)
      }
    }
    Reflect.set(object, '_prototype', prototype)
    if (object !== parent) Reflect.set(object, '_parent', parent)
    const handler: ProxyHandler<T> = {
      get(target, key) {
        const value = property(target, key)
        if (value !== undefined) return value
        const inherited = node(property(target, '_prototype'))
        return inherited ? property(inherited, key) : undefined
      },
      set(target, key, value: unknown) {
        // Fixed Source allocation identities must refuse before update dispatch
        // or nested wrapping. Exact SameValue writes are inert no-ops.
        const own = Object.getOwnPropertyDescriptor(target, key)
        if (own && Object.hasOwn(own, 'value') && own.configurable === false && own.writable === false)
          return Object.is(own.value, value)
        const inherited = node(property(target, '_prototype'))
        if (
          Array.isArray(value) &&
          !Prototype.isSetableObject(property(target, key)) &&
          !Prototype.isSetableObject(inherited && property(inherited, key))
        ) {
          const copy = structuredClone(value)
          Prototype.dispatchPropertyChange(target, key, copy)
          Reflect.set(target, key, copy)
          return true
        }
        if (isObject(value) && Prototype.isPrototypeProperty(key, inherited)) {
          const childPrototype = inherited && node(property(inherited, key))
          if (childPrototype) {
            const previous = property(target, key)
            Reflect.set(
              target,
              key,
              Prototype.wrapComponentToProxy(
                String(key),
                value,
                isObject(previous) ? previous : {},
                childPrototype,
                target,
              ),
            )
            return true
          }
        }
        Prototype.dispatchPropertyChange(target, key, value)
        Reflect.set(target, key, value)
        return true
      },
    }
    const Constructor = Proxy,
      result = new Constructor(object, handler)
    proxyApply(proxySet, proxyTargets, [result, object])
    // Only the actual native constructor keeps this handler private. An
    // unknown replacement may capture/change it and receives no native mint.
    if (Constructor === nativeProxyConstructor)
      proxyApply(proxySet, nativeProxyGets, [
        result,
        { target: object, handler, get: nativeProxyDescriptor(handler, 'get')!.value as Function },
      ])
    return result
  }
  extendEntity(entity: Entity, data: RawEntityDocument): Entity {
    Prototype.addComponentsToEntity(entity, data, this)
    return entity
  }
}
