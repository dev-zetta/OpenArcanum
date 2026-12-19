// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityEntity, AuthorityMap, Position } from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let create: typeof import('../dist-types/server/authority/OriginalFollowerWorld').createOriginalFollowerWorld
let blocked: typeof import('../dist-types/server/authority/OriginalFollowerWorld').originalNearTargetTileBlocked
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {createOriginalFollowerWorld as create,originalNearTargetTileBlocked as blocked} from './server/authority/OriginalFollowerWorld'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-near-world.ts',
    },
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
  ;({ create, blocked } = compiled.exports)
})
const flags = (names: string[] = []) => ({
  has: (name: string) => names.includes(name),
  hasAny: (values: string[]) => values.some(name => names.includes(name)),
  *[Symbol.iterator]() {
    yield* names
  },
})
function ground(sectorMask = false, artBlocked = false) {
  return {
    type: 'Tile',
    blocked: sectorMask || artBlocked,
    originalArtId: 0,
    originalBlocking: {
      sectorMask,
      artBlocked,
      artCause: artBlocked ? 'tile-name-block' : null,
      grounded: sectorMask || artBlocked,
      ignoringOrdinaryTileNames: sectorMask,
      associatedTileFlags: artBlocked ? 1 : 0,
    },
  }
}
function fixture() {
  const tiles = new Map<string, any>(),
    entities = new Map<string, AuthorityEntity>()
  const map = {
    width: 1,
    height: 1,
    id: 'Owned',
    entityManager: { entities },
    getTile(x: number, y: number) {
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, ground())
      return tiles.get(key)
    },
    isTileBlocked() {
      throw new Error('combined occupancy must not run')
    },
  } as unknown as AuthorityMap
  function add(id: string, type: string, location: Position, rawId?: number, names: string[] = []) {
    const entity = {
      id,
      sourcePath: id + '.json',
      map,
      base: {
        type,
        prototype: 1,
        location: { x: location[0], y: location[1] },
        offset: { x: 0, y: 0 },
        flags: flags(names),
        health: { damage: 0, points: 0, adjustment: 0 },
      },
      spell: { flags: flags() },
      visual: { getCurrent: () => ({ type: type === 'Npc' ? 'Critter' : type, rawId }) },
      ...(type === 'Npc'
        ? { critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 }, npc: { aiData: 31 } }
        : {}),
    } as unknown as AuthorityEntity
    entities.set(id, entity)
    const tile = map.getTile(...location)!
    if (!tile[type]) tile[type] = {}
    ;(tile[type] as Record<string, AuthorityEntity>)[id] = entity
    return entity
  }
  const actor = add('npc', 'Npc', [10, 10]),
    leader = add('0', 'Pc', [13, 10])
  let permission: 'allow' | 'deny' | 'unsupported' = 'allow',
    calls = 0
  const services = create(map, {
    canOpen: () => true,
    sourceOffset: entity => (entity === actor ? [0, 0] : null),
    portalPermission() {
      calls++
      return permission
    },
  })
  return {
    map,
    tiles,
    entities,
    add,
    actor,
    leader,
    services,
    calls: () => calls,
    setPermission(value: typeof permission) {
      permission = value
    },
  }
}
test('Near uses retained floor causes independently of object occupancy and rejects missing metadata', () => {
  assert.equal(blocked(ground()), false)
  assert.equal(blocked(ground(true)), true)
  assert.equal(blocked(ground(false, true)), true)
  for (const value of [
    { type: 'Tile', blocked: false },
    { ...ground(), blocked: true },
    { ...ground(), originalBlocking: { ...ground().originalBlocking, grounded: true } },
  ])
    assert.throws(() => blocked(value), /original target floor/)
  const f = fixture()
  assert.deepEqual(f.services.nearProbe(f.actor, f.leader, [1, 0]), {
    targetBlocked: false,
    cost: 0,
    blockerPresent: false,
    blockerType: -1,
  })
  Object.assign(f.map.getTile(13, 10)!, ground(true))
  assert.equal(f.services.nearProbe(f.actor, f.leader, [1, 0]).targetBlocked, true)
})
test('Near keeps first typed blockers, live Off, source pose offsets and the working logical position', () => {
  const f = fixture(),
    crate = f.add('crate', 'Container', [11, 10])
  assert.equal(f.services.nearProbe(f.actor, f.leader, [1, 0]).blockerType, 2)
  crate.scriptOff = true
  assert.equal(f.services.nearProbe(f.actor, f.leader, [1, 0]).blockerPresent, false)
  f.add('wall', 'Wall', [12, 10], (1 << 28) | (7 << 11))
  assert.equal(f.services.nearProbe(f.actor, f.leader, [1, 0], [11, 10]).blockerType, 0)
  // NPC0's imported base offset is absent, but its authoritative source pose is
  // available; a hidden/off row still enters native insertion before filtering.
  delete f.actor.base.offset
  f.actor.scriptOff = true
  assert.doesNotThrow(() => f.services.nearProbe(f.actor, f.leader, [1, 0]))
})
test('Near world projection retains unsigned Teleported bit31 when candidate Off overrides the source flag', () => {
  const f = fixture(),
    crate = f.add('teleported-crate', 'Container', [11, 10], undefined, ['Teleported', 'Off'])
  crate.scriptOff = false
  assert.equal(f.services.nearProbe(f.actor, f.leader, [1, 0]).blockerType, 2)
  crate.scriptOff = true
  assert.equal(f.services.nearProbe(f.actor, f.leader, [1, 0]).blockerPresent, false)
  assert.deepEqual([...crate.base.flags], ['Teleported', 'Off'])
})
test('closed portals invoke injected Unlock permission; unsupported life and portal cases fail explicitly', () => {
  const f = fixture(),
    portal = f.add('door', 'Portal', [10, 10], (3 << 28) | (3 << 11))
  portal.portalOpen = false
  assert.equal(f.services.nearProbe(f.actor, f.leader, [1, 0]).blockerPresent, false)
  assert.equal(f.calls(), 1)
  f.setPermission('deny')
  assert.equal(f.services.nearProbe(f.actor, f.leader, [1, 0]).blockerType, 1)
  f.setPermission('unsupported')
  assert.throws(() => f.services.nearProbe(f.actor, f.leader, [1, 0]), /Unlock/)
  portal.portalOpen = true
  const other = f.add('injured', 'Npc', [11, 10])
  other.base.health!.damage = 3
  assert.throws(() => f.services.nearProbe(f.actor, f.leader, [1, 0]), /life state/)
  other.combatLife = 'dead'
  assert.equal(f.services.nearProbe(f.actor, f.leader, [1, 0]).blockerPresent, false)
})
test('maintained loaded buckets drive the real Near projection without ECS enumeration or Inventory filtering', () => {
  const f = fixture(),
    crate = f.add('physical-crate', 'Container', [11, 10], undefined, ['Inventory'])
  delete (f.map.getTile(11, 10)!.Container as Record<string, AuthorityEntity>)[crate.id]
  let available = true
  const world = create(f.map, {
    canOpen: () => true,
    sourceOffset: () => null,
    portalPermission: () => {
      throw new Error('unexpected portal')
    },
    loadedObjectsAt: point => (available ? (point[0] === 11 && point[1] === 10 ? [crate] : []) : null),
  })
  assert.equal(world.nearProbe(f.actor, f.leader, [1, 0]).blockerType, 2)
  crate.scriptOff = true
  assert.equal(world.nearProbe(f.actor, f.leader, [1, 0]).blockerPresent, false)
  crate.scriptOff = false
  available = false
  assert.equal(
    world.nearProbe(f.actor, f.leader, [1, 0]).blockerPresent,
    false,
    'explicit null retains the existing modern loading policy',
  )
})
test('an admitted loaded-bucket failure cannot silently switch to the modern projection', () => {
  const f = fixture(),
    crate = f.add('crate', 'Container', [12, 10])
  const world = create(f.map, {
    canOpen: () => true,
    sourceOffset: () => null,
    portalPermission: () => 'allow',
    loadedObjectsAt: () => [crate],
  })
  assert.throws(() => world.nearProbe(f.actor, f.leader, [1, 0]), /maintained loaded bucket.*moved/)
  const fault = create(f.map, {
    canOpen: () => true,
    sourceOffset: () => null,
    portalPermission: () => 'allow',
    loadedObjectsAt: () => {
      throw new Error('expired allocation journal')
    },
  })
  assert.throws(() => fault.nearProbe(f.actor, f.leader, [1, 0]), /expired allocation journal/)
})

