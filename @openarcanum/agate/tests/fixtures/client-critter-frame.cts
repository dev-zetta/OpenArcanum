// SPDX-License-Identifier: GPL-3.0-or-later
// Owned fixture construction only. Production allocation leases are never mocked.
function critterTerrain(...ids: string[]) {
  return { version: 1, objects: [...new Set(ids)].map(id => ({ id, wading: false })) }
}
function clientCritterManager(api: any, events: any) {
  return new api.Manager({ options: { headless: true, standaloneMode: true }, events })
}
/** Keep actual Entity.triggerUpdate connected to the fixture's current world. */
function bindClientCritterWorld(manager: any, world: any, maps: Iterable<any>) {
  if (world.entityManager !== manager) throw Error('Owned client fixture world uses another Manager')
  world.events = manager.events
  manager.gameEngine.world = world
  for (const map of maps) {
    map.world = world
    map.entityManager = manager
  }
}
function document(api: any, manager: any, record: any) {
  const type = record.base.type,
    prototypeId = type === 'Pc' ? 990001 : 990002
  if (type !== 'Pc' && type !== 'Npc') throw Error('Owned critter fixture requires Pc or Npc')
  const flags = record.base.flags?._set ?? record.base.flags ?? []
  const raw = {
    Base: {
      type,
      prototype: prototypeId,
      flags: [...flags],
      location: [record.base.location.x, record.base.location.y],
      offset: [record.base.offset?.x ?? 0, record.base.offset?.y ?? 0],
    },
  }
  if (!manager.prototypes.has(String(prototypeId))) {
    const prototype = new api.Prototype(manager)
    prototype.id = String(prototypeId)
    prototype.loadComponents(raw)
    manager.prototypes.set(String(prototypeId), prototype)
  }
  return raw
}
function presentation(entity: any, record: any) {
  for (const [key, value] of Object.entries(record))
    if (!['id', 'base', 'manager'].includes(key)) Reflect.set(entity, key, value)
  return entity
}
/** Synchronous owned fixtures use the real headless staging/registration path. */
function registerClientCritter(api: any, manager: any, record: any) {
  const allocation = manager.stageEntity(record.id, document(api, manager, record))
  const transaction = manager.prepareStagedEntities([allocation])
  transaction.apply()
  transaction.publish()
  return presentation(allocation.entity, record)
}
/** A Portal in the same real registry must have its own native allocation too.
 * Keeping a plain door DTO beside staged actors invalidates the before image. */
function registerClientPortal(api: any, manager: any, record: any) {
  if (record.base.type !== 'Portal') throw Error('Owned portal fixture requires Portal')
  const prototypeId = 990003,
    flags = record.base.flags?._set ?? record.base.flags ?? [],
    raw = {
      Base: {
        type: 'Portal',
        prototype: prototypeId,
        flags: [...flags],
        location: [record.base.location.x, record.base.location.y],
        offset: [record.base.offset?.x ?? 0, record.base.offset?.y ?? 0],
      },
      Portal: { lockDifficulty: 0, keyID: 0, notifyNPC: 0 },
    }
  if (!manager.prototypes.has(String(prototypeId))) {
    const prototype = new api.Prototype(manager)
    prototype.id = String(prototypeId)
    prototype.loadComponents(raw)
    manager.prototypes.set(String(prototypeId), prototype)
  }
  const allocation = manager.stageEntity(record.id, raw),
    transaction = manager.prepareStagedEntities([allocation])
  transaction.apply()
  transaction.publish()
  return presentation(allocation.entity, record)
}
/** Existing standalone-rendering fixtures use the normal registered allocation. */
async function allocateClientCritter(api: any, manager: any, record: any) {
  return presentation(await manager.newEntity(record.id, document(api, manager, record)), record)
}
export interface ClientCritterFrameFixtures {
  critterTerrain: typeof critterTerrain
  clientCritterManager: typeof clientCritterManager
  bindClientCritterWorld: typeof bindClientCritterWorld
  registerClientCritter: typeof registerClientCritter
  registerClientPortal: typeof registerClientPortal
  allocateClientCritter: typeof allocateClientCritter
}
module.exports = {
  critterTerrain,
  clientCritterManager,
  bindClientCritterWorld,
  registerClientCritter,
  registerClientPortal,
  allocateClientCritter,
}
