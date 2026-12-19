// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
import type { AuthorityMap, AuthorityEntity } from '../dist-types/server/authority/AuthorityTypes'
let prepare: typeof import('../dist-types/server/authority/OriginalWaypointProfiles').prepareOriginalWaypointProfiles
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/OriginalWaypointProfiles.ts')],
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
  prepare = compiled.exports.prepareOriginalWaypointProfiles
})

function fixture() {
  const flags = new Set(['WaypointsDay', 'WaypointsNight', 'KillOnSight'])
  const waypoints = [
    [8, 8],
    [12, 8],
    [8, 8],
  ]
  const npc = {
    flags: { has: (flag: string) => flags.has(flag) },
    standpointDay: { x: 8, y: 8 },
    standpointNight: { x: 8, y: 8 },
    waypointCurrent: 1,
    wait: 6,
    waypoints: { toPlainObject: () => waypoints.map(([x, y]) => ({ x, y })) },
  }
  const critter = { teleportMap: 0 }
  const entity = {
    id: 'owned-guard',
    sourcePath: 'Owned room/Sector/0/0/Npc/guard.json',
    base: { type: 'Npc', location: { x: 8, y: 8 } },
    npc,
    critter,
  } as unknown as AuthorityEntity
  const map = {
    width: 1,
    height: 1,
    entityManager: { entities: new Map([[entity.id, entity]]) },
    getTile: () => ({ type: 'Stone', blocked: true }),
  } as unknown as AuthorityMap
  entity.map = map
  const binding = {
    id: 'owned:guard-route',
    objectId: entity.sourcePath,
    stepGameMs: 1600,
    thinkGameMs: 800,
    leash: 32,
  }
  const catalog = () => ({ format: 'openarcanum-original-waypoint-profiles', version: 1, bindings: [{ ...binding }] })
  return { map, npc, entity, critter, flags, waypoints, binding, catalog }
}

test('reviewed original route derives radius-three semantics, original index and no invented waypoint dwell', () => {
  const f = fixture(),
    result = prepare(f.map, null, f.catalog())
  assert.deepEqual(result.rules, {
    format: 'openarcanum-ai-profiles',
    version: 1,
    profiles: [
      {
        ...f.binding,
        home: [8, 8],
        waypoints: [
          [8, 8],
          [12, 8],
          [8, 8],
        ],
        waypointWaitGameMs: 0,
        switchMargin: 0.15,
        minCommitGameMs: 0,
        waypointArrivalRadius: 3,
        initialWaypointIndex: 1,
      },
    ],
  })
  assert.deepEqual([...result.bindings], [[f.entity.sourcePath, 'owned:guard-route']])
  assert.equal(Object.hasOwn(f.npc, 'aiProfile'), false, 'reviewed opt-in does not alter imported components')
  assert.equal(f.npc.waypointCurrent, 1, 'source cursor is not changed during preparation')
  assert.equal(f.npc.wait, 6, 'follower wait data is unrelated to zero waypoint dwell')
})

test('derived route definitions detach coordinates, retain duplicate points and merge authored profiles without mutation', () => {
  const f = fixture(),
    authored = {
      format: 'openarcanum-ai-profiles',
      version: 1,
      profiles: [
        { id: 'owned:other', objectId: 'Owned room/Sector/0/0/Npc/other.json', home: [3, 3], waypoints: [[4, 3]] },
      ],
    }
  const before = structuredClone(authored),
    result = prepare(f.map, authored, f.catalog())
  const profiles = (result.rules as typeof authored).profiles
  assert.equal(profiles.length, 2)
  assert.deepEqual(profiles[0], before.profiles[0])
  profiles[0].home[0] = 50
  profiles[1].home[0] = 30
  profiles[1].waypoints[0][0] = 31
  assert.deepEqual(authored, before)
  assert.deepEqual(f.waypoints, [
    [8, 8],
    [12, 8],
    [8, 8],
  ])
  assert.deepEqual(f.npc.standpointDay, { x: 8, y: 8 })
})

test('missing optional compatibility catalog leaves authored rules for normal kernel validation and enables no original NPC', () => {
  const f = fixture(),
    authored = { format: 'openarcanum-ai-profiles', version: 1, profiles: [] }
  assert.equal(prepare(f.map, authored, null).rules, authored)
  assert.deepEqual([...prepare(f.map, authored, null).bindings], [])
  assert.equal(prepare(f.map, null, null).rules, null)
})

