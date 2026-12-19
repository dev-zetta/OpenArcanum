// SPDX-License-Identifier: GPL-3.0-or-later
// The native loader permits Food instances backed by a Generic numeric PRO.
import type ManagerType from '../dist-types/shared/entity/Manager'
import type Entity from '../dist-types/shared/entity/Entity'
import type { RawEntityDocument } from '../dist-types/shared/entity/EntityData'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let Manager: typeof ManagerType, matchesOriginalSourceEntity: (entity: unknown, raw: RawEntityDocument) => boolean
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: `export { default as Manager } from './shared/entity/Manager';
    export { matchesOriginalSourceEntity } from './server/authority/OriginalSourceEntity';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-cross-type.ts',
    },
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
  Manager = compiled.exports.Manager
  matchesOriginalSourceEntity = compiled.exports.matchesOriginalSourceEntity
})
function document(type: 'Food' | 'Generic' = 'Food', prototype = 15095): RawEntityDocument {
  return {
    Base: { type, prototype, flags: ['Inventory'], location: [12, 34], offset: [1, 2], nameIndex: 5677 },
    Visual: { classes: { current: { type: 'Item', rawId: 1234 } }, render: { flags: [], scale: 100 } },
    Spell: { flags: [] },
    Item: { flags: ['Identified'], parent: 'owned:parent', invLocation: 2, weight: 9, spellManaStore: 1 },
    [type]: type === 'Food' ? { flags: [] } : { flags: [], usageBonus: 7, usageCountRemaining: 8 },
  }
}
async function fixture() {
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
        const raw = documents.get(id)
        assert.ok(raw, `missing owned prototype ${id}`)
        return structuredClone(raw)
      },
    },
  } as unknown as ConstructorParameters<typeof Manager>[0])
  const map = { world: { events } } as unknown as Entity['map']
  manager.messenger.listenTo(Manager.ENTITY_CREATED, entity => created.push(entity as Entity))
  const load = async (id: string, raw: RawEntityDocument) => {
    documents.set(id, raw)
    await manager.loadPrototype(id, id)
    return manager.prototypes.get(id)!
  }
  const generic = document('Generic')
  ;(generic.Item as Record<string, unknown>).groundTransferSupported = true
  ;(generic.Item as Record<string, unknown>).privatePrototypeMemo = 'prototype only'
  const prototype = await load('15095', generic)
  const used = () =>
    Object.fromEntries(
      Object.entries(manager.poolStats())
        .filter(([, stats]) => stats.used)
        .map(([id, stats]) => [id, stats.used]),
    )
  const types = (entity: Entity) => entity.components.map(token => token.componentName || token.name).sort()
  return { manager, map, updates, created, load, prototype, used, types }
}

test('native Food keeps its type and original numeric Generic prototype without inheriting Generic components or capabilities', async () => {
  const f = await fixture(),
    raw = document(),
    before = JSON.stringify(raw),
    entity = await f.manager.newEntity('food', raw)
  entity.map = f.map
  assert.equal(entity.base.type, 'Food')
  assert.equal(entity.base.prototype, 15095)
  assert.equal(f.manager.prototypes.get('15095') === f.prototype, true, 'canonical numeric prototype is retained')
  assert.equal(f.prototype.base.type, 'Generic')
  assert.equal(f.prototype.generic!.usageBonus, 7)
  assert.deepEqual(f.types(entity), ['Base', 'Food', 'Item', 'Spell', 'Visual'])
  assert.equal(entity.generic === undefined, true, 'Food does not acquire a Generic component')
  assert.equal(entity.item!.groundTransferSupported, undefined)
  assert.equal(Reflect.get(entity.item!, 'privatePrototypeMemo'), undefined)
  assert.equal(entity.base.entity === entity, true)
  assert.equal(entity.food!.entity === entity, true)
  assert.deepEqual(entity.base.location.toPlainObject(), { x: 12, y: 34 })
  assert.equal(entity.base.flags.has('Inventory'), true)
  assert.equal(matchesOriginalSourceEntity(entity, raw), true)
  assert.equal(JSON.stringify(raw), before)
  f.prototype.item!.weight = 777
  assert.equal(entity.item!.weight, 9, 'resolved instance owns defaults instead of borrowing mutable Generic defaults')
})

test('legacy authored prototypes without an explicit Base type still accept a typed instance and inherit components', async () => {
  const f = await fixture(),
    raw = document('Generic', 15096)
  delete raw.Base!.type
  const prototype = await f.load('15096', raw)
  const entity = await f.manager.newEntity('legacy-untyped', { Base: { type: 'Generic', prototype: 15096 } })
  entity.map = f.map
  assert.equal(prototype.base.type, undefined)
  assert.equal(entity.base.type, 'Generic')
  assert.equal(entity.base.prototype, 15096)
  assert.equal(f.manager.prototypes.get('15096') === prototype, true)
  assert.deepEqual(f.types(entity), ['Base', 'Generic', 'Item', 'Spell', 'Visual'])
  assert.equal(entity.generic!.usageBonus, 7)
  assert.equal(entity.item!.weight, 9)
  assert.deepEqual(entity.base.location.toPlainObject(), { x: 12, y: 34 })
})

test('resolved native components publish updates for the current owner and keep nested state independent', async () => {
  const f = await fixture(),
    first = await f.manager.newEntity('first-food', document()),
    second = await f.manager.newEntity('second-food', document())
  first.map = f.map
  second.map = f.map
  assert.equal(first.base.location !== second.base.location, true)
  assert.equal(first.item!.flags !== second.item!.flags, true)
  first.base.location.x = 99
  first.item!.weight = 6
  first.visual!.render.scale = 120
  assert.equal(f.updates.length, 3)
  assert.equal(
    f.updates.every(entity => entity === first),
    true,
  )
  assert.deepEqual(first.getUpdateState().base, { location: { x: 99 } })
  assert.deepEqual(first.getUpdateState().item, { weight: 6 })
  assert.deepEqual(first.getUpdateState().visual, { render: { scale: 120 } })
  assert.deepEqual(second.base.location.toPlainObject(), { x: 12, y: 34 })
  assert.equal(second.item!.weight, 9)
  assert.equal(second.visual!.render.scale, 100)
  assert.equal(f.prototype.item!.weight, 9)
  first.item!.flags.add('InstanceOnly')
  assert.equal(second.item!.flags.has('InstanceOnly'), false)
  assert.equal(f.prototype.item!.flags.has('InstanceOnly'), false)
})

test('partial cross-type documents, component leakage, changed identities and unreviewed type pairs fail closed', async () => {
  const f = await fixture(),
    initial = f.used()
  const cases: RawEntityDocument[] = [
    { Base: { type: 'Food', prototype: 15095 } },
    { ...document(), Generic: { usageBonus: 7 } },
    { ...document(), Base: { ...document().Base, prototype: '15095' } },
    { ...document(), Base: { ...document().Base, offset: undefined } },
    { ...document(), Food: {} },
    { ...document(), Base: { ...document().Base, type: 'Weapon' }, Weapon: {} },
  ]
  for (const [index, raw] of cases.entries()) {
    await assert.rejects(
      f.manager.newEntity(`bad:${index}`, raw),
      /Native cross-type entity requires a complete Food document/,
    )
    assert.equal(f.manager.entities.size, 0)
    assert.equal(f.manager.dynamicEntities.size, 0)
    assert.deepEqual(f.used(), initial)
  }
  await f.load('16000', document('Food', 16000))
  await assert.rejects(f.manager.newEntity('unsupported-reverse', document('Generic', 16000)), /unsupported type pair/)
  assert.equal(f.created.length, 0)
})

test('pool reuse switches Food and ordinary Generic components without stale observers, fields or owner updates', async () => {
  const f = await fixture(),
    first = await f.manager.newEntity('old-food', document())
  first.map = f.map
  let staleObserver = 0
  first.base.location.change(() => staleObserver++)
  first.item!.weight = 88
  first.getUpdateState().oldOwnerMemo = 'private'
  const oldLocation = first.base.location,
    oldFlags = first.item!.flags
  f.manager.removeEntity(first)
  const priorUpdates = f.updates.length
  const generic = await f.manager.newEntity('generic', { Base: { prototype: 15095 } })
  generic.map = f.map
  assert.equal(generic === first, true, 'outer entity is reused')
  assert.deepEqual(f.types(generic), ['Base', 'Generic', 'Item', 'Spell', 'Visual'])
  assert.equal(generic.food === undefined, true, 'Generic does not retain the pooled Food component')
  assert.equal(generic.generic!.usageBonus, 7)
  assert.equal(generic.item!.groundTransferSupported, true)
  assert.equal(generic.base.location !== oldLocation, true)
  assert.equal(generic.item!.flags !== oldFlags, true)
  assert.equal(Object.hasOwn(generic, '_update'), false, 'reused entity starts without the previous owner update log')
  assert.equal(generic.base.entity === generic, true)
  generic.base.location.x = 77
  assert.equal(f.updates.length, priorUpdates + 1)
  assert.equal(f.updates.at(-1) === generic, true)
  assert.equal(staleObserver, 0)
  assert.equal(Object.hasOwn(generic.getUpdateState(), 'oldOwnerMemo'), false)
  f.manager.removeEntity(generic)
  const next = await f.manager.newEntity('new-food', document())
  next.map = f.map
  assert.equal(next === first, true)
  assert.deepEqual(f.types(next), ['Base', 'Food', 'Item', 'Spell', 'Visual'])
  assert.equal(next.generic === undefined, true, 'reused Food does not retain the Generic component')
  assert.equal(next.item!.groundTransferSupported, undefined)
  assert.equal(Object.hasOwn(next, '_update'), false, 'Food reuse also starts without an old update log')
  assert.deepEqual(next.base.location.toPlainObject(), { x: 12, y: 34 })
  assert.equal(staleObserver, 0)
})

test('public vector observers work on ordinary and resolved component proxies without entering update documents', async () => {
  const f = await fixture()
  let prototypeCalls = 0
  f.prototype.base.location.change(() => prototypeCalls++)
  const entities = [
    await f.manager.newEntity('ordinary', { Base: { prototype: 15095 } }),
    await f.manager.newEntity('resolved', document()),
  ]
  for (const entity of entities) entity.map = f.map
  for (const entity of entities) {
    let calls = 0,
      extraCalls = 0
    const seen: number[][] = [],
      observe = (current: { x: number; y: number }, previous: { x: number; y: number } | null) => {
        calls++
        seen.push([current.x, current.y, previous?.x ?? -1, previous?.y ?? -1])
      }
    const extra = () => extraCalls++
    const updates = f.updates.length
    entity.base.location.change(observe).change(extra)
    assert.equal(f.updates.length, updates, 'observer registration is private runtime state')
    entity.base.location.set(40, 50)
    assert.equal(calls, 1)
    assert.equal(extraCalls, 1)
    assert.deepEqual(seen, [[40, 50, 12, 34]])
    entity.base.location.ignore(extra).set(41, 51)
    assert.equal(calls, 2)
    assert.equal(extraCalls, 1)
    entity.base.location.ignore().set(42, 52)
    assert.equal(calls, 2)
    assert.equal(extraCalls, 1)
    const update = entity.getUpdateState().base as Record<string, unknown>
    const location = update.location as Record<string, unknown>
    assert.deepEqual(Object.keys(location).sort(), ['x', 'y'])
    assert.equal(Object.hasOwn(location, 'observers'), false)
    assert.equal(f.prototype.base.location.observers?.length, 1)
    assert.equal(prototypeCalls, 0, 'instance operations do not invoke prototype observers')
  }
})

test('failed native hydration releases partially allocated components and never registers an entity', async () => {
  const f = await fixture(),
    initial = f.used(),
    raw = document()
  ;(raw.Food as Record<string, unknown>).uncloneable = () => 1
  await assert.rejects(f.manager.newEntity('failed-native', raw), /clone|could not be cloned/i)
  assert.equal(f.manager.entities.size, 0)
  assert.equal(f.manager.dynamicEntities.size, 0)
  assert.equal(f.manager.dirtyEntities.size, 0)
  assert.equal(f.created.length, 0)
  assert.deepEqual(f.used(), initial)
  const recovered = await f.manager.newEntity('recovered-native', document())
  recovered.map = f.map
  assert.equal(matchesOriginalSourceEntity(recovered, document()), true)
  assert.equal(recovered.base.entity === recovered, true)
})

test('authority staging owns resolved native components and disposes successful and failed allocations without registry leakage', async () => {
  const f = await fixture(),
    initial = f.used(),
    allocation = f.manager.stageEntity('staged-native', document()),
    entity = allocation.entity
  entity.map = f.map
  assert.deepEqual(f.types(entity), ['Base', 'Food', 'Item', 'Spell', 'Visual'])
  assert.equal(entity.generic === undefined, true, 'staged Food does not acquire a Generic component')
  assert.equal(entity.base.prototype, 15095)
  assert.equal(f.manager.entities.size, 0)
  assert.equal(f.created.length, 0)
  entity.item!.weight = 22
  assert.equal(f.updates.length, 0)
  allocation.dispose()
  assert.deepEqual(f.used(), initial)
  const failing = document()
  ;(failing.Food as Record<string, unknown>).uncloneable = () => 1
  assert.throws(() => f.manager.stageEntity('failed-staged-native', failing), /clone|could not be cloned/i)
  assert.deepEqual(f.used(), initial)
  assert.equal(f.manager.entities.size, 0)
  assert.equal(f.manager.dirtyEntities.size, 0)
  const next = f.manager.stageEntity('staged-native', document())
  next.entity.map = f.map
  assert.equal(next.entity.base.entity === next.entity, true)
  assert.equal(next.entity.item!.weight, 9)
  next.dispose()
  assert.deepEqual(f.used(), initial)
  assert.equal(f.updates.length, 0)
})
