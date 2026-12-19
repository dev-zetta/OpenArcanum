import type Base from './components/Base'
import type Visual from './components/Visual'
import type Critter from './components/Critter'
import type Portal from './components/Portal'
import type Container from './components/Container'
import type Item from './components/Item'
import type Npc from './components/Npc'
import type Generic from './components/Generic'
import type Key from './components/Key'
import type Gold from './components/Gold'
import type Projectile from './components/Projectile'
import type Weapon from './components/Weapon'
import type Armor from './components/Armor'
import type Ammo from './components/Ammo'
import type Scenery from './components/Scenery'
import type Wall from './components/Wall'
import type Trap from './components/Trap'
import type Written from './components/Written'
import type Spell from './components/Spell'
import type Pc from './components/Pc'
import type Food from './components/Food'
import type Scroll from './components/Scroll'
import type KeyRing from './components/KeyRing'
import type Component from './components/Component'
import type System from './System'
import type Prototype from './Prototype'
import type Manager from './Manager'
import type { GameObjectParameters, GameObjectOptions } from '../serialize/GameObject'
export interface ComponentConstructor {
  new (): Component
  componentName?: string
  readonly name: string
}
/** Supplies component defaults and update tracking without requiring a loaded
 * object prototype. Native fully resolved documents use instance-owned data. */
export interface ComponentPrototype {
  wrapComponent(name: string, data: Record<string, unknown>, component: Component): Component
}

import GameObject from '../serialize/GameObject'
import Utils from '../misc/Utils'

import State from './State'

// Only bounded primitive names/results are retained, never component tokens or
// constructors. Read their actual name properties before consulting this map.
const componentNames = new Map<string, string>()
const componentNameCamelCase = Utils.camelCase

export default class Entity extends GameObject {
  declare light?: import('../../client/Light').default | null
  declare id: string
  declare sourcePath: string
  declare sourceId: string
  declare sourceComponent: string
  declare ground: boolean
  declare groundInitialLocation: [number, number]
  declare portalOpen: boolean
  /** Authoritative script state belongs to this instance, never its prototype. */
  declare scriptOff?: boolean
  /** World/session terrain state; imported flags remain the source baseline. */
  declare terrainWading?: boolean
  /** Session-owned vitals projection; original flags and prototype data stay intact. */
  declare combatLife?: import('../combat/Combat').CombatLife
  /** Client replica overlay. Native collision follows explicit corpse flags;
   * dead health alone cannot grant the default death action. */
  declare originalNpcLifecycle?: import('../render/OriginalNpcLifecycle').OriginalNpcLifecycle
  /** Client presentation is supplied by the authority, bypassing legacy AI visuals. */
  declare authoritativeNpc?: boolean
  /** Client-only native pose owns sprite frames; never a gameplay permission. */
  declare authoritativeSourcePose?: boolean
  /** Native item replicas contain public Base/Visual data only. */
  declare authoritativeItem?: boolean
  /** Native Container replicas contain public Base/Visual data only. */
  declare authoritativeContainer?: boolean
  declare authoritativeBlood?: boolean
  declare instanceData: Record<string, unknown>
  declare prototype: Prototype
  declare _update: { _totalUpdates: number; [key: string]: unknown }
  declare base: Base
  declare visual?: Visual
  declare critter?: Critter
  declare portal?: Portal
  declare container?: Container
  declare item?: Item
  declare npc?: Npc
  declare generic?: Generic
  declare key?: Key
  declare gold?: Gold
  declare projectile?: Projectile
  declare weapon?: Weapon
  declare armor?: Armor
  declare ammo?: Ammo
  declare scenery?: Scenery
  declare wall?: Wall
  declare trap?: Trap
  declare written?: Written
  declare spell?: Spell
  declare pc?: Pc
  declare food?: Food
  declare scroll?: Scroll
  declare keyRing?: KeyRing

