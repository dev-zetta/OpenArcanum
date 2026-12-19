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
const sound = (f: ReturnType<typeof fixture>, at = loc(11, 20)) =>
  api.traceOriginalSpellSoundRay(makeActor('observer'), at, f.host)

test('native hearing charges each facing wall and closed undamaged Portal without projectile cover', () => {
  const f = fixture(),
    wall = makeActor('wall', { type: 0 }),
    portal = makeActor('portal', { type: 1 }),
    reverse = makeActor('reverse', { type: 0, aid: 2 })
  f.art.set(2, { rotation: 5, piece: 0, damage: 0 })
  f.host.terrainSoundDamping = () => 0
  f.list(loc(), 3, [wall, portal])
  f.list(loc(11, 20), 0x3801f, [reverse, makeActor('creature')])
  assert.equal(sound(f), 5)
  assert.equal(f.pins.size, 0)
  assert.equal(
    f.trace.some(
      x => x.startsWith('flags:') || x.startsWith('dead:') || x.startsWith('spell:') || x.startsWith('piece:'),
    ),
    false,
  )
  portal.open = true
  f.trace.length = 0
  f.path(Uint8Array.from([1, 0]), [loc(11, 20)])
  assert.equal(sound(f), 4)
  portal.open = false
  f.art.set(1, { rotation: 1, piece: 0, damage: 0x200 })
  f.trace.length = 0
  f.path(Uint8Array.from([1, 0]), [loc(11, 20)])
  assert.equal(sound(f), 4)
  assert.equal(f.trace.includes('open:portal'), false)
})
test('native hearing reads damping between source and destination buckets and ignores nonwall target objects', () => {
  const f = fixture(),
    npc = makeActor('npc')
  let damping = 0x20
  f.host.terrainSoundDamping = (at: Loc) => {
    f.trace.push('damping:' + address(at))
    return damping
  }
  f.list(loc(11, 20), 0x3801f, [npc])
  assert.equal(sound(f), 8)
  assert.deepEqual(
    f.trace.filter(x => x.startsWith('query:') || x.startsWith('damping:')),
    ['query:10,20:3', 'damping:11,20', 'query:11,20:229407'],
  )
  assert.equal(f.trace.includes('art:npc'), false)
  damping = 0
  f.path(Uint8Array.from([1, 0]), [loc(11, 20)])
  assert.equal(sound(f), 0)
  assert.equal(f.pins.size, 0)
})
test('hearing preserves exact diagonal four-edge order and failed neighbor conversion returns one', () => {
  const f = fixture()
  f.host.terrainSoundDamping = () => 0
  f.direction(0)
  f.next((at, direction) => (direction === 7 ? loc(at.low, at.high + 1) : loc(at.low + 1, at.high)))
  sound(f)
  assert.deepEqual(
    f.trace.filter(x => x.startsWith('query:')),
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
  const g = fixture()
  g.next(() => null)
  assert.equal(sound(g), 1)
  assert.equal(g.pins.size, 0)
})
test('hearing same-LOCATION and absent path return before offset or terrain work', () => {
  const f = fixture()
  assert.equal(sound(f, loc()), 0)
  assert.deepEqual(f.trace, ['location:observer'])
  f.trace.length = 0
  f.path(new Uint8Array(), [])
  assert.equal(sound(f), 100)
  assert.deepEqual(f.trace, ['location:observer', 'path:10,20:11,20'])
})
test('hearing fails closed on unavailable damping and releases source queries before terrain faults', () => {
  const f = fixture()
  assert.throws(() => sound(f), /sound-damping/)
  assert.equal(f.pins.size, 0)
  const g = fixture(),
    fault = Error('actual terrain refusal')
  g.host.terrainSoundDamping = () => {
    throw fault
  }
  assert.throws(
    () => sound(g),
    e => e === fault,
  )
  assert.equal(g.pins.size, 0)
  const h = fixture()
  h.host.terrainSoundDamping = () => 8
  assert.throws(() => sound(h), /bit20/)
  assert.equal(h.pins.size, 0)
})
test('hearing refuses an accessor node without invoking it and preserves cleanup failure ordering', () => {
  const f = fixture()
  let calls = 0
  const rows: unknown[] = []
  Object.defineProperty(rows, '0', {
    get() {
      calls++
      throw Error('getter')
    },
    enumerable: true,
  })
  f.host.handles = () => rows
  assert.throws(() => sound(f), /accessor/)
  assert.equal(calls, 0)
  assert.equal(f.pins.size, 0)
  const g = fixture(),
    fault = Error('native wall failure'),
    cleanup = Error('native cleanup failure'),
    old = g.host.cleanupQuery
  g.list(loc(), 3, [makeActor('wall', { type: 0 })])
  g.host.objectType = () => {
    throw fault
  }
  g.host.cleanupQuery = (q: any) => {
    old(q)
    throw cleanup
  }
  assert.throws(
    () => sound(g),
    (e: any) => e instanceof AggregateError && e.errors[0] === fault && e.errors[1] === cleanup,
  )
  assert.equal(g.pins.size, 0)
})
