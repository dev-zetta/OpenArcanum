// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityAi from '../dist-types/server/authority/AuthorityAi'
import type {
  AuthorityEntity,
  AuthorityMap,
  AuthorityTile,
  Position,
} from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Ai: typeof AuthorityAi
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export {default as Ai} from './server/authority/AuthorityAi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'ai-sector-placement.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  Ai = compiled.exports.Ai
})
interface Sector {
  entities: Map<string, AuthorityEntity>
}
function fixture(count = 1) {
  const entities = new Map<string, AuthorityEntity>(),
    tiles = new Map<string, AuthorityTile>()
  const sectors: Sector[] = [{ entities: new Map() }, { entities: new Map() }],
    loaded = new Set([0, 1])
  const flags = { has: () => false, hasAny: () => false, [Symbol.iterator]: () => [][Symbol.iterator]() }
  const getTile = (x: number, y: number) => {
    if (x < 0 || x >= 128 || y < 0 || y >= 64) return undefined
    const key = `${x},${y}`
    if (!tiles.has(key)) tiles.set(key, { type: 'Ground' })
    return tiles.get(key)!
  }
  const map = {
    id: 'owned-sector-map',
    width: 2,
    height: 1,
    entityManager: { entities },
    getTile,
    getSectorFromLocation(location: { x: number; y: number }) {
      const index = Math.floor(location.x / 64)
      return loaded.has(index) ? sectors[index] : undefined
    },
    isTileBlocked(x: number, y: number) {
      const tile = getTile(x, y)
      return !tile?.type || tile.blocked || Object.keys((tile.Npc ?? {}) as Record<string, AuthorityEntity>).length > 0
    },
    pathFind: {
      findPath(from: { x: number; y: number }, to: { x: number; y: number }) {
        const result = [{ x: from.x, y: from.y }]
        let x = from.x,
          y = from.y
        while (x !== to.x || y !== to.y) {
          if (x !== to.x) x += Math.sign(to.x - x)
          else y += Math.sign(to.y - y)
          result.push({ x, y })
        }
        return result
      },
    },
  } as unknown as AuthorityMap
  function add(id: string, point: Position, aiProfile?: string) {
    const entity = {
      id: `guid-${id}`,
      sourcePath: `owned/${id}`,
      map,
      base: { type: 'Npc', prototype: 1, location: { x: point[0], y: point[1] }, flags },
      npc: aiProfile ? { aiProfile } : {},
    } as unknown as AuthorityEntity
    entities.set(entity.id, entity)
    sectors[Math.floor(point[0] / 64)]!.entities.set(entity.id, entity)
    const tile = getTile(...point)!
    tile.Npc ??= {}
    ;(tile.Npc as Record<string, AuthorityEntity>)[entity.id] = entity
    return entity
  }
  const actors = Array.from({ length: count }, (_, index) =>
    add(`npc-${index}`, [63, 1 + index * 2], `test:npc-${index}`),
  )
  const sentinels = [add('source-sentinel', [3, 5]), add('target-sentinel', [70, 5])]
  const profiles = actors.map((entity, index) => ({
    id: `test:npc-${index}`,
    objectId: entity.sourcePath,
    home: [63, 1 + index * 2],
    waypoints: [[64, 1 + index * 2]],
    stepGameMs: 80,
    waypointWaitGameMs: 160,
    thinkGameMs: 80,
    leash: 2,
    switchMargin: 0.1,
    minCommitGameMs: 80,
  }))
  const ai = new Ai(map, { format: 'openarcanum-ai-profiles', version: 1, profiles })
  const cross = () => {
    ai.tick(0, () => true, null)
    ai.tick(80, () => true, null)
  }
  const membership = () => sectors.map(sector => [...sector.entities.keys()].sort())
  return { ai, map, sectors, loaded, actors, sentinels, entities, getTile, cross, membership }
}
function occupants(tile: AuthorityTile) {
  return tile.Npc as Record<string, AuthorityEntity>
}

test('normal AI movement crosses a sector with the same NPC, both occupancy buckets and reciprocal sector membership', () => {
  const f = fixture(),
    npc = f.actors[0]!,
    source = f.sectors[0]!,
    target = f.sectors[1]!
  const originalSource = source.entities,
    originalTarget = target.entities
  f.cross()
  assert.deepEqual([npc.base.location.x, npc.base.location.y], [64, 1])
  assert.equal(occupants(f.getTile(63, 1)!)[npc.id], undefined)
  assert.strictEqual(occupants(f.getTile(64, 1)!)[npc.id], npc)
  assert.equal(source.entities.has(npc.id), false)
  assert.strictEqual(target.entities.get(npc.id), npc)
  assert.notStrictEqual(source.entities, originalSource)
  assert.notStrictEqual(target.entities, originalTarget)
  assert.strictEqual(f.entities.get(npc.id), npc)
  assert.strictEqual(npc.map, f.map)
  assert.strictEqual(source.entities.get(f.sentinels[0]!.id), f.sentinels[0])
  assert.strictEqual(target.entities.get(f.sentinels[1]!.id), f.sentinels[1])
  assert.deepEqual(
    f.ai.diagnostics().map(row => row.fault),
    [null],
  )
})