  declare manager: Manager
  declare moved: boolean
  declare systems: Array<System>
  declare systemsDirty: boolean
  declare components: Array<ComponentConstructor>
  declare tags: Array<string>
  declare state: State

  /**
   *
   */

  /**
   *
   */

  /**
   * Systems applied to the entity.
   *
   * @property {Array[System]} systems
   */

  /**
   * Indiquate a change in components (a component was removed or added)
   * which require to re-compute entity eligibility to all systems.
   *
   * @property {Boolean} systemsDirty
   */

  /**
   * Components of the entity stored as key-value pairs.
   *
   * @property {Object} components
   */
  // Class

  /**
   * All tags that this entity currently has.
   * @type {Array.<String>}
   * @private
   */

  /**
   * @class Entity
   * @constructor
   *
   * @param manager
   * @param options
   */
  constructor(manager: Manager, options: GameObjectOptions = {}) {
    super(manager, options)

    //this.id = options.id || null

    this.systems = []
    this.components = []
    this.tags = []
    this.state = new State()
  }

  /*get id() {
    return this.base.id
  }

  set id(id) {
    this.base.id = id
  }*/

  /**
   * Re-init for pooling purposes.
   * @private
   */
  init(params: GameObjectParameters, data?: unknown) {
    delete this.authoritativeNpc
    delete this.authoritativeSourcePose
    delete this.authoritativeItem
    delete this.authoritativeContainer
    delete this.authoritativeBlood
    delete this.scriptOff
    delete this.terrainWading
    delete this.combatLife
    delete this.originalNpcLifecycle
    Reflect.deleteProperty(this, 'sourceId')
    Reflect.deleteProperty(this, 'sourcePath')
    Reflect.deleteProperty(this, '_update')
    //this.id = null
    this.components.length = 0
    this.tags.length = 0
    this.systems.length = 0

    this.systemsDirty = false
  }

  /**
   *
   * @param componentName
   * @param component
   */
  setComponent(componentName: string, component: Component) {
    Reflect.set(this, componentName, component)
  }

  /**
   * Set the systems dirty flag so the ECS knows this entity
   * needs to recompute eligibility at the beginning of next
   * tick.
   */
  setDirty() {
    if (!this.systemsDirty) {
      this.systemsDirty = true

      // notify to parent ECS that this entity needs to be tested next tick
      this.manager.addDirtyEntity(this)
    }
  }
  /**
   * Add a system to the entity.
   *
   * @private
   * @param {System} system The system to add.
   */
  addSystem(system: System) {
    this.systems.push(system)
  }
  /**
   * Remove a system from the entity.
   *
   * @private
   * @param  {Manager} system The system reference to remove.
   */
  removeSystem(system: System) {
    let index = this.systems.indexOf(system)

    if (index !== -1) {
      Utils.fastSplice(this.systems, index, 1)
    }
  }

  /**
   *
   * @param component
   * @returns {string | *}
   */
  static componentToName(component: ComponentConstructor | string | Component): string {
    const name =
      typeof component === 'string'
        ? component
        : typeof component === 'function'
          ? component.componentName || component.name
          : component.constructor.name
    const camelCase = Utils.camelCase
    if (typeof name !== 'string' || name.length > 256 || camelCase !== componentNameCamelCase)
      return Reflect.apply(camelCase, Utils, [name])
    const cached = componentNames.get(name)
    if (cached !== undefined) return cached
    const result = Reflect.apply(camelCase, Utils, [name])
    if (componentNames.size >= 128) componentNames.delete(componentNames.keys().next().value!)
    componentNames.set(name, result)
    return result
  }

  /**
   *
   * @param component
   * @param componentName
   * @param componentData
   * @param prototype
   * @returns {Proxy<Object>}
   */
  onAddComponent(
    componentName: string,
    componentData: Record<string, unknown>,
    component: Component,
    prototype?: ComponentPrototype | null,
  ) {
    //lll(componentName, componentData, component, prototype)

    return prototype
      ? prototype.wrapComponent(componentName, componentData, component)
      : Object.assign(component, componentData)
  }

