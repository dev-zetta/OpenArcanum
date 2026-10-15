import type GameEngine from '../GameEngine'
import type EventEmitter from '../misc/EventEmitter'
import type System from './System'
import type AssetLoader from '../assets/AssetLoader'
import Entity, { type ComponentConstructor } from './Entity'
import Component from './components/Component'
import Components from './components'
import UID from './UID'
import Prototype from './Prototype'
import Utils from '../misc/Utils'
import EntityUtils from './Utils'
import Systems from './systems'
import ObjectPool from './ObjectPool'
import Messenger from './Messenger'
import { entityDocument, isRecord } from './EntityData'

type ComponentToken = ComponentConstructor | string
interface EntityGroup { components: ComponentToken[]; entities: Entity[] }
export interface StagedEntityAllocation { readonly entity: Entity; dispose(): void }
export interface StagedEntityRegistration {
  readonly entities: readonly Entity[]
  /** Exact registry installed by apply(), for other participants' preflight. */
  readonly entityRegistry: ReadonlyMap<string, Entity>
  apply(): void
  rollback(): void
  /** Check the complete current registration before a surrounding commit. */
  preflight(): void
  /** Irreversible notification, called only after the surrounding commit. */
  publish(): void
}
interface StagedEntityRecord {
  readonly kind: 'authority' | 'npc-presentation'
  readonly id: string
  readonly entity: Entity
  readonly prototypeId: string
  readonly prototype: Prototype
  readonly triggerUpdate: PropertyDescriptor | undefined
  allocation: StagedEntityAllocation
  state: 'staged' | 'applied' | 'published' | 'disposed'
  constructing: boolean
  readonly ownedComponents: { name: string; component: Component }[]
  registration?: object
}
interface RegistrationWrite { owner: object; key: PropertyKey; before: PropertyDescriptor; after: PropertyDescriptor }
const sameDescriptor = (left: PropertyDescriptor | undefined, right: PropertyDescriptor | undefined): boolean =>
  !!left && !!right && left.value === right.value && left.get === right.get && left.set === right.set &&
  left.writable === right.writable && left.configurable === right.configurable && left.enumerable === right.enumerable
function mapGuard<K, V>(map: Map<K, V>): () => boolean {
  const entries = [...map]
  return () => map.size === entries.length && [...map].every(([key, value], index) => key === entries[index][0] && value === entries[index][1])
}
function arrayGuard(array: readonly unknown[]): () => boolean {
  const keys = Reflect.ownKeys(array), descriptors = keys.map(key => Object.getOwnPropertyDescriptor(array, key))
  return () => {
    const current = Reflect.ownKeys(array)
    return current.length === keys.length && current.every((key, index) => key === keys[index] && sameDescriptor(Object.getOwnPropertyDescriptor(array, key), descriptors[index]))
  }
}

export default class Manager {
  static ENTITY_CREATED = 'Manager#ENTITY_CREATED'
  static ENTITY_REMOVE = 'Manager#ENTITY_REMOVE'
  static COMPONENT_ADDED = 'Manager#COMPONENT_ADDED'
  static COMPONENT_REMOVE = 'Manager#COMPONENT_REMOVE'
  gameEngine: GameEngine
  updateCounter = 0
  lastUpdate = 0
  entities = new Map<string, Entity>()
  prototypes = new Map<string, Prototype>()
  systems = new Map<string, System>()
  dirtyEntities = new Map<string, Entity>()
  messenger = new Messenger()
  componentPools = new Map<string, ObjectPool<Component>>()
  entityPool: ObjectPool<Entity, [Manager]>
  tags = new Map<string, Map<string, Entity>>()
  groups = new Map<string, EntityGroup>()
  dynamicEntities = new Map<string, Entity>()
  private readonly stagedEntities = new WeakMap<Entity, StagedEntityRecord>()
  private readonly stagedAllocations = new WeakMap<StagedEntityAllocation, StagedEntityRecord>()
  private readonly stagedIds = new Map<string, StagedEntityRecord>()
  private readonly presentationPools = new WeakMap<Component, ObjectPool<Component>>()

