// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  OriginalPcPlanningData,
  OriginalNpcPlanningRow,
  OriginalPcNearCollisionRequest,
} from '../dist-types/server/authority/OriginalNpcPlanningSearch'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let near: typeof import('../dist-types/server/authority/OriginalNpcPlanningSearch').queryOriginalPcNearCollision,
  probe: typeof import('../dist-types/server/authority/OriginalNpcPlanningSearch').queryOriginalPcProbeCollision
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents:
          "export {queryOriginalPcNearCollision,queryOriginalPcProbeCollision} from './@openarcanum/agate/src/server/authority/OriginalNpcPlanningSearch'",
        resolveDir: root,
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(text: string, file: string): void
    }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  near = compiled.exports.queryOriginalPcNearCollision
  probe = compiled.exports.queryOriginalPcProbeCollision
})
const handle = (low: number) => ({ low, high: 1 })
function row(id: number, type: number, extra: Partial<OriginalNpcPlanningRow> = {}): OriginalNpcPlanningRow {
  return {
    handle: handle(id),
    type,
    baseFlags: 0,
    currentArt: null,
    spellFlags: null,
    dead: null,
    portal: null,
    sceneryGoals: 'unavailable',
    ...extra,
  }
}
function fixture() {
  const rows = [row(1, 15, { dead: false }), row(2, 3)],
    loaded: { location: readonly [number, number]; rows: number[] }[] = [{ location: [11, 10], rows: [1] }],
    terrain: { location: readonly [number, number]; blocked: 0 | 1; ignoreBlocked: 0 | 1 }[] = []
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) terrain.push({ location: [x, y], blocked: 0, ignoreBlocked: 0 })
  const data: OriginalPcPlanningData = {
      limits: [64, 64],
      coverage: [[0, 0]],
      rows,
      loaded,
      terrain,
      pcLeader: null,
      restrictionMode: 0,
    },
    request: OriginalPcNearCollisionRequest = {
      actor: handle(1),
      targetHandle: handle(2),
      from: [10, 10],
      target: [11, 10],
      rotation: 5,
      collisionFlags: 0,
    }
  return { data, rows, loaded, terrain, request, run: () => near(data, request) }
}
test('near-target NoBlock is local and leaves actual Scenery flags unchanged', () => {
  const f = fixture(),
    before = JSON.stringify(f.data),
    r = f.run()
  assert.equal(r.blocked, 0)
  assert.equal(r.queries > 0, true)
  assert.deepEqual(r.lifeRows, [])
  assert.equal(JSON.stringify(f.data), before)
  assert.equal(r.leaderRead, false)
  assert.equal(Object.isFrozen(r), true)
})
test('near-target keeps an originally set NoBlock bit unchanged', () => {
  const f = fixture()
  f.rows[1] = row(2, 3, { baseFlags: 0x400 })
  const before = JSON.stringify(f.data)
  assert.equal(f.run().blocked, 0)
  assert.equal(JSON.stringify(f.data), before)
})
test('real Wall orientation still blocks the player next to a nonblocking target', () => {
  const f = fixture()
  f.rows.push(row(3, 0, { currentArt: (0x10000000 | (5 << 11)) >>> 0, spellFlags: 0 }))
  f.loaded.push({ location: [10, 10], rows: [2] })
  assert.equal(f.run().blocked, 1)
  assert.equal(f.rows[1]!.baseFlags, 0)
})
test('native non-wall blocker classification stays distinct from a hard near collision', () => {
  const f = fixture()
  f.rows.push(row(3, 16, { dead: false }))
  f.loaded[0]!.rows.push(2)
  const r = f.run()
  assert.equal(r.blocked, 0)
  assert.deepEqual(r.lifeRows, [2])
})
test('target terrain refusal precedes flags and loaded query consumption', () => {
  const f = fixture()
  f.terrain.find(r => r.location[0] === 11 && r.location[1] === 10)!.blocked = 1
  const r = f.run()
  assert.equal(r.blocked, 1)
  assert.equal(r.queries, 0)
  assert.deepEqual(r.reachedRows, [])
})
test('a reached collision fault cannot publish target flags or poison a later fresh image', () => {
  const f = fixture()
  f.rows.push(row(3, 16))
  f.loaded[0]!.rows.push(2)
  assert.throws(() => f.run(), /canonical life unavailable/)
  assert.equal(f.rows[1]!.baseFlags, 0)
  f.rows[2] = row(3, 16, { dead: false })
  assert.equal(f.run().blocked, 0)
})
test('foreign target, non-PC mover and invalid native collision flags refuse', () => {
  const f = fixture()
  assert.throws(() => near(f.data, { ...f.request, targetHandle: handle(99) }), /outside the captured image/)
  assert.throws(() => near(f.data, { ...f.request, actor: handle(2) }), /PC mover/)
  assert.throws(() => near(f.data, { ...f.request, collisionFlags: 4 }), /unsigned scalar/)
  assert.throws(() => near(f.data, { ...f.request, rotation: 8 }), /unsigned scalar/)
})
test('near collision request accessors and proxies never invoke their suppliers', () => {
  const f = fixture()
  let calls = 0
  const request = { ...f.request }
  Object.defineProperty(request, 'targetHandle', {
    enumerable: true,
    get() {
      calls++
      return handle(2)
    },
  })
  assert.throws(() => near(f.data, request), /accessor/)
  assert.throws(
    () =>
      near(
        f.data,
        new Proxy(f.request, {
          ownKeys() {
            calls++
            return []
          },
        }),
      ),
    /scalar DATA/,
  )
  assert.equal(calls, 0)
})

