// SPDX-License-Identifier: GPL-3.0-or-later
// Real staged Gold allocations and owned SEC/MES creation terrain. No live
// terrain boolean is accepted as an omitted-future birth witness.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
const MAP = 'owned-gold',
  PC = '16086.json',
  BORN = 'authority:gold:1'
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: `export {default as AuthorityGold,readOmittedFutureGoldTerrain} from './server/authority/AuthorityGold';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-gold-terrain.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
function cleanup(cell: { current: { gold: any; manager: any } | null }) {
  return () => {
    const current = cell.current
    cell.current = null
    if (!current) return
    current.gold?.clear()
    for (const entity of [...current.manager.entities.values()] as any[]) current.manager.removeEntity(entity)
  }
}
async function fixture(t: import('node:test').TestContext, wet = true) {
  const documents: Record<string, unknown> = {
    '9076': {
      Base: { type: 'Gold', prototype: 9076, location: [5, 5], offset: [0, 0], flags: ['Flat', 'NoBlock'] },
      Item: { parent: null, invLocation: 0, weight: 0, worth: 1, magicWeightAdj: 0, magicTechComplexity: 0, flags: [] },
      Gold: { quantity: 1, flags: [] },
      Spell: { flags: [] },
    },
    '16086': {
      Base: { type: 'Pc', prototype: 16086, location: [5, 5], offset: [0, 0], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    },
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  const cell = { current: { manager, gold: null } as { manager: any; gold: any } | null },
    dispose = cleanup(cell)
  t.after(dispose)
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  const map: any = {
    id: MAP,
    width: 4,
    height: 4,
    entityManager: manager,
    world: { events },
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 256 || y >= 256) return undefined
      const key = x + ',' + y
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(point: any) {
      const key = (point.x >> 6) + ',' + (point.y >> 6)
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
    isTileBlocked() {
      return false
    },
  }
  const player = await manager.newEntity('0', {
    Base: { prototype: 16086 },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
  })
  player.sourcePath = PC
  player.map = map
  map.getTile(5, 5).Pc = { [player.id]: player }
  map.getSectorFromLocation(player.base.location).entities.set(player.id, player)
  const ownership = new api.InventoryOwnership(map, player, { getCarryCapacity: () => 1 }),
    terrain = originalItemBirthTerrainFixture(api, wet ? 2 : 0)
  const gold = new api.AuthorityGold({
    ownership,
    factory: manager,
    existingIds: [],
    recipientIds: [PC],
    cacheOwnerIds: [PC],
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: { Base: { prototype: 9076 } } },
    insertionProfile: 'original-grid-v1',
    originalGrid: {
      insertionHost() {
        throw Error('No inventory insertion in terrain proof fixture')
      },
      validateOwnership(snapshot: any) {
        assert.equal(
          snapshot.owners.every((row: any) => row.items.length === 0),
          true,
        )
      },
      stageNpcCheckWield() {
        throw Error('No NPC in terrain proof fixture')
      },
    },
    terrainAt: (mapId: string, point: [number, number]) => terrain.terrainAt(mapId, point),
    lifecycle() {
      throw Error('No transfer in terrain proof fixture')
    },
    invokeHook() {
      throw Error('No script hook in terrain proof fixture')
    },
  })
  cell.current!.gold = gold
  const save = () => ({ gold: gold.checkpoint(), ownership: ownership.checkpointStates() })
  const prepare = (saved: any) => {
    const sectors = new api.AuthoritySectorPlacement(),
      candidate = gold.stageRestore(saved.gold, saved.ownership).prepare(sectors)
    return { candidate, sector: sectors.prepare(), registry: candidate.registration.entityRegistry ?? manager.entities }
  }
  const apply = (prepared: ReturnType<typeof prepare>) => {
    const { candidate, sector } = prepared
    candidate.registration.apply()
    candidate.ownership.apply()
    sector.apply()
    candidate.currency.apply()
    gold.validateCurrent()
    candidate.registration.publish()
  }
  const initial = save(),
    active = structuredClone(initial),
    creation = terrain.terrainAt(MAP, [5, 5])
  active.gold = {
    version: 2,
    allocator: 2,
    births: [
      { id: BORN, sequence: 1, prototypeId: 9076, mapId: MAP, location: [5, 5], terrainIdentity: creation.identity },
    ],
    quantities: [{ id: BORN, quantity: 3 }],
    caches: [{ id: PC, goldId: null }],
  }
  active.ownership.items.push({
    id: BORN,
    parent: null,
    groundLocation: [5, 5],
    inventoryLocation: 0,
    nativePose: { mapId: MAP, location: [5, 5], offset: [0, 0] },
  })
  const born = prepare(active)
  apply(born)
  born.candidate.discard()
  return {
    manager,
    map,
    player,
    ownership,
    gold,
    initial,
    active,
    save,
    prepare,
    apply,
    dispose,
    entity: manager.entities.get(BORN),
    read(token: any, registry = manager.entities) {
      return api.readOmittedFutureGoldTerrain(token, manager, registry)
    },
  }
}

test('restore proof preserves source wet creation despite dry runtime state before and after apply', async t => {
  const f = await fixture(t),
    entity = f.entity,
    flags = [...entity.base.flags]
  entity.terrainWading = false
  const pending = f.prepare(f.initial),
    rows = f.read(pending.candidate.omittedFutureTerrain, pending.registry)
  assert.deepEqual(
    rows.map((row: any) => ({ id: row.id, wading: row.wading, same: row.entity === entity })),
    [{ id: BORN, wading: true, same: true }],
  )
  assert.equal(Object.isFrozen(rows) && Object.isFrozen(rows[0]), true)
  f.apply(pending)
  assert.equal(f.read(pending.candidate.omittedFutureTerrain, pending.registry)[0].wading, true)
  assert.equal(entity.authorityGoldActive, false)
  assert.deepEqual(
    [...entity.base.flags].filter((name: string) => !['Inventory', 'Destroyed'].includes(name)),
    flags.filter(name => !['Inventory', 'Destroyed'].includes(name)),
  )
  assert.equal(entity.terrainWading, false, 'proof never writes current terrain')
  pending.candidate.discard()
})
test('dry creation is not replaced by later wet runtime state', async t => {
  const f = await fixture(t, false)
  f.entity.terrainWading = true
  const pending = f.prepare(f.initial)
  assert.equal(f.read(pending.candidate.omittedFutureTerrain, pending.registry)[0].wading, false)
  pending.candidate.discard()
})
test('live omission includes exactly inactive retained births and expires when currency partition changes', async t => {
  const f = await fixture(t),
    activeProof = f.gold.omittedFutureTerrain()
  assert.equal(f.read(activeProof).length, 0, 'active saved Gold is not omitted')
  const rewind = f.prepare(f.initial)
  f.apply(rewind)
  rewind.candidate.discard()
  assert.throws(() => f.read(activeProof), /partition changed/)
  const proof = f.gold.omittedFutureTerrain()
  assert.deepEqual(
    f.read(proof).map((row: any) => [row.id, row.wading]),
    [[BORN, true]],
  )
  assert.equal(f.gold.checkpoint().births.length, 0)
  assert.equal(f.gold.checkpoint().quantities.length, 0)
  const reactivate = f.prepare(f.active)
  f.apply(reactivate)
  reactivate.candidate.discard()
  assert.throws(() => f.read(proof), /partition changed/)
  assert.equal(f.read(f.gold.omittedFutureTerrain()).length, 0)
})
test('clones and foreign registry or Manager arguments cannot mint private omitted rows', async t => {
  const f = await fixture(t),
    pending = f.prepare(f.initial),
    token = pending.candidate.omittedFutureTerrain
  assert.throws(() => f.read({ ...token }, pending.registry), /unreviewed/)
  assert.throws(() => f.read(token, new Map(pending.registry)), /unreviewed/)
  assert.throws(() => api.readOmittedFutureGoldTerrain(token, { ...f.manager }, pending.registry), /unreviewed/)
  assert.equal(JSON.stringify(token), '{"profile":"omitted-future-gold-terrain-v1","version":1}')
  pending.candidate.discard()
})
test('discard and a newer prepared candidate revoke the old candidate authorization', async t => {
  const f = await fixture(t),
    first = f.prepare(f.initial),
    second = f.prepare(f.initial)
  assert.throws(() => f.read(first.candidate.omittedFutureTerrain, first.registry), /stale/)
  first.candidate.discard()
  assert.equal(f.read(second.candidate.omittedFutureTerrain, second.registry).length, 1)
  second.candidate.discard()
  assert.throws(() => f.read(second.candidate.omittedFutureTerrain, second.registry), /unreviewed/)
})
test('source component mutation and actual registry replacement invalidate prepared proofs', async t => {
  const f = await fixture(t),
    pending = f.prepare(f.initial),
    token = pending.candidate.omittedFutureTerrain
  f.entity.base.flags.add('DisallowWading')
  assert.throws(() => f.read(token, pending.registry), /allocation or source/)
  f.entity.base.flags.remove('DisallowWading')
  const previous = f.manager.entities
  f.manager.entities = new Map(previous)
  assert.throws(() => f.read(token, pending.registry), /stale/)
  f.manager.entities = previous
  pending.candidate.discard()
})
test('a removed Gold allocation cannot revive its lease through real pooled same-ID reuse', async t => {
  const f = await fixture(t),
    pending = f.prepare(f.initial),
    token = pending.candidate.omittedFutureTerrain,
    entity = f.entity
  f.manager.removeEntity(entity)
  const replacement = await f.manager.newEntity(BORN, { Base: { prototype: 9076, location: [5, 5] } })
  replacement.sourcePath = BORN
  replacement.map = f.map
  assert.equal(replacement === entity, true, 'the real entity pool reused the held allocation object')
  assert.throws(() => f.read(token, pending.registry), /allocation or source/)
  pending.candidate.discard()
})
test('clearing the service revokes retained live and prepared scalar tokens', async t => {
  const f = await fixture(t),
    rewind = f.prepare(f.initial)
  f.apply(rewind)
  rewind.candidate.discard()
  const live = f.gold.omittedFutureTerrain(),
    pending = f.prepare(f.initial),
    token = pending.candidate.omittedFutureTerrain
  f.gold.clear()
  assert.throws(() => f.read(live), /unreviewed/)
  assert.throws(() => f.read(token, pending.registry), /unreviewed/)
  assert.deepEqual(Object.keys(token).sort(), ['profile', 'version'])
})
