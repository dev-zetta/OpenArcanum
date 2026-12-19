// SPDX-License-Identifier: GPL-3.0-or-later
// Owned ordered ports + actual geometry kernels and ScriptEngine only.
// This file grants no Source actor/world, query, Portal or goal authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalActorCollision'",
          "export {originalActorSceneryArtRotation} from './server/authority/OriginalActorScenery'",
          "export * from './server/authority/OriginalSpellGeometry'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-actor-collision.ts',
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
type Actor = {
  id: string
  type: number
  aid: number
  rotation: number
  piece: number
  spell: number
  flags: number
  dead: boolean
  damage: number
  open: boolean
  permission: boolean
  leader: Actor | null
  goals: number[]
}
const actor = (id: string, type: number, extra: Partial<Actor> = {}): Actor => ({
  id,
  type,
  aid: 1,
  rotation: 1,
  piece: 0,
  spell: 0,
  flags: 0,
  dead: false,
  damage: 0,
  open: false,
  permission: false,
  leader: null,
  goals: [],
  ...extra,
})
const at = (low = 20, high = 20) => ({ low, high })
const geometry = { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 100n, y: 100n }, zoom: 1 }
function fixture() {
  const events: any[] = [],
    mover = actor('mover', 16),
    queries: { location: { low: number; high: number }; mask: number; rows: Actor[]; closed: boolean }[] = [],
    state = { mode: 0, restriction: 0 },
    lists = new Map<string, Actor[]>(),
    art = new Map<number, Actor>(),
    key = (p: any, mask: number) => p.low + ',' + p.high + ':' + mask
  const host: any = {
    queryLocation(p: any, mask: number) {
      const q = { location: { ...p }, mask, rows: lists.get(key(p, mask)) ?? [], closed: false }
      queries.push(q)
      events.push(['query', p.low, p.high, mask])
      return q
    },
    handles(q: any) {
      events.push(['handles', q.mask])
      return q.rows
    },
    cleanupQuery(q: any) {
      assert.equal(q.closed, false)
      q.closed = true
      events.push(['cleanup', q.mask])
    },
    objectType(a: Actor) {
      events.push(['type', a.id])
      return a.type
    },
    currentArt(a: Actor) {
      events.push(['aid', a.id])
      assert.equal(a.type === 0 || a.type === 1, true)
      art.set(a.aid, a)
      return a.aid
    },
    artRotation(aid: number) {
      events.push(['rotation', aid])
      return art.get(aid)!.rotation
    },
    wallPiece(aid: number) {
      events.push(['piece', aid])
      return art.get(aid)!.piece
    },
    spellFlags(a: Actor) {
      events.push(['spell', a.id])
      return a.spell
    },
    portalDamage(aid: number) {
      events.push(['damage', aid])
      return art.get(aid)!.damage
    },
    portalOpen(a: Actor) {
      events.push(['open', a.id])
      return a.open
    },
    portalBlocks(a: Actor, p: Actor, dir: number) {
      assert.equal(a === mover, true)
      events.push(['permission', p.id, dir])
      return p.permission
    },
    objectFlags(a: Actor) {
      events.push(['flags', a.id])
      return a.flags
    },
    isDead(a: Actor) {
      events.push(['dead', a.id])
      return a.dead
    },
    locationInDirection(p: any, dir: number) {
      events.push(['step', p.low, p.high, dir])
      return api.originalSpellLocationInDirection(p, dir, geometry)
    },
    leader(a: Actor) {
      events.push(['leader', a.id])
      return a.leader
    },
    restrictionMode() {
      events.push('mode')
      return state.mode
    },
    pcLedRestriction(a: Actor, b: Actor) {
      events.push(['pc-restriction', a.id, b.id])
      return state.restriction
    },
    hasGoal(a: Actor, goal: number) {
      events.push(['goal', a.id, goal])
      return a.goals.includes(goal) ? 1 : 0
    },
  }
  return {
    events,
    mover,
    queries,
    state,
    host,
    put(p: any, mask: number, ...rows: Actor[]) {
      lists.set(key(p, mask), rows)
    },
    run(rotation = 1, flags = 0, location = at(), originalRotation?: number) {
      return api.originalActorCollisionTraversal(
        { mover, location, rotation, flags, ...(originalRotation === undefined ? {} : { originalRotation }) },
        host,
      )
    },
  }
}
function proof(value: any) {
  return [value.status, value.blocker?.id ?? null, value.blockerClass, value.softPenalty]
}
function calls(f: ReturnType<typeof fixture>, kind: string) {
  return f.events.filter(row => Array.isArray(row) && row[0] === kind)
}
test('ordinary odd query order and blocker channel are independent of native numeric status', () => {
  const f = fixture(),
    first = actor('first', 2),
    late = actor('late', 3)
  f.put(at(19, 20), 0x3801f, first, late)
  const value = f.run()
  assert.deepEqual(proof(value), [0, 'first', 2, 0])
  assert.equal(Object.isFrozen(value), true)
  assert.deepEqual(f.events, [
    ['query', 20, 20, 3],
    ['handles', 3],
    ['cleanup', 3],
    ['step', 20, 20, 1],
    ['query', 19, 20, 0x3801f],
    ['handles', 0x3801f],
    ['type', 'first'],
    ['flags', 'first'],
    ['cleanup', 0x3801f],
  ])
  assert.equal(
    f.queries.every(q => q.closed),
    true,
  )
  assert.deepEqual(
    api.originalActorCollisionBlocked({ mover: f.mover, location: at(), rotation: 1, flags: 0 }, f.host),
    { blocked: 1, softPenalty: 0 },
  )
  const soft = fixture()
  soft.put(at(), 3, actor('window', 0, { piece: 10 }))
  soft.put(at(19, 20), 0x3801f, actor('target', 3))
  assert.deepEqual(proof(soft.run()), [0, 'target', 3, 1], 'class3 and soft1 coexist; neither is the numeric status')
})
test('even recursion preserves four edge order, per-entry soft reset and all short-circuit positions', () => {
  const f = fixture(),
    window = actor('window', 0, { aid: 7, rotation: 7, piece: 10 })
  f.put(at(), 3, window)
  assert.deepEqual(proof(f.run(0, 0, at(), 1)), [0, null, null, 0], 'last recursive out-slot replaces earlier soft1')
  assert.deepEqual(
    calls(f, 'query').map(row => row.slice(1)),
    [
      [20, 20, 3],
      [20, 19, 0x3801f],
      [20, 19, 3],
      [19, 19, 0x3801f],
      [20, 20, 3],
      [19, 20, 0x3801f],
      [19, 20, 3],
      [19, 19, 0x3801f],
    ],
  )
  for (let stop = 0; stop < 4; stop++) {
    const g = fixture(),
      block = actor('block' + stop, 2),
      original = g.host.queryLocation
    let targetReads = 0
    g.host.queryLocation = (p: any, mask: number) => {
      const q = original(p, mask)
      if (mask === 0x3801f && targetReads++ === stop) q.rows = [block]
      return q
    }
    assert.deepEqual(proof(g.run(0)), [0, block.id, 2, 0])
    assert.equal(g.queries.length, (stop + 1) * 2)
    assert.equal(
      g.queries.every(q => q.closed),
      true,
    )
  }
})
test('a solid wall prevents a diagonal corner cut while the outside cardinal approach stays clear', () => {
  const f = fixture(),
    wall = actor('owned-corner-wall', 0, {
      aid: (1 << 28) | (21 << 14) | (5 << 11),
      piece: 21,
      rotation: 5,
      flags: 0x400,
    })
  f.host.artRotation = api.originalActorSceneryArtRotation
  f.put(at(19, 20), 0x3801f, wall)
  f.put(at(19, 20), 3, wall)
  assert.deepEqual(proof(f.run(2, 0, at(20, 20))), [0, wall.id, 0, 0])
  assert.deepEqual(
    calls(f, 'query').map(row => row.slice(1)),
    [
      [20, 20, 3],
      [19, 20, 0x3801f],
    ],
  )
  assert.equal(calls(f, 'flags').length, 0, 'Wall collision uses ART and Spell flags, not generic NoBlock')
  f.events.length = 0
  assert.deepEqual(proof(f.run(1, 0, at(20, 21))), [0, null, null, 0])
  assert.deepEqual(
    calls(f, 'query').map(row => row.slice(1)),
    [
      [20, 21, 3],
      [19, 21, 0x3801f],
    ],
  )
  assert.equal(
    f.queries.every(q => q.closed),
    true,
  )
})
test('native location failure keeps status and scratch semantics instead of becoming a clear tile', () => {
  const edge = fixture()
  assert.deepEqual(proof(edge.run(0, 0, at(0, 0))), [1, null, null, 0])
  assert.equal(edge.queries.length, 1)
  assert.equal(edge.queries[0]!.closed, true)
  const f = fixture()
  let steps = 0
  f.host.locationInDirection = (p: any, dir: number) => {
    f.events.push(['step', p.low, p.high, dir])
    steps++
    return steps === 2 ? at(20, 19) : steps === 5 ? at(19, 20) : null
  }
  assert.deepEqual(
    proof(f.run(0)),
    [4, null, null, 0],
    'four odd failure statuses are added; the two outer moves succeed',
  )
  const soft = fixture()
  soft.put(at(), 3, actor('window', 0, { piece: 10 }))
  soft.host.locationInDirection = () => null
  assert.deepEqual(proof(soft.run()), [1, null, null, 1], 'odd failure retains previously set soft output')
  assert.deepEqual(
    api.originalActorCollisionBlocked({ mover: soft.mover, location: at(), rotation: 1, flags: 0 }, soft.host),
    { blocked: 1, softPenalty: 1 },
  )
})
test('all native window pieces preserve six hard/soft windows and seven unconditional pass pieces on both sides', () => {
  const small = [10, 13, 14, 17, 18, 19],
    large = [22, 25, 26, 29, 30, 31, 32]
  let checked = 0
  for (const piece of [...small, ...large])
    for (const flags of [0, 2])
      for (const original of [0, 1])
        for (const target of [false, true]) {
          const f = fixture(),
            wall = actor('wall', 0, { piece, aid: target ? 5 : 1, rotation: target ? 5 : 1 })
          f.put(target ? at(19, 20) : at(), target ? 0x3801f : 3, wall)
          const value = f.run(1, flags, at(), original),
            hard = small.includes(piece) && (flags === 2 || original === 0),
            soft = small.includes(piece) && flags === 0 && original === 1
          assert.deepEqual(proof(value), [0, hard ? 'wall' : null, hard ? 0 : null, soft ? 1 : 0])
          assert.equal(calls(f, 'spell').length, 0)
          checked++
        }
  assert.equal(checked, 104)
})
test('solid Wall uses actual Spell100000, normalizes facing and reads no unrelated object flags', () => {
  for (const target of [false, true]) {
    const f = fixture(),
      wall = actor('wall', 0, { rotation: target ? 4 : 0, spell: 0 })
    f.put(target ? at(19, 20) : at(), target ? 0x3801f : 3, wall)
    assert.deepEqual(proof(f.run()), [0, 'wall', 0, 0])
    assert.equal(calls(f, 'flags').length, 0)
    wall.spell = 0x100000
    assert.deepEqual(proof(f.run()), [0, null, null, 0])
    wall.rotation = 3
    f.events.length = 0
    assert.deepEqual(proof(f.run()), [0, null, null, 0])
    assert.equal(calls(f, 'piece').length, 0)
  }
})
test('Portal damaged/open/default/permission gates preserve exact laziness on current and target sides', () => {
  for (const target of [false, true]) {
    const f = fixture(),
      portal = actor('portal', 1, { aid: target ? 5 : 1, rotation: target ? 5 : 1, permission: true })
    f.put(target ? at(19, 20) : at(), target ? 0x3801f : 3, portal)
    portal.damage = 0x200
    assert.deepEqual(proof(f.run()), [0, null, null, 0])
    assert.equal(calls(f, 'open').length, 0)
    assert.equal(calls(f, 'permission').length, 0)
    f.events.length = 0
    portal.damage = 0
    portal.open = true
    assert.deepEqual(proof(f.run()), [0, null, null, 0])
    assert.equal(calls(f, 'permission').length, 0)
    f.events.length = 0
    portal.open = false
    assert.deepEqual(proof(f.run(1, 1)), [0, 'portal', 1, 0])
    assert.equal(calls(f, 'permission').length, 0)
    f.events.length = 0
    assert.deepEqual(proof(f.run()), [0, 'portal', 1, 0])
    assert.deepEqual(calls(f, 'permission'), [['permission', 'portal', 1]])
    portal.permission = false
    assert.deepEqual(proof(f.run()), [0, null, null, 0])
    assert.equal(calls(f, 'flags').length, 0)
  }
})
test('target objects retain NoBlock400 and live/dead/critter-bypass gates without invented visibility or CurrentAid reads', () => {
  const f = fixture(),
    rows = [actor('pass', 3, { flags: 0x400 }), actor('dead', 16, { dead: true }), actor('live', 15), actor('late', 2)]
  f.put(at(19, 20), 0x3801f, ...rows)
  assert.deepEqual(proof(f.run()), [0, 'live', 15, 0])
  assert.deepEqual(calls(f, 'dead'), [
    ['dead', 'dead'],
    ['dead', 'live'],
  ])
  assert.equal(calls(f, 'aid').length, 0)
  f.events.length = 0
  assert.deepEqual(proof(f.run(1, 4)), [0, 'late', 2, 0])
  assert.equal(calls(f, 'dead').length, 0)
  assert.equal(
    calls(f, 'flags').some(row => row[1] === 'live'),
    false,
  )
  rows[0]!.flags = 0x20 | 0x10 | 0x2
  f.events.length = 0
  assert.deepEqual(
    proof(f.run()),
    [0, 'pass', 3, 0],
    'query acquisition owns exclusion3; kernel does not add NoDraw/Inventory/cover filtering',
  )
  const bad = fixture()
  bad.put(at(), 3, actor('wrong-current-mask', 3))
  assert.throws(() => bad.run(), /mask3 requires actual Wall0\/Portal1/)
  assert.equal(calls(bad, 'aid').length, 0)
  assert.equal(bad.queries[0]!.closed, true)
})
test('query cleanup covers provider faults, dual faults, malformed list accessors and asynchronous reached results', () => {
  const f = fixture()
  f.put(at(), 3, actor('wall', 0))
  f.host.wallPiece = () => {
    throw Error('owned wall failure')
  }
  assert.throws(() => f.run(), /owned wall failure/)
  assert.equal(f.queries[0]!.closed, true)
  assert.equal(f.queries.length, 1)
  const g = fixture()
  g.put(at(), 3, actor('wall', 0))
  g.host.currentArt = () => {
    throw Error('owned primary')
  }
  g.host.cleanupQuery = () => {
    throw Error('owned cleanup')
  }
  let failure: any
  try {
    g.run()
  } catch (error) {
    failure = error
  }
  assert.equal(failure instanceof AggregateError, true)
  assert.deepEqual(
    failure.errors.map((e: Error) => e.message),
    ['owned primary', 'owned cleanup'],
  )
  const h = fixture()
  let invoked = 0
  h.host.handles = () => {
    const rows: any = []
    Object.defineProperty(rows, '0', {
      get() {
        invoked++
        return actor('never', 0)
      },
      enumerable: true,
    })
    return rows
  }
  assert.throws(() => h.run(), /query row accessor/)
  assert.equal(invoked, 0)
  assert.equal(h.queries[0]!.closed, true)
  const async = fixture()
  async.put(at(), 3, actor('wall', 0))
  async.host.artRotation = () => Promise.resolve(1)
  assert.throws(() => async.run(), /synchronous unsigned/)
  assert.equal(async.queries[0]!.closed, true)
  const cleanup = fixture()
  cleanup.host.cleanupQuery = () => Promise.resolve()
  assert.throws(() => cleanup.run(), /synchronous void/)
})
test('4B8D50 bridge preserves dominant-axis and exact half-slope ties instead of sign-only facing', () => {
  const vectors = [
    [4, 1, 5],
    [4, 2, 4],
    [1, 4, 3],
    [2, 4, 4],
    [-4, -1, 1],
    [-4, -2, 0],
    [-1, -4, 7],
    [-2, -4, 0],
    [0, 0, 5],
  ]
  for (const [dx, dy, expected] of vectors) {
    const f = fixture()
    api.originalActorCollisionToward({ mover: f.mover, from: at(), target: at(20 + dx!, 20 + dy!), flags: 0 }, f.host)
    assert.equal(api.originalSpellRotationBetween(at(), at(20 + dx!, 20 + dy!)), expected)
    // An even direction recursively probes odd edges; the first read gives
    // its exact counterclockwise edge, an odd direction reads itself.
    assert.equal(calls(f, 'step')[0]![3], expected! & 1 ? expected : (expected! + 7) % 8)
  }
})
test('first Trap and first Scenery goal preserve loaded order, 4B-before-4D laziness and cleanup', () => {
  const f = fixture(),
    first = actor('first', 17),
    second = actor('second', 17)
  f.put(at(), 0x20000, first, second)
  assert.equal(api.firstOriginalActorRestriction(at(), f.host) === first, true)
  assert.deepEqual(f.events, [
    ['query', 20, 20, 0x20000],
    ['handles', 0x20000],
    ['cleanup', 0x20000],
  ])
  f.events.length = 0
  const a = actor('a', 3),
    b = actor('b', 3, { goals: [0x4d] }),
    c = actor('c', 3, { goals: [0x4b] })
  f.put(at(), 8, a, b, c)
  assert.equal(api.firstOriginalActorSpecialRestriction(at(), f.host) === b, true)
  assert.deepEqual(calls(f, 'goal'), [
    ['goal', 'a', 0x4b],
    ['goal', 'a', 0x4d],
    ['goal', 'b', 0x4b],
    ['goal', 'b', 0x4d],
  ])
  b.goals = [0x4b]
  f.events.length = 0
  assert.equal(api.firstOriginalActorSpecialRestriction(at(), f.host) === b, true)
  assert.deepEqual(calls(f, 'goal'), [
    ['goal', 'a', 0x4b],
    ['goal', 'a', 0x4d],
    ['goal', 'b', 0x4b],
  ])
  assert.equal(
    f.queries.every(q => q.closed),
    true,
  )
  const empty = fixture()
  assert.equal(api.firstOriginalActorRestriction(at(), empty.host), null)
  assert.equal(api.firstOriginalActorSpecialRestriction(at(), empty.host), null)
})
test('4BBFE0 uses genuine type, flags-before-PCleader, native restriction mode and mandatory reached unknown leaf', () => {
  const f = fixture(),
    target = actor('trap', 17)
  assert.equal(api.originalActorObjectRestricts(null, target, f.host), 0)
  assert.deepEqual(f.events, [])
  f.mover.type = 3
  assert.equal(api.originalActorObjectRestricts(f.mover, target, f.host), 0)
  assert.deepEqual(f.events, [['type', 'mover']])
  f.mover.type = 16
  f.events.length = 0
  assert.equal(api.originalActorObjectRestricts(f.mover, target, f.host), 1)
  assert.deepEqual(f.events, [
    ['type', 'mover'],
    ['flags', 'trap'],
    ['leader', 'mover'],
  ])
  target.flags = 0x1000000
  assert.equal(api.originalActorObjectRestricts(f.mover, target, f.host), 0)
  f.mover.type = 15
  target.flags = 0x2000000
  f.events.length = 0
  assert.equal(api.originalActorObjectRestricts(f.mover, target, f.host), 1)
  assert.deepEqual(f.events, [['type', 'mover'], ['flags', 'trap'], 'mode'])
  f.mover.type = 16
  f.mover.leader = actor('actual-pc-leader', 15)
  target.flags = 0
  assert.equal(api.originalActorObjectRestricts(f.mover, target, f.host), 0)
  f.state.mode = 1
  f.state.restriction = -7
  f.events.length = 0
  assert.equal(api.originalActorObjectRestricts(f.mover, target, f.host), -7)
  assert.deepEqual(f.events, [
    ['type', 'mover'],
    ['flags', 'trap'],
    ['leader', 'mover'],
    'mode',
    ['pc-restriction', 'mover', 'trap'],
  ])
  delete f.host.pcLedRestriction
  assert.throws(() => api.originalActorObjectRestricts(f.mover, target, f.host), /reached native pcLedRestriction/)
})
test('41F570 projects all byte inputs and ignores unrelated upper path bits', () => {
  const expected = [0, 0, 1, 1, 2, 2, 3, 3, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 4, 4, 5, 5, 6, 6, 7, 7]
  for (let value = 0; value < 256; value++) {
    assert.equal(api.originalActorCollisionFlags(value), expected[value % 32])
    assert.equal(api.originalActorCollisionFlags((value | 0xa0000000) >>> 0), expected[value % 32])
  }
})
test('unsupported modes and malformed scalar or query capability results fail explicitly without default clear admission', () => {
  for (const flags of [8, 0xc, 0x10, 0x20, -1, NaN]) {
    const f = fixture()
    assert.throws(() => f.run(1, flags), /ordinary collision flags|unsigned DWORD/)
    assert.deepEqual(f.events, [])
  }
  const f = fixture()
  assert.throws(
    () => api.originalActorCollisionTraversal({ mover: null, location: at(), rotation: 1, flags: 0 }, f.host),
    /nonnull/,
  )
  assert.throws(() => f.run(8), /direction0..7/)
  const wall = actor('wall', 0)
  f.put(at(), 3, wall)
  delete f.host.spellFlags
  assert.throws(() => f.run(), /reached native spellFlags/)
  assert.equal(
    f.queries.every(q => q.closed),
    true,
  )
  const p = fixture()
  p.put(at(), 3, actor('portal', 1))
  p.host.portalBlocks = () => 0
  assert.throws(() => p.run(), /synchronous boolean/)
  const list = fixture()
  list.host.handles = () => new Proxy([], {})
  assert.throws(() => list.run(), /ordinary ordered/)
})
test('genuine ScriptEngine draft owns Portal prefixes, late rollback and caught-port poisoning across the pure kernel', () => {
  const f = fixture(),
    portal = actor('portal', 1),
    state = { permissionEffects: 0 },
    engine = new api.Engine({
      seed: 17,
      resolver: {
        contentIdentity: 'owned-collision',
        resolve() {
          return undefined
        },
      },
      host: {
        getObject(id: string) {
          return { id, type: 'Npc' }
        },
        isOff() {
          return false
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        prepareDialogues() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
    })
  f.put(at(), 3, portal)
  const stage = (draft: any) =>
    draft.guard(() => {
      const host = {
        ...f.host,
        portalBlocks() {
          const old = state.permissionEffects
          draft.enlist({
            apply() {
              state.permissionEffects = old + 1
            },
            rollback() {
              state.permissionEffects = old
            },
          })
          return false
        },
      }
      return api.originalActorCollisionTraversal({ mover: f.mover, location: at(), rotation: 1, flags: 0 }, host)
    })
  const prepared = engine.prepareDraft((draft: any) => {
    assert.deepEqual(proof(stage(draft)), [0, null, null, 0])
  })
  assert.equal(state.permissionEffects, 0)
  prepared.commit()
  prepared.flushEffects()
  assert.equal(state.permissionEffects, 1)
  const failed = engine.prepareDraft((draft: any) => {
    stage(draft)
    draft.enlist({
      apply() {
        throw Error('late common collision fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => failed.commit(), /late common collision fault/)
  assert.equal(state.permissionEffects, 1)
  const snapshot = engine.snapshot()
  assert.throws(
    () =>
      engine.prepareDraft((draft: any) => {
        draft.random(0, 100)
        try {
          draft.guard(() => {
            api.originalActorCollisionTraversal(
              { mover: f.mover, location: at(), rotation: 1, flags: 0 },
              {
                ...f.host,
                portalBlocks() {
                  throw Error('same-draft Unlock failure')
                },
              },
            )
          })
        } catch {}
      }),
    /same-draft Unlock failure/,
  )
  assert.deepEqual(engine.snapshot(), snapshot)
  assert.equal(state.permissionEffects, 1)
  assert.equal(
    f.queries.every(q => q.closed),
    true,
  )
})
export type {}

test('native440700 forces critter bypass and Portal blocking without death or permission suppliers', () => {
  for (const type of [15, 16]) {
    const f = fixture(),
      npc = actor('critter', type),
      door = actor('door', 1, { rotation: 5 })
    f.put(at(19, 20), 0x3801f, npc, door)
    f.host.isDead = () => {
      throw Error('unreached death')
    }
    f.host.portalBlocks = () => {
      throw Error('unreached permission')
    }
    const r = api.originalActorCollisionPortalBlocker({ mover: f.mover, location: at(), rotation: 1, flags: 0 }, f.host)
    assert.equal(r.matched, 1)
    assert.equal(r.blocker === door, true)
    assert.equal(r.blockerClass, 1)
    assert.equal(
      f.queries.every(q => q.closed),
      true,
    )
  }
})
test('native440700 preserves non-Portal scratch while returning zero and does not classify status-only map failure', () => {
  const f = fixture(),
    wall = actor('wall', 0)
  f.put(at(), 3, wall)
  const r = api.originalActorCollisionPortalBlocker({ mover: f.mover, location: at(), rotation: 1, flags: 0 }, f.host)
  assert.equal(r.matched, 0)
  assert.equal(r.blocker === wall, true)
  assert.equal(r.blockerClass, 0)
  const edge = fixture(),
    e = api.originalActorCollisionPortalBlocker(
      { mover: edge.mover, location: at(0, 0), rotation: 0, flags: 0 },
      edge.host,
    )
  assert.equal(e.status, 1)
  assert.equal(e.blocker, null)
  assert.equal(e.matched, 0)
})
test('native440700 damaged or open Portals remain nonblocking and preserve lazy next-object order', () => {
  for (const extra of [{ damage: 0x200 }, { open: true }]) {
    const f = fixture(),
      portal = actor('portal', 1, extra)
    f.put(at(), 3, portal)
    const r = api.originalActorCollisionPortalBlocker({ mover: f.mover, location: at(), rotation: 1, flags: 0 }, f.host)
    assert.equal(r.matched, 0)
    assert.equal(r.blocker, null)
    assert.deepEqual(calls(f, 'permission'), [])
    assert.deepEqual(calls(f, 'dead'), [])
  }
})
