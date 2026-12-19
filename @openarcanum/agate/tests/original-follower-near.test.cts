// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  OriginalNearObject,
  OriginalNearActor,
  OriginalNearServices,
} from '../dist-types/server/authority/OriginalFollowerNear'
import type { Position } from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let source: typeof import('../dist-types/server/authority/OriginalFollowerNear')
let near: typeof import('../dist-types/server/authority/OriginalFollowerPolicy').originalFollowerNear
before(async () => {
  const { build } = await import('esbuild')
  const root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalFollowerNear.ts'; export {originalFollowerNear} from './server/authority/OriginalFollowerPolicy.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-follower-near-tests.ts',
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
  source = compiled.exports
  near = compiled.exports.originalFollowerNear
})
function object(id: string, changes: Partial<OriginalNearObject> = {}): OriginalNearObject {
  return {
    id,
    type: 3,
    baseFlags: 0,
    spellFlags: 0,
    screenOffset: [0, 0],
    currentArtId: null,
    sceneryFlags: 0,
    ...changes,
  }
}
function wall(id: string, rotation: number, piece = 0, changes: Partial<OriginalNearObject> = {}): OriginalNearObject {
  return object(id, { type: 0, currentArtId: 0x10000000 | (rotation << 11) | (piece << 14), ...changes })
}
function portal(id: string, rotation: number, changes: Partial<OriginalNearObject> = {}): OriginalNearObject {
  return object(id, { type: 1, currentArtId: 0x30000400 | (rotation << 11), portalOpen: false, ...changes })
}
function fixture() {
  const tiles = new Map<string, OriginalNearObject[]>(),
    visits: Position[] = [],
    portalCalls: string[] = []
  const actor: OriginalNearActor = { id: 'follower', location: [10, 10], spellFlags: 0, canOpen: true, canJump: true }
  const leader = { id: 'leader', location: [10, 9] as Position }
  const services: OriginalNearServices = {
    targetTileBlocked: () => false,
    inBounds: ([x, y]) => x >= 0 && y >= 0 && x < 64 && y < 64,
    objectsAt: location => {
      visits.push([...location])
      return tiles.get(location.join(',')) ?? []
    },
    portalPermission: (_actor, row) => {
      portalCalls.push(row.id)
      return 'allow'
    },
  }
  const put = (location: Position, ...rows: OriginalNearObject[]) => tiles.set(location.join(','), rows)
  const probe = (direction: Position = [0, -1], ownActor = actor) =>
    source.probeOriginalFollowerNear(ownActor, leader, direction, services)
  return { tiles, visits, actor, leader, services, put, probe, portalCalls }
}
test('Near preserves native wall orientation at both endpoints and ignores walls elsewhere on the ray', () => {
  const f = fixture()
  f.put([10, 10], wall('source-edge', 0))
  assert.equal(f.probe().blockerType, 0)
  f.put([10, 10], wall('other-edge', 2))
  assert.equal(f.probe().blockerPresent, false)
  f.put([10, 9], wall('destination-opposite-edge', 4))
  assert.equal(f.probe().blockerPresent, true)
  f.put([10, 9], wall('destination-other-edge', 0))
  f.put([10, 8], wall('beyond-single-edge', 4))
  assert.equal(f.probe().blockerPresent, false)
})
test('Near uses native window pane and opening pieces, jump capability, and wall-owned PassWalled', () => {
  const f = fixture()
  for (const piece of [10, 13, 14, 17, 18, 19]) {
    f.put([10, 10], wall('pane', 1, piece))
    assert.equal(f.probe().blockerPresent, false)
    assert.equal(f.probe([0, -1], { ...f.actor, canJump: false }).blockerType, 0)
    assert.equal(f.probe([0, -1], { ...f.actor, spellFlags: 0x20000 }).blockerType, 0)
    assert.equal(f.probe([-1, -1]).blockerType, 0)
  }
  for (const piece of [22, 25, 26, 29, 30, 31, 32]) {
    f.put([10, 10], wall('opening', 1, piece))
    assert.equal(f.probe([0, -1], { ...f.actor, canJump: false }).blockerPresent, false)
  }
  f.put([10, 10], wall('pass-walled', 1, 0, { spellFlags: 0x100000 }))
  assert.equal(f.probe().blockerPresent, false)
  f.put([10, 10], wall('ordinary', 1))
  assert.equal(f.probe([0, -1], { ...f.actor, spellFlags: 0x100000 }).blockerType, 0)
})
test('a first nonwall masks a later wall in a diagonal instead of becoming a generic collision failure', () => {
  const f = fixture()
  f.put([10, 10], wall('third-subedge-wall', 1))
  f.put([9, 10], object('first-subedge-scenery'))
  const result = f.probe([-1, -1])
  assert.equal(result.blockerType, 3)
  assert.equal(near(1, 2, result), true)
  assert.deepEqual(f.visits, [
    [10, 10],
    [9, 10],
  ])
  f.put([9, 10])
  assert.equal(near(1, 2, f.probe([-1, -1])), false)
})
test('diagonal traversal inspects the four cardinal subedges in source order', () => {
  const f = fixture()
  assert.equal(f.probe([-1, -1]).blockerPresent, false)
  assert.deepEqual(f.visits, [
    [10, 10],
    [9, 10],
    [9, 10],
    [9, 9],
    [10, 10],
    [10, 9],
    [10, 9],
    [9, 9],
  ])
})
test('native tile insertion keys retain equal-key sequence and Wall/Portal insertion behavior', () => {
  const z = object('z'),
    a = object('a'),
    flat = object('flat', { baseFlags: 4 })
  assert.deepEqual(
    source.orderOriginalNearObjects([z, a, flat]).map(row => row.id),
    ['flat', 'z', 'a'],
  )
  const under = object('under-all', { baseFlags: 4, sceneryFlags: 0x200 })
  assert.deepEqual(
    source.orderOriginalNearObjects([flat, z, under]).map(row => row.id),
    ['under-all', 'flat', 'z'],
  )
  assert.deepEqual(
    source
      .orderOriginalNearObjects([wall('first-wall', 1), wall('second-wall', 5), portal('portal', 5)])
      .map(row => row.id),
    ['first-wall', 'portal', 'second-wall'],
  )
  const f = fixture()
  f.put([10, 9], wall('opposite-wall', 5), object('front-scenery', { screenOffset: [0, -20] }))
  assert.equal(f.probe().blockerType, 3)
  assert.throws(
    () => source.orderOriginalNearObjects([object('unknown-flat-flags', { baseFlags: 4, sceneryFlags: undefined })]),
    /flat scenery ordering flags/,
  )
})
test('object filtering preserves native critter and NoBlock distinctions and temporary leader NoBlock', () => {
  const f = fixture()
  f.put(
    [10, 9],
    object('off', { baseFlags: 2 }),
    object('destroyed', { baseFlags: 1 }),
    object('no-block', { baseFlags: 0x400 }),
  )
  assert.equal(f.probe().blockerPresent, false)
  f.put([10, 9], object('live-npc', { type: 16, baseFlags: 0x400, dead: false }))
  assert.equal(f.probe().blockerType, 16)
  f.put([10, 9], object('dead-npc', { type: 16, dead: true }))
  assert.equal(f.probe().blockerPresent, false)
  f.put([10, 9], object('leader'))
  assert.equal(f.probe().blockerPresent, false)
  assert.equal(f.tiles.get('10,9')![0]!.baseFlags, 0)
  f.put([10, 9], object('leader', { type: 15, dead: false }))
  assert.equal(f.probe().blockerType, 15)
})
test('target floor blocking ends Near before object traversal or portal permission', () => {
  const f = fixture()
  f.services.targetTileBlocked = () => true
  assert.equal(near(1, 2, f.probe()), false)
  assert.deepEqual(f.visits, [])
})
test('closed portals use injected permission, while open/damaged/nonopenable paths avoid that callback', () => {
  const f = fixture()
  f.put([10, 10], portal('closed', 1))
  assert.equal(f.probe().blockerPresent, false)
  assert.deepEqual(f.portalCalls, ['closed'])
  f.services.portalPermission = () => 'deny'
  assert.equal(f.probe().blockerType, 1)
  assert.equal(near(1, 2, f.probe()), true)
  f.services.portalPermission = () => {
    throw new Error('must not call')
  }
  assert.equal(f.probe([0, -1], { ...f.actor, canOpen: false }).blockerType, 1)
  f.put([10, 10], portal('open', 1, { portalOpen: true }))
  assert.equal(f.probe().blockerPresent, false)
  f.put([10, 10], portal('damaged', 1, { currentArtId: 0x30000e00 }))
  assert.equal(f.probe().blockerPresent, false)
})
test('missing raw art, life state, portal permission, or unsupported map edge fails explicitly', () => {
  const f = fixture()
  f.put([10, 10], wall('missing-art', 1, 0, { currentArtId: null }))
  assert.throws(() => f.probe(), /missing original wall\/portal artwork/)
  f.put([10, 10])
  f.put([10, 9], object('missing-life', { type: 16 }))
  assert.throws(() => f.probe(), /missing authoritative critter life state/)
  f.put([10, 9])
  f.put([10, 10], portal('unsupported-unlock', 1))
  f.services.portalPermission = () => 'unsupported'
  assert.throws(
    () => f.probe(),
    (error: unknown) => error instanceof source.OriginalNearUnsupportedError && error.objectId === 'unsupported-unlock',
  )
  f.put([10, 10])
  f.services.inBounds = ([x, y]) => x >= 10 && y >= 9
  assert.throws(() => f.probe([-1, -1]), /edge leaves the reviewed map bounds/)
  // A first source-edge blocker ends traversal before the unsupported step.
  f.put([10, 10], wall('first-blocker', 7))
  assert.equal(f.probe([-1, -1]).blockerType, 0)
})
test('portal permission uses raw ART adjacency and directional indoor-to-outdoor lock bypass', () => {
  const deltas: Position[] = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
  ]
  for (let rotation = 0; rotation < 8; rotation++) {
    assert.deepEqual(source.originalNearPortalAdjacent([10, 10], rotation), [
      10 + deltas[rotation]![0],
      10 + deltas[rotation]![1],
    ])
    for (let direction = 0; direction < 8; direction++) {
      const opposite = [(direction + 3) % 8, (direction + 4) % 8, (direction + 5) % 8].includes(rotation)
      const base = {
        actorType: 'npc' as const,
        hasPcLeader: true,
        alwaysLocked: false,
        portalRotation: rotation,
        traversalRotation: direction,
      }
      assert.equal(
        source.originalNearPortalLockBypass({ ...base, portalOutdoor: false, adjacentOutdoor: true }),
        !opposite,
      )
      assert.equal(
        source.originalNearPortalLockBypass({ ...base, portalOutdoor: true, adjacentOutdoor: false }),
        opposite,
      )
      assert.equal(
        source.originalNearPortalLockBypass({ ...base, portalOutdoor: false, adjacentOutdoor: false }),
        false,
      )
      assert.equal(source.originalNearPortalLockBypass({ ...base, portalOutdoor: true, adjacentOutdoor: true }), false)
    }
  }
})
test('NPCs without a PC leader bypass lock geometry; AlwaysLocked prevents this permission bypass', () => {
  const base = {
    alwaysLocked: false,
    portalRotation: 0,
    traversalRotation: 0,
    portalOutdoor: false,
    adjacentOutdoor: false,
  }
  assert.equal(source.originalNearPortalLockBypass({ ...base, actorType: 'npc', hasPcLeader: false }), true)
  assert.equal(source.originalNearPortalLockBypass({ ...base, actorType: 'npc', hasPcLeader: true }), false)
  assert.equal(source.originalNearPortalLockBypass({ ...base, actorType: 'pc' }), false)
  assert.equal(
    source.originalNearPortalLockBypass({ ...base, actorType: 'npc', hasPcLeader: false, alwaysLocked: true }),
    false,
  )
  assert.equal(
    source.originalNearPortalLockBypass({ ...base, actorType: 'pc', portalOutdoor: false, adjacentOutdoor: true }),
    true,
  )
})
test('portal direction helpers reject missing leader/floor capability or invalid raw rotations', () => {
  const base = {
    actorType: 'npc' as const,
    hasPcLeader: true,
    alwaysLocked: false,
    portalRotation: 0,
    traversalRotation: 0,
    portalOutdoor: false,
    adjacentOutdoor: true,
  }
  assert.throws(() => source.originalNearPortalLockBypass({ ...base, hasPcLeader: undefined }), /ultimate PC leader/)
  assert.throws(
    () => source.originalNearPortalLockBypass({ ...base, portalOutdoor: undefined as unknown as boolean }),
    /floor type/,
  )
  assert.throws(() => source.originalNearPortalLockBypass({ ...base, traversalRotation: 8 }), /rotation/)
  assert.throws(() => source.originalNearPortalAdjacent([10, 10], -1), /rotation/)
})

