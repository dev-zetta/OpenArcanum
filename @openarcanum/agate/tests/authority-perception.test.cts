import type { AuthorityMap, AuthorityEntity, AuthorityTile } from '../dist-types/server/authority/AuthorityTypes'
import type DoorInteractions from '../dist-types/server/authority/DoorInteractions'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
type DoorState = DoorInteractions['states'] extends Map<string, infer T> ? T : never
let opaque: typeof import('../dist-types/server/authority/AuthorityPerception').isAuthorityTileOpaque
before(async () => {
  const { build } = await import('esbuild')
  const root = path.resolve(__dirname, '../../..')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/AuthorityPerception.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  opaque = compiled.exports.isAuthorityTileOpaque
})
function fixture() {
  const tiles = new Map<string, AuthorityTile>(),
    entities = new Map<string, AuthorityEntity>()
  const map = {
    entityManager: { entities },
    getTile: (x: number, y: number) => tiles.get(`${x},${y}`),
  } as unknown as AuthorityMap
  const doors = { states: new Map() } as Pick<DoorInteractions, 'states'>
  const tile: AuthorityTile = { type: 'Stone', blocked: true }
  tiles.set('1,1', tile)
  const values = new Set<string>()
  function add(type: string) {
    const entity = {
      id: type,
      sourcePath: type,
      map,
      base: {
        type,
        location: { x: 1, y: 1 },
        prototype: 1,
        flags: {
          has: (v: string) => values.has(v),
          hasAny: (list: string[]) => list.some(v => values.has(v)),
          [Symbol.iterator]: () => values.values(),
        },
      },
    } as unknown as AuthorityEntity
    entities.set(type, entity)
    tile[type] = { [type]: entity }
    return entity
  }
  return { map, doors, tile, add, values, entities, see: () => opaque(map, doors, 1, 1) }
}
test('owned vision separates missing/explicit opaque tiles from movement blocking', () => {
  const f = fixture()
  assert.equal(f.see(), false, 'a blocked floor alone is not a vision wall')
  assert.equal(opaque(f.map, f.doors, 2, 1), true)
  f.tile.opaque = true
  assert.equal(f.see(), true)
  f.tile.opaque = false
  delete f.tile.type
  assert.equal(f.see(), true)
})
test('actors and crates remain transparent; NoBlock does not make an active wall transparent', () => {
  const f = fixture()
  for (const type of ['Npc', 'Pc', 'Scenery', 'Container']) f.add(type)
  assert.equal(f.see(), false)
  const wall = f.add('Wall')
  assert.equal(f.see(), true)
  f.values.add('NoBlock')
  assert.equal(f.see(), true)
  f.values.add('Off')
  assert.equal(f.see(), false)
  wall.scriptOff = false
  assert.equal(f.see(), true, 'instance state overrides prototype Off')
  wall.scriptOff = true
  assert.equal(f.see(), false)
  wall.scriptOff = false
  for (const flag of ['Inventory', 'Destroyed']) {
    f.values.add(flag)
    assert.equal(f.see(), false)
    f.values.delete(flag)
  }
  f.entities.delete(wall.id)
  assert.equal(f.see(), false, 'stale occupancy does not become a live blocker')
})
test('managed doors read authoritative state; unknown or unsupported portals remain opaque', () => {
  const f = fixture(),
    portal = f.add('Portal')
  assert.equal(f.see(), true)
  const state = { id: portal.sourcePath, entity: portal, artSupported: true, open: false } as unknown as DoorState
  f.doors.states.set(portal.sourcePath, state)
  assert.equal(f.see(), true)
  state.open = true
  portal.portalOpen = false
  assert.equal(f.see(), false)
  state.artSupported = false
  assert.equal(f.see(), true)
  state.artSupported = true
  state.entity = { ...portal } as typeof state.entity
  assert.equal(f.see(), true)
  f.values.add('Off')
  assert.equal(f.see(), false)
})