  constructor(gameEngine: GameEngine) {
    this.gameEngine = gameEngine
    this.entityPool = new ObjectPool<Entity, [Manager]>(Entity, this)
    for (const [name, Constructor] of Object.entries(Systems)) {
      if (gameEngine.options.headless === true) continue
      if (gameEngine.options.standaloneMode === true && name !== 'Render') continue
      lll(`Adding entity system: ${name}`)
      this.addSystem(new Constructor(gameEngine, this))
    }
  }
  get events(): EventEmitter { return this.gameEngine.events }
  get assetLoader(): AssetLoader { return this.gameEngine.assetLoader }
  getEntityById(id: string): Entity | undefined { return this.entities.get(id) }
  getDynamicEntities(): Map<string, Entity> { return this.dynamicEntities }
  getDynamicEntity(id: string): Entity | undefined { return this.dynamicEntities.get(id) }
  removeEntity(candidate: Entity | null | undefined): void {
    if (candidate && this.unpublished(candidate)) throw new Error('Cannot remove an unpublished staged entity')
    const entity = candidate && this.entities.get(candidate.id)
    if (!entity) throw new Error('Tried to remove entity not in list')
    this.removeAllComponentsFromEntity(entity)
    this.triggerEvent(Manager.ENTITY_REMOVE, entity)
    this.entities.delete(entity.id)
    this.dynamicEntities.delete(entity.id)
    entity.tags.length = 0
    for (const entities of this.tags.values()) entities.delete(entity.id)
    for (const system of [...entity.systems]) system.removeEntity(entity)
    this.entityPool.release(entity)
    this.removeEntityIfDirty(entity)
  }
  removeEntityById(id: string): Entity | null { const entity = this.getEntityById(id); if (!entity) return null; this.removeEntity(entity); return entity }
  removeEntityIfDirty(entity: Entity | null | undefined): void { if (entity) this.dirtyEntities.delete(entity.id) }
  addTagToEntity(entity: Entity, tag: string): void {
    if (this.unpublished(entity)) throw new Error('Staged entity tags are sealed')
    let entities = this.tags.get(tag)
    if (!entities) { entities = new Map(); this.tags.set(tag, entities) }
    if (entities.has(entity.id)) return
    entities.set(entity.id, entity)
    entity.tags.push(tag)
  }
  removeTagFromEntity(entity: Entity, tag: string): void {
    if (this.unpublished(entity)) throw new Error('Staged entity tags are sealed')
    if (!this.tags.get(tag)?.delete(entity.id)) return
    const index = entity.tags.indexOf(tag)
    if (index !== -1) entity.tags.splice(index, 1)
  }
  private resolveComponent(token: ComponentToken): ComponentConstructor {
    if (typeof token !== 'string') return token
    const Constructor = Object.values(Components).find(candidate => Entity.componentToName(candidate) === Entity.componentToName(token))
    if (!Constructor) throw new Error(`Unknown component: ${token}`)
    return Constructor
  }
  addComponentToEntity(entity: Entity, token: ComponentToken, data: Record<string, unknown>, prototype?: Prototype | null): Component {
    const staged = this.unpublished(entity)
    if (staged && !staged.constructing) throw new Error('Staged entity components are sealed')
    const Constructor = this.resolveComponent(token)
    entity.components.push(Constructor)
    const name = Entity.componentToName(Constructor)
    const presentation = staged?.kind === 'npc-presentation', poolKey = presentation ? `presentation:${name}` : name
    let pool = this.componentPools.get(poolKey)
    if (!pool) { pool = new ObjectPool<Component>(Constructor); this.componentPools.set(poolKey, pool) }
    const allocated = pool.aquire({ entity })
    let component: Component
    try {
      if (presentation) {
        // These pools never contain prototype proxies. Reset nested locations,
        // flags and render state as well as scalar fields before reuse.
        for (const key of Reflect.ownKeys(allocated)) if (!Reflect.deleteProperty(allocated, key)) throw new Error('Presentation component has an immutable stale field')
        Object.assign(allocated, new Constructor(), { entity })
        Prototype.setPropertiesFromData(name, data, allocated)
        component = allocated
        this.presentationPools.set(component, pool)
      } else component = entity.onAddComponent(name, data, allocated, prototype)
    }
    catch (failure) {
      entity.components.splice(entity.components.lastIndexOf(Constructor), 1)
      pool.release(allocated)
      throw failure
    }
    entity.setComponent(name, component)
    if (staged) { staged.ownedComponents.push({ name, component }); return component }
    if (!(entity instanceof Prototype)) entity.setDirty()
    for (const group of this.groups.values()) {
      if (group.components.some(candidate => Entity.componentToName(candidate) === name) && entity.hasAllComponents(group.components) && !group.entities.includes(entity)) group.entities.push(entity)
    }
    this.triggerEvent(Manager.COMPONENT_ADDED, entity, Constructor)
    return component
  }
  removeAllComponentsFromEntity(entity: Entity): void { for (const component of [...entity.components].reverse()) this.removeComponentFromEntity(entity, component) }
  removeComponentFromEntity(entity: Entity, token: ComponentToken): void {
    const staged = this.unpublished(entity)
    if (staged) throw new Error('Staged entity components are sealed')
    const name = Entity.componentToName(token)
    const index = entity.components.findIndex(candidate => Entity.componentToName(candidate) === name)
    if (index === -1) return
    const Constructor = entity.components[index]
    this.triggerEvent(Manager.COMPONENT_REMOVE, entity, Constructor)
    for (const group of this.groups.values()) {
      if (!group.components.some(candidate => Entity.componentToName(candidate) === name)) continue
      const groupIndex = group.entities.indexOf(entity)
      if (groupIndex !== -1) group.entities.splice(groupIndex, 1)
    }
    entity.components.splice(index, 1)
    const component = Reflect.get(entity, name) as Component | undefined
    Reflect.deleteProperty(entity, name)
    if (component) (this.presentationPools.get(component) ?? this.componentPools.get(name))?.release(component)
    entity.setDirty()
  }
  queryComponents(components: ComponentToken[]): Entity[] { return (this.groups.get(Manager._groupKey(components)) || this._indexGroup(components)).entities }
  queryTag(tag: string): Entity[] { return [...(this.tags.get(tag)?.values() || [])] }
  poolStats(): Record<string, { used: number; size: number }> {
    const result: Record<string, { used: number; size: number }> = { entity: { used: this.entityPool.totalUsed(), size: this.entityPool.count } }
    for (const [name, pool] of this.componentPools) result[name] = { used: pool.totalUsed(), size: pool.count }
    return result
  }
  _indexGroup(components: ComponentToken[]): EntityGroup {
    const key = Manager._groupKey(components), existing = this.groups.get(key)
    if (existing) return existing
    const group = { components, entities: [...this.entities.values()].filter(entity => entity.hasAllComponents(components)) }
    this.groups.set(key, group)
    return group
  }
  triggerEvent(event: string, entity?: unknown, option?: unknown): void {
    if (entity && typeof entity === 'object' && this.unpublished(entity as Entity)) return
    this.messenger.trigger(event, entity, option)
  }
  addDirtyEntity(entity: Entity): void { if (!this.unpublished(entity)) this.dirtyEntities.set(entity.id, entity) }
  addSystem(system: System): void {
    this.systems.set(system.constructor.name, system)
    for (const entity of this.entities.values()) if (system.test(entity)) system.addEntity(entity)
  }
  getSystem(name: string): System | undefined { return this.systems.get(name) }
  removeSystem(name: string): void { const system = this.systems.get(name); this.systems.delete(name); system?.dispose() }
  cleanDirtyEntities(): void {
    for (const entity of this.dirtyEntities.values()) {
      for (const system of this.systems.values()) {
        const included = entity.systems.includes(system), eligible = system.test(entity)
        if (!included && eligible) system.addEntity(entity)
        else if (included && !eligible) system.removeEntity(entity)
      }
      entity.systemsDirty = false
    }
    this.dirtyEntities.clear()
  }
  start(): void {}
  update(time: number, elapsed: number): void {
    for (const system of this.systems.values()) {
      if (this.updateCounter % system.frequency > 0) continue
      this.cleanDirtyEntities()
      system.updateAll(elapsed)
    }
    this.updateCounter++
    this.lastUpdate = time
  }
  getNewId(_entity: Entity): string { return UID.DefaultUIDGenerator.next() }
  async loadPrototype(key: string, fileName: string): Promise<void> {
    const data = await this.assetLoader.loadJsonFile(fileName), prototype = new Prototype(this)
    prototype.loadComponents(data)
    this.prototypes.set(key, prototype)
  }
  async loadPrototypes(reload = false): Promise<void> {
    if (this.prototypes.size && !reload) return
    const dataPath = AGate.getDataPath('Prototypes'), directories = await this.assetLoader.findDirs(dataPath)
    const pending: Promise<void>[] = []
    if (Array.isArray(directories)) {
      for (const directory of directories) {
        const files = await this.assetLoader.findFiles(directory, 'json')
        if (Array.isArray(files)) for (const file of files) pending.push(this.loadPrototype(Utils.getFileBase(file), file))
      }
    } else {
      for (const [type, entries] of directories) {
        if (!(entries instanceof Map)) continue
        for (const fileName of entries.keys()) pending.push(this.loadPrototype(Utils.getFileBase(fileName), `${dataPath}/${type}/${fileName}`))
      }
    }
    await Promise.all(pending)
  }
  async newEntity(id: string, raw: unknown): Promise<Entity> {
    const data = entityDocument(raw), prototypeId = data.Base?.prototype
    const prototype = prototypeId ? this.prototypes.get(String(prototypeId)) : undefined
    if (prototypeId && !prototype) throw new Error(`Missing converted prototype: ${prototypeId}`)
    const entity = this.entityPool.aquire({})
    if (this.entities.has(id)) {
      console.warn(`Duplicate converted entity ID ${id}; retaining both records`)
      entity.sourceId = id
      do { id = `!${id}` } while (this.entities.has(id))
    }
    entity.id = id
    try {
      if (prototype) prototype.extendEntity(entity, data)
      this.entities.set(entity.id, entity)
      if (EntityUtils.isDynamic(entity)) this.dynamicEntities.set(entity.id, entity)
      this.triggerEvent(Manager.ENTITY_CREATED, entity)
      return entity
    } catch (failure) {
      // A failed setter can leave several components installed before the
      // entity reaches the registry. Unwind those allocations as well.
      try { this.removeAllComponentsFromEntity(entity) }
      finally {
        this.entities.delete(entity.id)
        this.dynamicEntities.delete(entity.id)
        this.removeEntityIfDirty(entity)
        this.entityPool.release(entity)
      }
      throw failure
    }
  }
  private unpublished(entity: Entity): StagedEntityRecord | undefined {
    const record = this.stagedEntities.get(entity)
    return record && record.state !== 'published' && record.state !== 'disposed' ? record : undefined
  }
  private assertStagingHost(kind: StagedEntityRecord['kind'] = 'authority'): void {
    if (kind === 'npc-presentation') {
      if (this.gameEngine.options.headless === true || this.gameEngine.options.standaloneMode !== true ||
          this.systems.size !== 1 || !this.systems.has('Render')) throw new Error('NPC presentation staging requires a standalone rendering manager')
    } else if (this.gameEngine.options.headless !== true || this.systems.size !== 0) throw new Error('Staged entity allocation requires a headless manager without legacy systems')
  }
  /** Construct real pooled components without exposing the allocation to any
   * ECS query, dirty registry or event observer. The prototype is already loaded. */
  stageEntity(id: string, raw: unknown): StagedEntityAllocation {
    return this.stageAllocation(id, raw, 'authority')
  }
  /** Client replicas contain only public Base/Visual data. In particular, a
   * loaded NPC prototype must not supply omitted Critter/Npc components. */
  stageNpcPresentation(id: string, raw: unknown): StagedEntityAllocation {
    const data = entityDocument(raw)
    if (Object.keys(data).length !== 2 || !Object.hasOwn(data, 'Base') || !Object.hasOwn(data, 'Visual') ||
        data.Base?.type !== 'Npc' || !isRecord(data.Visual)) throw new Error('NPC presentation requires only Base and Visual components')
    const base = data.Base, visual = data.Visual
    const keys = (value: Record<string, unknown>, allowed: readonly string[]) => Object.keys(value).every(key => allowed.includes(key))
    if (!keys(base, ['type', 'prototype', 'flags', 'location', 'offset', 'nameIndex', 'descIndex', 'material', 'soundEffect', 'category']) ||
        !keys(visual, ['classes', 'render', 'light']) || !isRecord(visual.classes) || !keys(visual.classes, ['current']) ||
        !isRecord(visual.classes.current) || !keys(visual.classes.current, ['type', 'iso', 'name', 'category', 'subcat', 'number', 'race', 'gender',
          'armor', 'shield', 'weapon', 'animation', 'version', 'side', 'stage', 'frame', 'rotation', 'variant', 'palette', 'artIdentityVersion', 'resourcePath', 'rawId']) ||
        !isRecord(visual.render) || !keys(visual.render, ['flags', 'alpha', 'color', 'scale']) ||
        visual.light !== undefined && (!isRecord(visual.light) || !keys(visual.light, ['flags', 'color', 'radius']))) throw new Error('NPC presentation contains non-public fields')
    return this.stageAllocation(id, raw, 'npc-presentation')
  }
  private stageAllocation(id: string, raw: unknown, kind: StagedEntityRecord['kind']): StagedEntityAllocation {
    this.assertStagingHost(kind)
    if (typeof id !== 'string' || !id || id.length > 1024 || id.trim() !== id || /[\x00-\x1f\x7f]/.test(id) ||
        this.entities.has(id) || this.dynamicEntities.has(id) || this.dirtyEntities.has(id) || this.stagedIds.has(id)) throw new Error('Invalid or duplicate staged entity ID')
    const data = entityDocument(structuredClone(raw)), prototypeId = data.Base?.prototype
    const prototype = prototypeId === undefined ? undefined : this.prototypes.get(String(prototypeId))
    if (!prototype || prototype.manager !== this) throw new Error(`Missing loaded staged prototype: ${prototypeId}`)
    const entity = this.entityPool.aquire({})
    entity.id = id
    // Entity pools may retain ordinary non-component instance fields. A staged
    // birth starts without another object's map, source identity or update log.
    const retained = new Set(['manager', 'id', 'components', 'tags', 'systems', 'systemsDirty', 'state'])
    try {
      for (const key of Reflect.ownKeys(entity)) if (typeof key !== 'string' || !retained.has(key)) {
        if (!Reflect.deleteProperty(entity, key)) throw new Error('Pooled entity has an immutable stale field')
      }
      delete entity.state.targetEntity; delete entity.state.nearbyEntities
    } catch (error) { this.entityPool.release(entity); throw error }
    const record: StagedEntityRecord = { kind, id, entity, prototypeId: String(prototypeId), prototype,
      triggerUpdate: Object.getOwnPropertyDescriptor(entity, 'triggerUpdate'), allocation: null!, state: 'staged', constructing: true, ownedComponents: [] }
    const allocation: StagedEntityAllocation = Object.freeze({ entity, dispose: () => this.disposeStagedEntity(record) })
    record.allocation = allocation
    this.stagedEntities.set(entity, record); this.stagedAllocations.set(allocation, record); this.stagedIds.set(id, record)
    // Prototype-backed assignments normally send Object:Update directly through
    // Entity.triggerUpdate. Keep those notifications private until publication.
    Object.defineProperty(entity, 'triggerUpdate', { value: () => {}, writable: true, configurable: true })
    try {
      if (kind === 'npc-presentation') {
        entity.authoritativeNpc = true
        entity.addComponent(Components.Base, data.Base!)
        entity.addComponent(Components.Visual, data.Visual as Record<string, unknown>)
      } else prototype.extendEntity(entity, data)
      record.constructing = false; return allocation
    }
    catch (error) { record.constructing = false; this.disposeStagedEntity(record); throw error }
  }
  private restoreStagedUpdate(record: StagedEntityRecord): void {
    if (record.triggerUpdate) Object.defineProperty(record.entity, 'triggerUpdate', record.triggerUpdate)
    else Reflect.deleteProperty(record.entity, 'triggerUpdate')
  }
  private disposeStagedEntity(record: StagedEntityRecord): void {
    if (record.state === 'disposed') return
    if (record.state !== 'staged' || this.entities.get(record.id) === record.entity) throw new Error('Only uncommitted staged entities may be disposed')
    // Release exactly the components this allocation acquired, even when a
    // rejected caller replaced an exposed component reference or constructor list.
    for (const { name } of record.ownedComponents) if (Object.getOwnPropertyDescriptor(record.entity, name)?.configurable === false) throw new Error('Staged component cannot be disposed')
    for (const { name, component } of [...record.ownedComponents].reverse()) {
      Reflect.deleteProperty(record.entity, name)
      ;(this.presentationPools.get(component) ?? this.componentPools.get(name))!.release(component)
    }
    record.entity.components.length = 0
    this.restoreStagedUpdate(record)
    this.stagedEntities.delete(record.entity)
    if (this.stagedIds.get(record.id) === record) this.stagedIds.delete(record.id)
    record.state = 'disposed'
    this.entityPool.release(record.entity)
  }
  /** One registration participant for every birth in a surrounding authority
   * transaction. No notifications escape until publish(), after its commit. */
  prepareStagedEntities(allocations: readonly StagedEntityAllocation[]): StagedEntityRegistration {
    if (!Array.isArray(allocations) || allocations.length > 4096 || new Set(allocations).size !== allocations.length) throw new Error('Invalid staged entity batch')
    const records = allocations.map(allocation => {
      const record = this.stagedAllocations.get(allocation)
      if (!record || record.allocation !== allocation || record.state !== 'staged' || record.registration) throw new Error('Invalid or consumed staged entity allocation')
      return record
    })
    // Empty batches keep the original authority-only contract. A client with
    // no births does not need a registration participant.
    if (!records.length) this.assertStagingHost()
    for (const record of records) this.assertStagingHost(record.kind)
    const writes: RegistrationWrite[] = [], beforeGuards: (() => boolean)[] = [], afterGuards: (() => boolean)[] = []
    const write = (owner: object, key: PropertyKey, value: unknown) => {
      const before = Object.getOwnPropertyDescriptor(owner, key)
      if (!before || !Object.hasOwn(before, 'value') || !before.writable) throw new Error('Staged registration requires writable own fields')
      writes.push({ owner, key, before, after: { ...before, value } })
    }
    const entities = new Map(this.entities), dynamic = new Map(this.dynamicEntities), dirty = new Map(this.dirtyEntities)
    for (const record of records) {
      if (entities.has(record.id) || dynamic.has(record.id) || dirty.has(record.id)) throw new Error('Duplicate staged registration ID')
      entities.set(record.id, record.entity); dirty.set(record.id, record.entity)
      if (EntityUtils.isDynamic(record.entity)) dynamic.set(record.id, record.entity)
      write(record.entity, 'systemsDirty', true)
    }
    write(this, 'entities', entities); write(this, 'dynamicEntities', dynamic); write(this, 'dirtyEntities', dirty)
    const groups = this.groups
    const groupRegistry = () => this.groups === groups
    beforeGuards.push(mapGuard(this.entities), mapGuard(this.dynamicEntities), mapGuard(this.dirtyEntities), mapGuard(groups), groupRegistry)
    afterGuards.push(mapGuard(entities), mapGuard(dynamic), mapGuard(dirty), mapGuard(groups), groupRegistry)
    for (const group of this.groups.values()) {
      const members = [...group.entities, ...records.map(record => record.entity).filter(entity => entity.hasAllComponents(group.components))]
      write(group, 'entities', members)
      beforeGuards.push(arrayGuard(group.entities), arrayGuard(group.components)); afterGuards.push(arrayGuard(members), arrayGuard(group.components))
    }
    const identities = records.map(record => ({ record, constructors: [...record.entity.components], components: record.entity.components.map(token => Reflect.get(record.entity, Entity.componentToName(token))),
      sourcePath: record.entity.sourcePath, base: record.entity.base, type: record.entity.base.type, prototype: record.entity.base.prototype }))
    let applied = false, finished = false, published = false
    const check = (after: boolean) => {
      for (const record of records) this.assertStagingHost(record.kind)
      for (const identity of identities) {
        const { record, constructors, components, base, sourcePath, type, prototype } = identity, entity = record.entity
        if (record.state !== (after ? 'applied' : 'staged') || this.stagedIds.get(record.id) !== record || entity.id !== record.id || entity.manager !== this ||
            entity.sourcePath !== sourcePath || entity.base !== base || base.type !== type || base.prototype !== prototype || this.prototypes.get(record.prototypeId) !== record.prototype ||
            entity.components.length !== constructors.length || entity.components.some((token, index) => token !== constructors[index] || Reflect.get(entity, Entity.componentToName(token)) !== components[index]) ||
            entity.tags.length || entity.systems.length) throw new Error('Staged entity identity was superseded')
      }
      for (const item of writes) if (!sameDescriptor(Object.getOwnPropertyDescriptor(item.owner, item.key), after ? item.after : item.before)) throw new Error('Staged registration was superseded')
      // Detached originals are checked too: rollback must not overwrite newer
      // in-place edits made through an earlier registry/query reference.
      if (beforeGuards.some(guard => !guard()) || afterGuards.some(guard => !guard())) throw new Error('Staged registration collections were superseded')
    }
    const registration: StagedEntityRegistration = {
      entities: Object.freeze(records.map(record => record.entity)),
      entityRegistry: entities,
      preflight: () => { if (finished) throw new Error('Staged registration is finished'); check(applied) },
      apply: () => {
        if (finished || applied) throw new Error('Staged registration cannot be replayed')
        let count = 0
        try {
          check(false)
          for (const item of writes) { Object.defineProperty(item.owner, item.key, item.after); count++ }
          for (const record of records) record.state = 'applied'
          applied = true
        } catch (error) {
          for (const item of writes.slice(0, count).reverse()) Object.defineProperty(item.owner, item.key, item.before)
          finished = true; throw error
        }
      },
      rollback: () => {
        if (published) throw new Error('Published staged registration cannot be rolled back')
        if (!applied) { finished = true; return }
        check(true)
        for (const item of [...writes].reverse()) Object.defineProperty(item.owner, item.key, item.before)
        for (const record of records) record.state = 'staged'
        applied = false; finished = true
      },
      publish: () => {
        if (finished || !applied) throw new Error('Only an applied staged registration may be published once')
        check(true)
        // Observers can throw; registration is already committed and must never
        // become reversible after any notification has escaped.
        finished = true; published = true
        for (const record of records) {
          record.state = 'published'; this.restoreStagedUpdate(record)
          this.stagedEntities.delete(record.entity); this.stagedIds.delete(record.id)
        }
        for (const record of records) {
          for (const token of record.entity.components) this.triggerEvent(Manager.COMPONENT_ADDED, record.entity, token)
          this.triggerEvent(Manager.ENTITY_CREATED, record.entity)
        }
      }
    }
    for (const record of records) record.registration = registration
    return registration
  }
  static _groupKey(components: ComponentToken[]): string { return components.map(Entity.componentToName).sort().join('-') }
}