test('loaded Near buckets preserve Wall/Portal and UnderAll physical links instead of reinserting them', () => {
  const f = fixture(),
    sequence = [
      object('under-a', { baseFlags: 4 | 0x400, sceneryFlags: 0x200 }),
      object('under-b', { baseFlags: 4 | 0x400, sceneryFlags: 0x200 }),
      wall('first-wall', 1),
      wall('second-wall', 5),
      portal('portal', 5),
    ]
  const bucket = source.orderOriginalNearObjects(sequence),
    original = bucket.map(row => row.id)
  assert.deepEqual(original, ['under-b', 'under-a', 'first-wall', 'portal', 'second-wall'])
  assert.deepEqual(
    source.orderOriginalNearObjects(bucket).map(row => row.id),
    ['under-a', 'under-b', 'first-wall', 'second-wall', 'portal'],
  )
  f.services.objectsAt = () => {
    assert.fail('loaded bucket must bypass insertion-history provider')
  }
  f.services.loadedObjectsAt = ([x, y]) => (x === 10 && y === 9 ? bucket : [])
  f.services.portalPermission = (_actor, row) => {
    f.portalCalls.push(row.id)
    return 'deny'
  }
  assert.equal(f.probe().blockerType, 1, 'physical portal precedes the opposing wall')
  assert.deepEqual(f.portalCalls, ['portal'])
  assert.deepEqual(
    bucket.map(row => row.id),
    original,
  )
})

