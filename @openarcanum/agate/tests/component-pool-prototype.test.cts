// SPDX-License-Identifier: GPL-3.0-or-later
import type ManagerType from '../dist-types/shared/entity/Manager'
import type Entity from '../dist-types/shared/entity/Entity'
import type { RawEntityDocument } from '../dist-types/shared/entity/EntityData'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let Manager: typeof ManagerType
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/shared/entity/Manager.ts')],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  Manager = compiled.exports.default
})
function raw(type: string, prototype: number, item: Record<string, unknown> = {}): RawEntityDocument {
  return {
    Base: { type, prototype, location: [2, 3], offset: [1, 2], flags: [], nameIndex: 123 },
    ...(type === 'Npc'
      ? { Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 }, Npc: { flags: [] } }
      : {
          Item: { parent: null, invLocation: 0, weight: 1, ...item },
          [type]: type === 'Gold' ? { quantity: 1 } : {},
        }),
  }
}
function fixture() {
  const events = new EventEmitter(),
    updates: Entity[] = [],
    created: Entity[] = [],
    documents = new Map<string, RawEntityDocument>()
  events.on('Object:Update', entity => updates.push(entity))
  const manager = new Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(id: string) {
        const document = documents.get(id)
        assert.ok(document, `missing owned prototype ${id}`)
        return structuredClone(document)
      },
    },
  } as unknown as ConstructorParameters<typeof Manager>[0])
  const map = { world: { events } } as unknown as Entity['map']
  manager.messenger.listenTo(Manager.ENTITY_CREATED, entity => created.push(entity as Entity))
  const load = async (id: string, document: RawEntityDocument) => {
    documents.set(id, document)
    await manager.loadPrototype(id, id)
    return manager.prototypes.get(id)!
  }
  const used = () => Object.fromEntries(Object.entries(manager.poolStats()).map(([id, stats]) => [id, stats.used]))
  return { manager, map, updates, created, documents, load, used }
}
test('component reads preserve a replacement Reflect.get and its receiver', async () => {
  const f = fixture(),
    document = raw('Generic', 1001)
  await f.load('1001', document)
  const entity = await f.manager.newEntity('component-reader', document)
  const descriptor = Object.getOwnPropertyDescriptor(Reflect, 'get')!
  let calls = 0,
    actualReceiver: unknown,
    currentType: unknown
  Object.defineProperty(Reflect, 'get', {
    ...descriptor,
    value(this: unknown, target: object, key: PropertyKey) {
      if (key === 'type') {
        calls++
        actualReceiver = this
        return 'Scenery'
      }
      return Reflect.apply(descriptor.value, this, [target, key])
    },
  })
  try {
    currentType = entity.base.type
  } finally {
    Object.defineProperty(Reflect, 'get', descriptor)
  }
  assert.equal(currentType, 'Scenery')
  assert.equal(calls, 1)
  assert.equal(actualReceiver === Reflect, true)
  assert.equal(entity.base.type, 'Generic')
})
test('loading Gold after disposing a staged NPC graph reuses clean components without old-owner updates', async () => {
  const f = fixture(),
    source = raw('Npc', 1001),
    child = raw('Generic', 1002, { flags: ['PrivateOld'], groundTransferSupported: true, previousOwnerData: 'private' })
  const npcPrototype = await f.load('1001', source)
  await f.load('1002', child)
  const initial = f.used(),
    allocations = [
      f.manager.stageEntity('discarded-npc', source),
      ...Array.from({ length: 7 }, (_, index) => f.manager.stageEntity(`discarded-npc#child:${index}`, child)),
    ]
  for (const allocation of allocations) allocation.entity.map = f.map
  for (const allocation of [...allocations].reverse()) allocation.dispose()
  assert.deepEqual(f.used(), initial)
  assert.equal(f.manager.entities.size, 0)
  const gold = raw('Gold', 9076)
  gold.Base!.location = [7, 8]
  gold.Base!.offset = [0, 0]
  const prototype = await f.load('9076', gold)
  assert.deepEqual(prototype.base.location.toPlainObject(), { x: 7, y: 8 })
  assert.equal(prototype.base.entity, prototype)
  assert.equal(prototype.item!.groundTransferSupported, undefined)
  assert.equal(Reflect.get(prototype.item!, 'previousOwnerData'), undefined)
  assert.deepEqual([...prototype.item!.flags], [])
  assert.deepEqual(npcPrototype.base.location.toPlainObject(), { x: 2, y: 3 })
  assert.deepEqual(f.updates, [])
  assert.deepEqual(f.created, [])
  assert.equal(f.manager.entities.size, 0)
  const allocation = f.manager.stageEntity('real-gold', { Base: { prototype: 9076 }, Gold: { quantity: 25 } })
  allocation.entity.map = f.map
  assert.equal(allocation.entity.gold!.quantity, 25)
  assert.equal(allocation.entity.item!.groundTransferSupported, undefined)
  assert.deepEqual(allocation.entity.base.location.toPlainObject(), { x: 7, y: 8 })
  allocation.dispose()
  assert.deepEqual(f.updates, [])
})
test('normal cross-prototype component reuse drops omitted capability/data fields and stale nested observers', async () => {
  const f = fixture(),
    firstRaw = raw('Generic', 2001, { groundTransferSupported: true, flags: ['OldFlag'], privateMemo: 'held' }),
    nextRaw = raw('Generic', 2002)
  nextRaw.Base = { type: 'Generic', prototype: 2002, location: [0, 0], offset: [0, 0], flags: [] }
  await f.load('2001', firstRaw)
  const nextPrototype = await f.load('2002', nextRaw)
  const first = await f.manager.newEntity('first', firstRaw)
  first.map = f.map
  let staleObserver = 0
  Object.defineProperty(first.base.location, 'observers', {
    value: [() => staleObserver++],
    writable: true,
    configurable: true,
  })
  const previousLocation = first.base.location,
    previousFlags = first.item!.flags
  f.manager.removeEntity(first)
  const updates = f.updates.length
  const next = await f.manager.newEntity('next', { Base: { prototype: 2002 } })
  next.map = f.map
  assert.equal(next, first, 'outer ECS entity remains pooled')
  assert.equal(next.item!.groundTransferSupported, undefined)
  assert.equal(Reflect.get(next.item!, 'privateMemo'), undefined)
  assert.deepEqual([...next.item!.flags], [])
  assert.equal(next.base.nameIndex, undefined)
  assert.deepEqual(next.base.location.toPlainObject(), { x: 0, y: 0 })
  assert.deepEqual(next.base.offset.toPlainObject(), { x: 0, y: 0 })
  assert.equal(next.base.entity, next)
  assert.equal(next.item!.entity, next)
  assert.equal(f.updates.length, updates)
  assert.equal(staleObserver, 0)
  assert.notEqual(next.base.location, previousLocation)
  assert.notEqual(next.item!.flags, previousFlags)
  next.base.location.x = 4
  assert.equal(f.updates.length, updates + 1)
  assert.equal(staleObserver, 0)
  assert.deepEqual(nextPrototype.base.location.toPlainObject(), { x: 0, y: 0 })
  assert.equal(nextPrototype.item!.groundTransferSupported, undefined)
})
