// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored scalar actors/query lists. Native geometry remains an
// explicit delegate; these fixtures do not grant a source-world clear ray.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalSpellAdmission';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-spell-admission-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
type Loc = { low: number; high: number }
interface Actor {
  id: string
  type: number
  flags: number
  aid: number
  spell: number
  dead: boolean
  open: boolean
  location: Loc
  offset: [number, number]
  owner: Actor | null
}
const loc = (low = 10, high = 20): Loc => ({ low, high })
const makeActor = (id: string, change: Partial<Actor> = {}): Actor => ({
  id,
  type: 16,
  flags: 0,
  aid: 1,
  spell: 0,
  dead: false,
  open: false,
  location: loc(),
  offset: [0, 0],
  owner: null,
  ...change,
})
const address = (at: Loc) => `${at.low},${at.high}`
function fixture() {
  const rows = new Map<string, readonly Actor[]>(),
    art = new Map<number, { rotation: number; piece: number; damage: number }>([
      [1, { rotation: 1, piece: 0, damage: 0 }],
    ]),
    trace: string[] = [],
    points: { x: bigint; y: bigint }[] = [],
    pins = new Set<object>()
  let pathBytes: Uint8Array = Uint8Array.from([1, 0]),
    locations: Loc[] = [loc(11, 20)],
    screen = { x: 1000n, y: 2000n },
    next: (at: Loc, rotation: number) => Loc | null = at => loc(at.low + 1, at.high),
    rayDirection = 1
  const host: any = {
    sameActor(a: Actor, b: Actor) {
      trace.push(`same:${a.id}:${b.id}`)
      return a.id === b.id
    },
    objectType(a: Actor) {
      trace.push(`type:${a.id}`)
      return a.type
    },
    objectFlags(a: Actor) {
      trace.push(`flags:${a.id}`)
      return a.flags
    },
    objectLocation(a: Actor) {
      trace.push(`location:${a.id}`)
      return a.location
    },
    objectOffsetX(a: Actor) {
      trace.push(`offset-x:${a.id}`)
      return a.offset[0]
    },
    objectOffsetY(a: Actor) {
      trace.push(`offset-y:${a.id}`)
      return a.offset[1]
    },
    currentArt(a: Actor) {
      trace.push(`art:${a.id}`)
      return a.aid
    },
    spellFlags(a: Actor) {
      trace.push(`spell:${a.id}`)
      return a.spell
    },
    isDead(a: Actor) {
      trace.push(`dead:${a.id}`)
      return a.dead
    },
    portalOpen(a: Actor) {
      trace.push(`open:${a.id}`)
      return a.open
    },
    inventoryOwner(a: Actor, mode: number) {
      trace.push(`owner:${a.id}:${mode}`)
      return a.owner
    },
    artRotation(aid: number) {
      trace.push(`rotation:${aid}`)
      return art.get(aid)!.rotation
    },
    wallPiece(aid: number) {
      trace.push(`piece:${aid}`)
      return art.get(aid)!.piece
    },
    portalDamage(aid: number) {
      trace.push(`damage:${aid}`)
      return art.get(aid)!.damage
    },
    pathMakeStraight(from: Loc, to: Loc) {
      trace.push(`path:${address(from)}:${address(to)}`)
      return pathBytes
    },
    locationXY(at: Loc) {
      trace.push(`xy:${address(at)}`)
      return screen
    },
    locationAt(point: { x: bigint; y: bigint }) {
      points.push(point)
      trace.push('at')
      const value = locations.shift()
      assert.ok(value, 'fixture must explicitly supply every native unprojection')
      return value
    },
    rotationBetween(from: Loc, to: Loc) {
      trace.push(`between:${address(from)}:${address(to)}`)
      return rayDirection
    },
    locationInDirection(at: Loc, direction: number) {
      trace.push(`step:${address(at)}:${direction}`)
      return next(at, direction)
    },
    queryLocation(at: Loc, mask: number) {
      const q = { at, mask }
      pins.add(q)
      trace.push(`query:${address(at)}:${mask}`)
      return q
    },
    handles(q: { at: Loc; mask: number }) {
      assert.equal(pins.has(q), true)
      return rows.get(`${address(q.at)}:${q.mask}`) ?? []
    },
    cleanupQuery(q: { at: Loc; mask: number }) {
      assert.equal(pins.delete(q), true)
      trace.push(`clean:${address(q.at)}:${q.mask}`)
    },
  }
  return {
    host,
    rows,
    art,
    trace,
    points,
    pins,
    list(at: Loc, mask: number, values: readonly Actor[]) {
      rows.set(`${address(at)}:${mask}`, values)
    },
    path(bytes: Uint8Array, targets: Loc[]) {
      pathBytes = bytes
      locations = [...targets]
    },
    screen(value: { x: bigint; y: bigint }) {
      screen = value
    },
    direction(value: number) {
      rayDirection = value
    },
    next(fn: typeof next) {
      next = fn
    },
  }
}
const traverse = (f: ReturnType<typeof fixture>, at = loc(), rotation = 1, flags = 0xc, originalRotation?: number) =>
  api.originalSpellProjectileTraversal(
    { location: at, rotation, flags, ...(originalRotation === undefined ? {} : { originalRotation }) },
    f.host,
  )