  /**
   * Add a component to the entity.
   *
   * @param componentClass
   * @param componentData
   * @param prototype
   */
  addComponent(
    componentClass: ComponentConstructor | string,
    componentData: Record<string, unknown>,
    prototype?: ComponentPrototype | null,
  ) {
    return this.manager.addComponentToEntity(this, componentClass, componentData, prototype)
  }

  /**
   * Remove a component from the entity. To preserve performances, we
   * simple set the component property to `undefined`. Therefore the
   * property is still enumerable after a call to removeComponent()
   *
   * @param componentClass
   */
  removeComponent(componentClass: ComponentConstructor | string) {
    this.manager.removeComponentFromEntity(this, componentClass)
  }

  /**
   * Update a component field by field, NOT recursively. If the component
   * does not exists, this method create it silently.
   *
   * @method updateComponent
   * @param  {String} name Name of the component
   * @param  {Object} data Dict of attributes to update
   * @example
   *   entity.addComponent('kite', {vel: 0, pos: {x: 1}});
   *   // entity.component.pos is '{vel: 0, pos: {x: 1}}'
   *   entity.updateComponent('kite', {angle: 90, pos: {y: 1}});
   *   // entity.component.pos is '{vel: 0, angle: 90, pos: {y: 1}}'
   */
  updateComponent(name: string, data: Record<string, unknown>) {
    let component = Reflect.get(this, name) as Record<string, unknown> | undefined

    if (!component) {
      this.addComponent(name, data)
    } else {
      for (let key in data) {
        component[key] = data[key]
      }
    }
  }
  /**
   * Update a set of components.
   *
   * @param  {Object} components Dict of components to update.
   */
  updateComponents(components: Record<string, Record<string, unknown>>) {
    for (let key in components) {
      this.updateComponent(key, components[key])
    }
  }

  /**
   * Check whether this game object has a certain component
   * @param componentClass the comp
   * @returns {Boolean} true if the gameObject contains this component
   */
  hasComponent(componentClass: ComponentConstructor | string): boolean {
    const className = typeof componentClass === `string` ? componentClass : componentClass.name
    return className in this
  }

  /**
   * Drop all components.
   */
  removeAllComponents() {
    return this.manager.removeAllComponentsFromEntity(this)
  }

  /**
   * @param {Array.<Function>} Components
   * @return {boolean} True if entity has all Components.
   */
  hasAllComponents(componentClasses: (ComponentConstructor | string)[]) {
    for (let c of componentClasses) {
      if (!this.components.some(owned => Entity.componentToName(owned) === Entity.componentToName(c))) {
        return false
      }
    }

    return true
  }

  /**
   *
   * @param componentClass
   * @returns {*}
   */
  getComponent(componentClass: ComponentConstructor | string): Component | undefined {
    const className = typeof componentClass === `string` ? componentClass : componentClass.name
    return Reflect.get(this, className) as Component | undefined
  }

  /**
   * @param {String} tag
   * @return {boolean} True if entity has tag.
   */
  hasTag(tag: string) {
    return this.tags.includes(tag)
  }

  /**
   * @param {String} tag
   * @return {Entity} This entity.
   */
  addTag(tag: string) {
    this.manager.addTagToEntity(this, tag)
    return this
  }

  /**
   * @param {String} tag
   * @return {Entity} This entity.
   */
  removeTag(tag: string) {
    this.manager.removeTagFromEntity(this, tag)
    return this
  }

  /**
   * Fire off an event on the messanger with this entity as the first parameter.
   * @param {String} eventName
   * @param {Object=} option
   */
  trigger(eventName: string, option: Record<string, unknown>) {
    this.manager.triggerEvent(eventName, this, option)
  }