test('checkpoint relocation and rollback restore exact sector map references, tile buckets, NPC pose and brain state', () => {
  const f = fixture(),
    npc = f.actors[0]!,
    home = f.ai.snapshot()
  f.cross()
  const before = f.ai.snapshot(),
    registry = f.sectors.map(sector => sector.entities)
  const sourceBucket = f.getTile(63, 1)!.Npc,
    targetBucket = f.getTile(64, 1)!.Npc
  const prepared = f.ai.prepareRestore(home, home.clockMs)
  assert.deepEqual(f.ai.snapshot(), before)
  assert.strictEqual(f.sectors[1]!.entities.get(npc.id), npc)
  prepared.apply()
  assert.deepEqual([npc.base.location.x, npc.base.location.y], [63, 1])
  assert.strictEqual(f.sectors[0]!.entities.get(npc.id), npc)
  assert.equal(f.sectors[1]!.entities.has(npc.id), false)
  prepared.rollback()
  assert.deepEqual(f.ai.snapshot(), before)
  assert.deepEqual([npc.base.location.x, npc.base.location.y], [64, 1])
  f.sectors.forEach((sector, index) => assert.strictEqual(sector.entities, registry[index]))
  assert.strictEqual(f.getTile(63, 1)!.Npc, sourceBucket)
  assert.strictEqual(f.getTile(64, 1)!.Npc, targetBucket)
})

test('one checkpoint batch preserves both migrating NPCs and unrelated sector members without overwriting another move', () => {
  const f = fixture(2),
    home = f.ai.snapshot()
  f.cross()
  const away = f.ai.snapshot()
  f.ai.prepareRestore(home, home.clockMs).apply()
  const restored = f.ai.prepareRestore(away, away.clockMs)
  restored.apply()
  for (const [index, npc] of f.actors.entries()) {
    assert.deepEqual([npc.base.location.x, npc.base.location.y], [64, 1 + index * 2])
    assert.equal(f.sectors[0]!.entities.has(npc.id), false)
    assert.strictEqual(f.sectors[1]!.entities.get(npc.id), npc)
    assert.strictEqual(occupants(f.getTile(64, 1 + index * 2)!)[npc.id], npc)
  }
  assert.deepEqual(f.membership(), [[f.sentinels[0]!.id], [...f.actors.map(npc => npc.id), f.sentinels[1]!.id].sort()])
  restored.rollback()
  assert.deepEqual(f.ai.snapshot(), home)
  assert.deepEqual(f.membership(), [[...f.actors.map(npc => npc.id), f.sentinels[0]!.id].sort(), [f.sentinels[1]!.id]])
})

test('missing, replaced or duplicate sector membership and unloaded sectors reject checkpoint preparation without any writes', () => {
  for (const corruption of [
    'missing-source',
    'replaced-source',
    'duplicate-target',
    'unloaded-source',
    'unloaded-target',
    'same-pose-source',
  ] as const) {
    const f = fixture(),
      home = f.ai.snapshot()
    f.cross()
    const npc = f.actors[0]!
    if (corruption === 'missing-source' || corruption === 'same-pose-source') f.sectors[1]!.entities.delete(npc.id)
    if (corruption === 'replaced-source') f.sectors[1]!.entities.set(npc.id, { ...npc })
    if (corruption === 'duplicate-target') f.sectors[0]!.entities.set(npc.id, npc)
    if (corruption === 'unloaded-source') f.loaded.delete(1)
    if (corruption === 'unloaded-target') f.loaded.delete(0)
    const before = f.ai.snapshot(),
      registry = f.sectors.map(sector => sector.entities),
      membership = f.membership()
    const checkpoint = corruption === 'same-pose-source' ? before : home
    assert.throws(() => f.ai.prepareRestore(checkpoint, checkpoint.clockMs), /NPC .*sector membership/, corruption)
    assert.deepEqual(f.ai.snapshot(), before, corruption)
    assert.deepEqual(f.membership(), membership, corruption)
    f.sectors.forEach((sector, index) => assert.strictEqual(sector.entities, registry[index], corruption))
    assert.deepEqual([npc.base.location.x, npc.base.location.y], [64, 1], corruption)
    assert.strictEqual(occupants(f.getTile(64, 1)!)[npc.id], npc, corruption)
  }
})

test('nonwritable sector membership fails preflight before changing tile occupancy or NPC coordinates', () => {
  const f = fixture(),
    home = f.ai.snapshot()
  f.cross()
  const npc = f.actors[0]!,
    before = f.ai.snapshot(),
    membership = f.membership()
  Object.defineProperty(f.sectors[0]!, 'entities', {
    value: f.sectors[0]!.entities,
    writable: false,
    configurable: true,
  })
  assert.throws(() => f.ai.prepareRestore(home, home.clockMs), /not writable/)
  assert.deepEqual(f.ai.snapshot(), before)
  assert.deepEqual(f.membership(), membership)
  assert.deepEqual([npc.base.location.x, npc.base.location.y], [64, 1])
  assert.strictEqual(occupants(f.getTile(64, 1)!)[npc.id], npc)
})