test('454700 range uses unsigned-word Chebyshev distance, target LOCATION and the exact zero/inventory bypasses', () => {
  const f = fixture(),
    target = makeActor('target', { location: loc(12, 18) })
  assert.equal(
    api.originalSpellRangeAllows({ from: loc(), target, targetLocation: loc(90, 90), range: 2 }, f.host),
    true,
  )
  assert.deepEqual(f.trace, ['flags:target', 'location:target'])
  f.trace.length = 0
  assert.equal(api.originalSpellRangeAllows({ from: loc(), target, targetLocation: loc(), range: 1 }, f.host), false)
  target.flags = 0x1000
  f.trace.length = 0
  assert.equal(
    api.originalSpellRangeAllows({ from: loc(), target, targetLocation: loc(0, 0), range: -1 }, f.host),
    true,
  )
  assert.deepEqual(f.trace, ['flags:target'])
  f.trace.length = 0
  assert.equal(api.originalSpellRangeAllows({ from: loc(0, 0), target, targetLocation: loc(), range: 0 }, f.host), true)
  assert.deepEqual(f.trace, [])
  assert.equal(
    api.originalSpellRangeAllows(
      { from: loc(0xffffffff, 1), target: null, targetLocation: loc(0, 1), range: 0x7fffffff },
      f.host,
    ),
    false,
  )
  assert.equal(
    api.originalSpellRangeAllows({ from: loc(), target: null, targetLocation: loc(0, 0), range: 2 }, f.host),
    false,
  )
})
test('456BC0 preserves same-handle and held-item shortcuts without asking for a fabricated ray', () => {
  const f = fixture(),
    parent = makeActor('parent'),
    sameHandle = makeActor('parent'),
    held = makeActor('held', { type: 9, owner: parent })
  assert.equal(api.originalSpellRayAllows({ parent, target: sameHandle, targetLocation: loc(0, 0) }, f.host), true)
  assert.deepEqual(f.trace, ['same:parent:parent'])
  f.trace.length = 0
  assert.equal(api.originalSpellRayAllows({ parent, target: held, targetLocation: loc(0, 0) }, f.host), true)
  assert.deepEqual(f.trace, ['same:parent:held', 'type:held', 'owner:held:0'])
})
test('4ADE00 queries the source then destination and sets skip-objects only for the final sampled tile', () => {
  const f = fixture(),
    parent = makeActor('parent'),
    target = makeActor('target', { location: loc(12, 20) }),
    intermediate = makeActor('intermediate', { flags: 0x30 }),
    final = makeActor('final')
  f.path(Uint8Array.from([1, 0, 1, 0]), [loc(11, 20), loc(12, 20)])
  f.list(loc(11, 20), 0x3801f, [intermediate])
  f.list(loc(12, 20), 0x3801f, [final])
  assert.equal(api.originalSpellRayAllows({ parent, target, targetLocation: target.location }, f.host), true)
  assert.deepEqual(
    f.trace.filter(row => row.startsWith('query:')),
    ['query:10,20:3', 'query:11,20:229407', 'query:11,20:3', 'query:12,20:229407'],
  )
  assert.equal(f.trace.includes('flags:final'), false)
  assert.equal(f.pins.size, 0)
})
test('a facing ordinary wall blocks at the source in native list order and always releases its query', () => {
  const f = fixture(),
    wall = makeActor('wall', { type: 0 }),
    later = makeActor('later', { type: 1 })
  f.list(loc(), 3, [wall, later])
  const value = traverse(f)
  assert.equal(value.blocker === wall, true)
  assert.equal(value.blockerType, 0)
  assert.equal(value.cost, 0)
  assert.equal(f.trace.includes('type:later'), false)
  assert.equal(
    f.trace.some(row => row.startsWith('step:')),
    false,
  )
  assert.equal(f.pins.size, 0)
})
test('passwall still reaches projectile cover and preserves exact see-through/cost precedence', () => {
  for (const [flags, expectedCost, blocked] of [
    [0, 0, true],
    [0x20, 50, false],
    [0x30, 0, false],
    [0x4030, 20, false],
    [0x4020, 50, false],
  ] as const) {
    const f = fixture(),
      wall = makeActor('wall', { type: 0, spell: 0x100000, flags })
    f.list(loc(), 3, [wall])
    const value = traverse(f)
    assert.equal(value.cost, expectedCost)
    assert.equal(value.blocker === wall, blocked)
    assert.equal(f.pins.size, 0)
  }
})
test('actual window pieces use original diagonal direction, rather than treating every wall as solid', () => {
  const f = fixture(),
    wall = makeActor('window', { type: 0 })
  f.art.set(1, { rotation: 1, piece: 10, damage: 0 })
  f.list(loc(), 3, [wall])
  assert.equal(traverse(f).blocker, null)
  assert.equal(traverse(f, loc(), 1, 0xc, 0).blocker === wall, true)
  f.art.set(1, { rotation: 1, piece: 22, damage: 0 })
  assert.equal(traverse(f, loc(), 1, 0xc, 0).blocker, null)
})
test('portal damage and actual open state precede projectile flags, with no guessed locked-boolean gate', () => {
  const f = fixture(),
    portal = makeActor('portal', { type: 1 })
  f.list(loc(), 3, [portal])
  assert.equal(traverse(f).blocker === portal, true)
  portal.open = true
  assert.equal(traverse(f).blocker, null)
  portal.open = false
  f.art.set(1, { rotation: 1, piece: 0, damage: 0x200 })
  f.trace.length = 0
  assert.equal(traverse(f).blocker, null)
  assert.equal(f.trace.includes('open:portal'), false)
})
test('4B2870 traversal flagsD stop at a closed source portal before projectile cover flags', () => {
  const f = fixture(),
    portal = makeActor('portal', { type: 1, flags: 0x30 })
  f.list(loc(), 3, [portal])
  assert.equal(traverse(f).blocker, null)
  assert.equal(f.trace.includes('flags:portal'), true)
  f.trace.length = 0
  const blocked = traverse(f, loc(), 1, 0xd)
  assert.equal(blocked.blocker === portal, true)
  assert.equal(blocked.blockerType, 1)
  assert.equal(blocked.cost, 0)
  assert.deepEqual(f.trace, [
    'query:10,20:3',
    'type:portal',
    'art:portal',
    'rotation:1',
    'damage:1',
    'open:portal',
    'clean:10,20:3',
  ])
  assert.equal(f.pins.size, 0)
})
test('4B2870 traversal flagsD preserve destination door facing damage and open-state laziness', () => {
  const f = fixture(),
    portal = makeActor('portal', { type: 1, flags: 0x30 })
  f.art.set(1, { rotation: 5, piece: 0, damage: 0 })
  f.list(loc(11, 20), 0x3801f, [portal])
  assert.equal(traverse(f, loc(), 1, 0xd).blocker === portal, true)
  assert.equal(f.trace.includes('flags:portal'), false)
  portal.open = true
  assert.equal(traverse(f, loc(), 1, 0xd).blocker, null)
  portal.open = false
  f.art.set(1, { rotation: 5, piece: 0, damage: 0x200 })
  f.trace.length = 0
  assert.equal(traverse(f, loc(), 1, 0xd).blocker, null)
  assert.equal(f.trace.includes('open:portal'), false)
  f.art.set(1, { rotation: 1, piece: 0, damage: 0 })
  f.trace.length = 0
  assert.equal(traverse(f, loc(), 1, 0xd).blocker, null)
  assert.equal(f.trace.includes('damage:1'), false)
  assert.equal(f.pins.size, 0)
})
test('4B2870 traversal flagsD keep window and living-cover semantics and clean up a reached portal fault', () => {
  const f = fixture(),
    window = makeActor('window', { type: 0 })
  f.art.set(1, { rotation: 1, piece: 10, damage: 0 })
  f.list(loc(), 3, [window])
  assert.equal(traverse(f, loc(), 1, 0xd).blocker, null)
  assert.equal(traverse(f, loc(), 1, 0xd, 0).blocker === window, true)
  const g = fixture(),
    npc = makeActor('cover')
  g.list(loc(11, 20), 0x3801f, [npc])
  assert.equal(traverse(g, loc(), 1, 0xd).blocker === npc, true)
  npc.dead = true
  assert.equal(traverse(g, loc(), 1, 0xd).blocker, null)
  const h = fixture(),
    portal = makeActor('portal', { type: 1 })
  h.list(loc(), 3, [portal])
  h.host.portalOpen = () => {
    throw Error('owned reached portal fault')
  }
  assert.throws(() => traverse(h, loc(), 1, 0xd), /owned reached portal fault/)
  assert.equal(h.pins.size, 0)
})
test('NoBlock alone does not evade the native projectile pass on destination scenery', () => {
  const f = fixture(),
    scenery = makeActor('scenery', { type: 3, flags: 0x400 })
  f.list(loc(11, 20), 0x3801f, [scenery])
  assert.equal(traverse(f).blocker === scenery, true)
  scenery.flags = 0x420
  assert.equal(traverse(f).cost, 50)
  assert.equal(traverse(f, loc(), 1, 0x1c).blocker, null)
})
test('ignore-critter4 still reaches living-critter projectile cover, while actual dead critters bypass it', () => {
  const f = fixture(),
    npc = makeActor('npc')
  f.list(loc(11, 20), 0x3801f, [npc])
  assert.equal(traverse(f).blocker === npc, true)
  assert.equal(f.trace.includes('dead:npc'), true)
  npc.dead = true
  f.trace.length = 0
  assert.equal(traverse(f).blocker, null)
  assert.equal(f.trace.includes('flags:npc'), false)
})
test('diagonal recursion follows all four native edges and failed neighbor conversion returns1 rather than accumulated cost', () => {
  const f = fixture()
  f.next((at, direction) => (direction === 7 ? loc(at.low, at.high + 1) : loc(at.low + 1, at.high)))
  traverse(f, loc(), 0)
  assert.deepEqual(
    f.trace.filter(row => row.startsWith('query:')),
    [
      'query:10,20:3',
      'query:10,21:229407',
      'query:10,21:3',
      'query:11,21:229407',
      'query:10,20:3',
      'query:11,20:229407',
      'query:11,20:3',
      'query:11,21:229407',
    ],
  )
  const g = fixture(),
    wall = makeActor('passwall', { type: 0, spell: 0x100000, flags: 0x20 })
  g.list(loc(), 3, [wall])
  g.next(() => null)
  assert.equal(traverse(g).cost, 1)
})
test('ray offsets wrap signed32 and screen arithmetic stays signed64 before native unprojection', () => {
  const f = fixture(),
    parent = makeActor('parent', { offset: [0x7fffffff, -0x80000000] })
  f.screen({ x: 0x7fffffffffffffffn, y: -0x8000000000000000n })
  f.path(Uint8Array.from([1, 255]), [loc(11, 20)])
  api.traceOriginalSpellProjectileRay(parent, loc(11, 20), f.host)
  assert.deepEqual(f.points, [{ x: 0x7fffffff80000027n, y: -0x7fffffff7fffffedn }])
  assert.deepEqual(f.trace.slice(0, 5), [
    'location:parent',
    'path:10,20:11,20',
    'offset-x:parent',
    'offset-y:parent',
    'xy:10,20',
  ])
})
test('empty and same-location paths preserve native early results without unused geometry reads', () => {
  const f = fixture(),
    parent = makeActor('parent')
  assert.equal(api.traceOriginalSpellProjectileRay(parent, loc(), f.host).cost, 0)
  assert.deepEqual(f.trace, ['location:parent'])
  f.trace.length = 0
  f.path(new Uint8Array(), [])
  assert.equal(api.traceOriginalSpellProjectileRay(parent, loc(11, 20), f.host).cost, 100)
  assert.deepEqual(f.trace, ['location:parent', 'path:10,20:11,20'])
})
test('456BC0 rejects accumulated100 cost and accepts a same-native-handle blocker even with separate wrappers', () => {
  const f = fixture(),
    parent = makeActor('parent'),
    target = makeActor('target', { type: 0, location: loc(11, 20) }),
    blocker = makeActor('target', { type: 0 })
  f.list(loc(), 3, [blocker])
  assert.equal(api.originalSpellRayAllows({ parent, target, targetLocation: target.location }, f.host), true)
  const g = fixture(),
    cover = makeActor('cover', { type: 3, flags: 0x20 })
  g.path(Uint8Array.from([1, 0, 1, 0]), [loc(11, 20), loc(12, 20)])
  g.list(loc(11, 20), 0x3801f, [cover, makeActor('cover2', { type: 3, flags: 0x20 })])
  assert.equal(
    api.originalSpellRayAllows({ parent, target: makeActor('other'), targetLocation: loc(12, 20) }, g.host),
    false,
  )
})
test('query cleanup runs once on read failure and preserves primary then cleanup fault order', () => {
  const f = fixture(),
    primary = Error('current source fields unavailable'),
    cleanup = Error('native query cleanup unavailable'),
    ordinaryCleanup = f.host.cleanupQuery
  f.list(loc(), 3, [makeActor('wall', { type: 0 })])
  f.host.objectType = () => {
    throw primary
  }
  f.host.cleanupQuery = (q: any) => {
    ordinaryCleanup(q)
    throw cleanup
  }
  assert.throws(
    () => traverse(f),
    (error: any) => error instanceof AggregateError && error.errors[0] === primary && error.errors[1] === cleanup,
  )
  assert.equal(f.pins.size, 0)
  assert.equal(f.trace.filter(row => row.startsWith('clean:')).length, 1)
})
test('query node accessors and custom iterators never run, and oversized path views fail before allocation', () => {
  const f = fixture()
  let reads = 0
  const nodes: unknown[] = []
  Object.defineProperty(nodes, '0', {
    get() {
      reads++
      throw Error('untrusted')
    },
    enumerable: true,
  })
  f.host.handles = () => nodes
  assert.throws(() => traverse(f), /accessor/)
  assert.equal(reads, 0)
  assert.equal(f.pins.size, 0)
  const g = fixture(),
    iterator: unknown[] = []
  Object.defineProperty(iterator, Symbol.iterator, {
    value() {
      reads++
      throw Error('untrusted')
    },
  })
  g.host.handles = () => iterator
  assert.throws(() => traverse(g), /budget/)
  assert.equal(reads, 0)
  assert.equal(g.pins.size, 0)
  const h = fixture()
  h.path(new Uint8Array(202), [])
  assert.throws(() => api.traceOriginalSpellProjectileRay(makeActor('parent'), loc(11, 20), h.host), /path count/)
})
test('unselected traversal modes, proxy inputs and indeterminate NULL-target ray state are explicit unsupported branches', () => {
  const f = fixture()
  let traps = 0
  assert.throws(() => traverse(f, loc(), 1, 0x20), /flags/)
  const input = new Proxy(
    { location: loc(), rotation: 1, flags: 0xc },
    {
      getOwnPropertyDescriptor() {
        traps++
        throw Error('untrusted')
      },
    },
  )
  assert.throws(() => api.originalSpellProjectileTraversal(input, f.host), /own traversal/)
  assert.equal(traps, 0)
  assert.throws(
    () => api.originalSpellRayAllows({ parent: makeActor('parent'), target: null, targetLocation: loc(0, 0) }, f.host),
    /indeterminate/,
  )
})