test('Near preserves native UniqueNpc no-jump behavior through clear ground, window panes and openings', () => {
  const f = fixture(),
    visual = f.actor.visual!
  f.add('pane', 'Wall', [10, 10], 0x10000000 | (1 << 11) | (10 << 14))
  assert.equal(
    f.services.nearProbe(f.actor, f.leader, [0, -1]).blockerPresent,
    false,
    'ordinary Critter can jump the pane',
  )
  visual.getCurrent = () => ({ type: 'UniqueNpc', rawId: 0xd0102010 })
  assert.equal(
    f.services.nearProbe(f.actor, f.leader, [0, -1]).blockerType,
    0,
    'familyD cannot jump even with human artwork',
  )
  const pane = f.entities.get('pane')!
  pane.scriptOff = true
  assert.equal(
    f.services.nearProbe(f.actor, f.leader, [0, -1]).blockerPresent,
    false,
    'clear ground remains traversable',
  )
  pane.scriptOff = false
  pane.visual!.getCurrent = () => ({ type: 'Wall', rawId: 0x10000000 | (1 << 11) | (22 << 14) })
  assert.equal(
    f.services.nearProbe(f.actor, f.leader, [0, -1]).blockerPresent,
    false,
    'an opening needs no jump capability',
  )
  visual.getCurrent = () => ({ type: 'UniqueNpc', rawId: 0x28002000 })
  assert.throws(() => f.services.nearProbe(f.actor, f.leader, [0, -1]), /unreviewed canJump body family/)
})