test('a Critter NoBlock bit does not skip the original life read', () => {
  const f = fixture()
  f.rows[1] = row(2, 16, { baseFlags: 0x400 })
  assert.throws(() => f.run(), /canonical life unavailable/)
  f.rows[1] = row(2, 16, { baseFlags: 0x400, dead: false })
  const r = f.run()
  assert.equal(r.blocked, 0)
  assert.deepEqual(r.lifeRows, [1])
  assert.equal(f.rows[1]!.baseFlags, 0x400)
})

test('PC closed Portal dependency is explicit and cached codes preserve native branch order', () => {
  const f = fixture()
  f.rows[1] = row(2, 1, {
    currentArt: (0x30000400 | (1 << 11)) >>> 0,
    portal: { flags: 1, open: false, unlock: 'unbound' },
  })
  assert.throws(
    () => f.run(),
    (e: any) => e.code === 'ORIGINAL_PC_PORTAL_PERMISSION_REQUIRED' && e.portal.low === 2 && e.rotation === 5,
  )
  for (const code of [0, 1]) {
    const result = near({ ...f.data, portalPermissions: [{ portal: handle(2), rotation: 5, code }] }, f.request)
    assert.equal(result.blocked, 0)
    assert.deepEqual(result.absentUnlockRows, [1])
    assert.deepEqual(result.portalPermissionRows, [1])
    assert.equal(result.leaderRead, false)
  }
  f.rows[1] = row(2, 1, {
    currentArt: (0x30000400 | (1 << 11)) >>> 0,
    portal: { flags: 0x80, open: false, unlock: 'bound' },
  })
  assert.equal(
    near({ ...f.data, portalPermissions: [{ portal: handle(2), rotation: 5, code: 5 }] }, f.request).blocked,
    0,
    'Busted skips the cached service and Unlock entirely',
  )
  f.rows[1] = row(2, 1, {
    currentArt: (0x30000400 | (1 << 11)) >>> 0,
    portal: { flags: 1, open: false, unlock: 'bound' },
  })
  assert.throws(
    () => near({ ...f.data, portalPermissions: [{ portal: handle(2), rotation: 5, code: 0 }] }, f.request),
    /Unlock3 requires script execution/,
  )
})
test('PC permission scalar cache refuses foreign rows duplicate directions and accessors without invocation', () => {
  const f = fixture()
  f.rows[1] = row(2, 1)
  const entry = { portal: handle(2), rotation: 5, code: 0 }
  assert.throws(
    () => near({ ...f.data, portalPermissions: [{ ...entry, portal: handle(1) }] }, f.request),
    /known unique Portal/,
  )
  assert.throws(() => near({ ...f.data, portalPermissions: [entry, entry] }, f.request), /known unique Portal/)
  assert.throws(() => near({ ...f.data, portalPermissions: [{ ...entry, code: 6 }] }, f.request), /unsigned scalar/)
  let calls = 0
  const bad = { ...entry }
  Object.defineProperty(bad, 'code', {
    enumerable: true,
    get() {
      calls++
      return 0
    },
  })
  assert.throws(() => near({ ...f.data, portalPermissions: [bad] }, f.request), /accessor/)
  assert.equal(calls, 0)
})

test('426560 collision keeps the genuine target blocking while near-target425840 brackets it NoBlock', () => {
  const f = fixture(),
    before = JSON.stringify(f.data)
  assert.equal(f.run().blocked, 0)
  const result = probe(f.data, { actor: f.request.actor, from: f.request.from, rotation: 5, collisionFlags: 0 })
  assert.equal(result.blocked, 1)
  assert.equal(result.softPenalty, 0)
  assert.equal(JSON.stringify(f.data), before)
  assert.equal(result.leaderRead, false)
  assert.equal(Object.isFrozen(result), true)
})
test('426560 collision observes living non-wall blockers that425840 classifies separately', () => {
  const f = fixture()
  f.rows[1] = row(2, 16, { dead: false })
  assert.equal(f.run().blocked, 0)
  const result = probe(
    { ...f.data, terrain: [] },
    { actor: f.request.actor, from: f.request.from, rotation: 5, collisionFlags: 0 },
  )
  assert.equal(result.blocked, 1)
  assert.deepEqual(result.lifeRows, [1])
  assert.equal(result.queries > 0, true)
})
test('426560 collision is independent of terrain and keeps ordinary0..7 flags', () => {
  const f = fixture()
  f.loaded.length = 0
  for (let flags = 0; flags < 8; flags++)
    assert.equal(
      probe(
        { ...f.data, terrain: [] },
        { actor: f.request.actor, from: f.request.from, rotation: 5, collisionFlags: flags },
      ).blocked,
      0,
    )
  assert.throws(
    () => probe(f.data, { actor: f.request.actor, from: f.request.from, rotation: 5, collisionFlags: 8 }),
    /unsigned scalar/,
  )
})
test('426560 collision rejects accessors proxies and non-PC movers before querying', () => {
  const f = fixture(),
    request = { actor: f.request.actor, from: f.request.from, rotation: 5, collisionFlags: 0 }
  let calls = 0
  Object.defineProperty(request, 'collisionFlags', {
    enumerable: true,
    get() {
      calls++
      return 0
    },
  })
  assert.throws(() => probe(f.data, request), /accessor/)
  assert.throws(
    () =>
      probe(
        f.data,
        new Proxy(request, {
          ownKeys() {
            calls++
            return []
          },
        }),
      ),
    /scalar DATA/,
  )
  assert.throws(
    () => probe(f.data, { actor: f.request.targetHandle, from: f.request.from, rotation: 5, collisionFlags: 0 }),
    /PC mover/,
  )
  assert.equal(calls, 0)
})