test('original route rejects day-only/night-only schedules, unequal or invalid standpoints and unsupported cross-map references', () => {
  for (const flag of ['WaypointsDay', 'WaypointsNight']) {
    const f = fixture()
    f.flags.delete(flag)
    assert.throws(() => prepare(f.map, null, f.catalog()), /both day and night/)
  }
  {
    const f = fixture()
    f.npc.standpointNight.y = 9
    assert.throws(() => prepare(f.map, null, f.catalog()), /standpoints must match/)
  }
  for (const home of [
    { x: -1, y: -1 },
    { x: 64, y: 8 },
    { x: 8.5, y: 8 },
  ]) {
    const f = fixture()
    f.npc.standpointDay = home
    f.npc.standpointNight = home
    assert.throws(() => prepare(f.map, null, f.catalog()), /coordinates|standpoints/)
  }
  for (const map of [5, 'Owned room', null, -1]) {
    const f = fixture()
    Object.assign(f.critter, { teleportMap: map })
    assert.throws(() => prepare(f.map, null, f.catalog()), /cross-map/)
  }
  const f = fixture()
  delete (f.critter as { teleportMap?: number }).teleportMap
  assert.equal(prepare(f.map, null, f.catalog()).bindings.size, 1, 'unset current-map field is allowed')
})

test('original route rejects empty/oversized/unbounded routes and invalid inherited initial cursors', () => {
  for (const points of [[], Array.from({ length: 65 }, () => [8, 8]), [[64, 8]], [[8.1, 8]], [[50, 50]]]) {
    const f = fixture()
    f.waypoints.splice(0, f.waypoints.length, ...points)
    assert.throws(() => prepare(f.map, null, f.catalog()), /waypoint|coordinates/)
  }
  for (const current of [-1, 3, 0.5, undefined, null]) {
    const f = fixture()
    Object.assign(f.npc, { waypointCurrent: current })
    assert.throws(() => prepare(f.map, null, f.catalog()), /initial waypoint index/)
  }
})

test('reviewed binding rejects stale, replaced, duplicate, wrong-map, wrong-kind and conflicting NPC identities', () => {
  const cases = [
    f => {
      f.map.entityManager.entities.delete(f.entity.id)
    },
    f => {
      f.map.entityManager.entities.set(f.entity.id, { ...f.entity, sourcePath: 'replacement' })
    },
    f => {
      const second = { ...f.entity, id: 'second' }
      f.map.entityManager.entities.set(second.id, second)
    },
    f => {
      f.entity.map = {}
    },
    f => {
      f.entity.base.type = 'Pc'
    },
    f => {
      delete f.entity.critter
    },
    f => {
      Object.assign(f.npc, { aiProfile: 'owned:conflict' })
    },
  ]
  for (const change of cases) {
    const f = fixture()
    change(f)
    assert.throws(() => prepare(f.map, null, f.catalog()), /identity|conflicts/)
  }
  const f = fixture()
  Object.assign(f.npc, { aiProfile: f.binding.id })
  assert.equal(prepare(f.map, null, f.catalog()).bindings.size, 1, 'matching explicit opt-in is not a conflict')
})

test('catalog timing/count/identity bounds reject malformed input and collisions with authored definitions', () => {
  for (const change of [
    { stepGameMs: 79 },
    { stepGameMs: 81 },
    { stepGameMs: 600008 },
    { thinkGameMs: 79 },
    { thinkGameMs: 600001 },
    { leash: 0 },
    { leash: 33 },
    { id: 'Invalid' },
    { objectId: '' },
    { unknown: true },
  ]) {
    const f = fixture(),
      catalog = f.catalog()
    Object.assign(catalog.bindings[0], change)
    assert.throws(() => prepare(f.map, null, catalog), /binding definition/)
  }
  for (const change of [{ version: 2 }, { format: 'wrong' }, { extra: true }, { bindings: Array(129).fill({}) }]) {
    const f = fixture(),
      catalog = f.catalog()
    Object.assign(catalog, change)
    assert.throws(() => prepare(f.map, null, catalog), /catalog/)
  }
  const f = fixture(),
    duplicated = f.catalog()
  duplicated.bindings.push({ ...f.binding })
  assert.throws(() => prepare(f.map, null, duplicated), /duplicate/)
  for (const authoredProfile of [
    { id: f.binding.id, objectId: 'other' },
    { id: 'owned:other', objectId: f.entity.sourcePath },
  ]) {
    assert.throws(
      () => prepare(f.map, { format: 'openarcanum-ai-profiles', version: 1, profiles: [authoredProfile] }, f.catalog()),
      /duplicate/,
    )
  }
  assert.throws(() => prepare(f.map, { profiles: [] }, f.catalog()), /authored catalog/)
  assert.throws(
    () => prepare(f.map, { format: 'openarcanum-ai-profiles', version: 1, profiles: Array(128).fill({}) }, f.catalog()),
    /merged profile count/,
  )
})