test('loaded Near queries snapshot links before permission changes the physical bucket', () => {
  const f = fixture(),
    bucket = [portal('first', 1), portal('second', 1)]
  f.services.objectsAt = () => {
    assert.fail('loaded bucket must take precedence')
  }
  f.services.loadedObjectsAt = ([x, y]) => (x === 10 && y === 10 ? bucket : [])
  f.services.portalPermission = (_actor, row) => {
    f.portalCalls.push(row.id)
    if (row.id === 'first') {
      bucket.splice(0, bucket.length, portal('replacement', 1))
      return 'allow'
    }
    return 'deny'
  }
  assert.equal(f.probe().blockerType, 1)
  assert.deepEqual(f.portalCalls, ['first', 'second'])
  assert.deepEqual(
    bucket.map(row => row.id),
    ['replacement'],
  )
})

test('loaded Near uses the exact query DTO admission and maps failures without falling back', () => {
  const f = fixture()
  f.services.objectsAt = () => {
    assert.fail('malformed loaded input cannot fall back to reinsertion')
  }
  for (const bucket of [
    [object('duplicate'), object('duplicate')],
    [object('bad-offset', { screenOffset: [0, NaN] })],
  ]) {
    f.services.loadedObjectsAt = () => bucket
    assert.throws(
      () => f.probe(),
      (error: unknown) =>
        error instanceof source.OriginalNearUnsupportedError &&
        (error.objectId === 'duplicate' || error.objectId === 'bad-offset'),
    )
  }
  let reads = 0
  const row = object('accessor')
  Object.defineProperty(row, 'id', {
    get() {
      reads++
      return 'accessor'
    },
  })
  f.services.loadedObjectsAt = () => [row]
  assert.throws(
    () => f.probe(),
    (error: unknown) => error instanceof source.OriginalNearUnsupportedError && /own data/.test(error.message),
  )
  assert.equal(reads, 0)
  f.services.loadedObjectsAt = () => {
    throw new Error('provider failed')
  }
  assert.throws(() => f.probe(), /provider failed/)
})