  /**
   * Dispose the entity.
   *
   * @private
   */
  dispose() {
    return this.manager.removeEntity(this)
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async loadData() {
    //this.updateComponents(data)
  }

  /**
   *
   * @returns {{_totalUpdates: number}|*}
   */
  getUpdateState() {
    if (!this._update) {
      this._update = {
        _totalUpdates: 0,
      }
    }

    this._update._totalUpdates++

    return this._update
  }

  /**
   *
   */
  triggerUpdate() {
    //lll('fdfdfd', this._update)

    this.world.events.emit('Object:Update', this)
  }

  /**
   *
   * @param other
   */
  syncTo(other: Entity) {
    super.syncTo(other)
    /*this.position.copy(other.position)
    this.velocity.copy(other.velocity)
    this.width = other.width
    this.height = other.height
    this.bendingAngle = other.bendingAngle
    this.rotationSpeed = other.rotationSpeed
    this.acceleration = other.acceleration
    this.deceleration = other.deceleration*/
  }
}

// Callback-free admission for the exact warm-cache branch consumed by staged
// registration preflight. No callback/cache miss or alternate naming policy is
// approved here. The original componentToName method still executes afterward.
const nativeComponentApply = Reflect.apply,
  nativeComponentDescriptor = Object.getOwnPropertyDescriptor,
  nativeComponentOwn = Object.hasOwn,
  nativeComponentPrototype = Object.getPrototypeOf,
  nativeComponentMapGet = Map.prototype.get,
  nativeComponentMapPrototype = Map.prototype,
  nativeComponentSlice = String.prototype.slice,
  nativeComponentCode = String.prototype.charCodeAt,
  nativeComponentFromCode = String.fromCharCode,
  nativeComponentOriginal = Entity.componentToName
function nativeComponentData(value: object, key: PropertyKey): unknown {
  let current: object | null = value
  for (let depth = 0; current && depth < 32; depth++) {
    if (nativeComponentIsProxy(current)) throw new Error('Native component-name proxy is unsupported')
    const d = nativeComponentDescriptor(current, key)
    if (d) {
      if (!nativeComponentOwn(d, 'value')) throw new Error('Native component-name requires DATA')
      return d.value
    }
    current = nativeComponentPrototype(current)
  }
  if (current) throw new Error('Native component-name prototype bound')
  return undefined
}
export function readEntityNativeComponentName(component: ComponentConstructor | string): string {
  if (
    nativeComponentData(Entity, 'componentToName') !== nativeComponentOriginal ||
    nativeComponentData(Utils, 'camelCase') !== componentNameCamelCase ||
    nativeComponentPrototype(componentNames) !== nativeComponentMapPrototype ||
    nativeComponentData(componentNames, 'get') !== nativeComponentMapGet
  )
    throw new Error('Native component-name dispatch changed')
  const name =
    typeof component === 'string'
      ? component
      : typeof component === 'function'
        ? nativeComponentData(component, 'componentName') || nativeComponentData(component, 'name')
        : undefined
  if (typeof name !== 'string' || !name || name.length > 256)
    throw new Error('Native component-name primitive required')
  for (let index = 0; index < name.length; index++) {
    const code = nativeComponentApply(nativeComponentCode, name, [index]) as number,
      next = index + 1 < name.length ? (nativeComponentApply(nativeComponentCode, name, [index + 1]) as number) : 0
    if (!((code >= 97 && code <= 122) || (code >= 65 && code <= 90 && next >= 97 && next <= 122)))
      throw new Error('Native component-name ordinary ASCII domain required')
  }
  const first = nativeComponentApply(nativeComponentCode, name, [0]) as number,
    expected =
      (first >= 65 && first <= 90
        ? nativeComponentFromCode(first + 32)
        : (nativeComponentApply(nativeComponentSlice, name, [0, 1]) as string)) +
      (nativeComponentApply(nativeComponentSlice, name, [1]) as string),
    cached = nativeComponentApply(nativeComponentMapGet, componentNames, [name]) as unknown
  if (cached !== expected) throw new Error('Native component-name requires its exact warm cache result')
  return expected
}

// This role is server-only. Renderer module evaluation never acquires Node
// util; the first actual server invocation captures its builtin classifier.
let nativeComponentProxyCheck: ((value: unknown) => boolean) | undefined
function nativeComponentIsProxy(value: unknown): boolean {
  if (!nativeComponentProxyCheck) {
    const util = require('node:util') as typeof import('node:util'),
      types = nativeComponentDescriptor(util, 'types'),
      method = types && nativeComponentOwn(types, 'value') && nativeComponentDescriptor(types.value, 'isProxy')
    if (!method || !nativeComponentOwn(method, 'value') || typeof method.value !== 'function')
      throw new Error('Native component-name Proxy classifier unavailable')
    nativeComponentProxyCheck = method.value
  }
  return nativeComponentProxyCheck!(value)
}

// Pure admission for the module-owned primitive-name cache hit only. Token
// selection/Proxy admission remains with the caller; no classifier, require,
// converter or inspected function executes and a miss never warms the cache.
const nativeComponentCacheUtils = Utils,
  nativeComponentCacheUtilsBase = Object.getPrototypeOf(Utils),
  nativeComponentCacheError = Error
export function readEntityNativeComponentNameCache(name: unknown): string {
  const refuse = (): never => {
    throw new nativeComponentCacheError('Native component-name cache path is unsupported')
  }
  if (typeof name !== 'string' || !name || name.length > 256) return refuse()
  // Both constructor objects and the private cache were created by this module
  // graph. Inspect an unknown replacement superclass only by identity, never by
  // traversing it or reading its properties.
  const method = nativeComponentDescriptor(Entity, 'componentToName'),
    ownConverter = nativeComponentDescriptor(nativeComponentCacheUtils, 'camelCase')
  if (!method || !nativeComponentOwn(method, 'value') || method.value !== nativeComponentOriginal) return refuse()
  if (ownConverter) {
    if (!nativeComponentOwn(ownConverter, 'value') || ownConverter.value !== componentNameCamelCase) return refuse()
  } else {
    if (nativeComponentPrototype(nativeComponentCacheUtils) !== nativeComponentCacheUtilsBase) return refuse()
    const inherited = nativeComponentDescriptor(nativeComponentCacheUtilsBase, 'camelCase')
    if (!inherited || !nativeComponentOwn(inherited, 'value') || inherited.value !== componentNameCamelCase)
      return refuse()
  }
  if (nativeComponentPrototype(componentNames) !== nativeComponentMapPrototype) return refuse()
  const ownGet = nativeComponentDescriptor(componentNames, 'get'),
    get = ownGet ?? nativeComponentDescriptor(nativeComponentMapPrototype, 'get')
  if (!get || !nativeComponentOwn(get, 'value') || get.value !== nativeComponentMapGet) return refuse()
  for (let index = 0; index < name.length; index++) {
    const code = nativeComponentApply(nativeComponentCode, name, [index]) as number,
      next = index + 1 < name.length ? (nativeComponentApply(nativeComponentCode, name, [index + 1]) as number) : 0
    if (!((code >= 97 && code <= 122) || (code >= 65 && code <= 90 && next >= 97 && next <= 122))) return refuse()
  }
  const first = nativeComponentApply(nativeComponentCode, name, [0]) as number,
    expected =
      (first >= 65 && first <= 90
        ? nativeComponentFromCode(first + 32)
        : (nativeComponentApply(nativeComponentSlice, name, [0, 1]) as string)) +
      (nativeComponentApply(nativeComponentSlice, name, [1]) as string),
    cached = nativeComponentApply(nativeComponentMapGet, componentNames, [name]) as unknown
  if (cached !== expected) return refuse()
  return expected
}
