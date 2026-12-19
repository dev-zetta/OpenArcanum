// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric ports only; no Source query, life, Trap or motion authority.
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
          "export * from './server/combat/OriginalAttackNextTile'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-next-tile.ts',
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
type Actor = { id: string; dead: number; restricted: number; eligible: number }
function slot400Fixture() {
  const events: unknown[][] = [],
    o = { spell: 0, doors: 1, biped: 1, terrain: 0, collision: 0 },
    at = { low: 20, high: 40 },
    next = { low: 21, high: 41 },
    host = {
      guard<T>(body: () => T) {
        return body()
      },
      actorSpellFlags() {
        events.push(['spell'])
        return o.spell
      },
      canOpenDoors() {
        events.push(['doors'])
        return o.doors
      },
      isBiped() {
        events.push(['biped'])
        return o.biped
      },
      terrainBlocked(to: { low: number; high: number }, flags: number) {
        events.push(['terrain', { ...to }, flags])
        return o.terrain
      },
      collides(from: { low: number; high: number }, direction: number, flags: number) {
        events.push(['collision', { ...from }, direction, flags])
        return o.collision
      },
    }
  return { o, events, host, run: () => api.originalAttackSlot400Interrupt(host, at, next, 3) }
}
test('native425760 computes4257E0 collision flags before terrain with its separate unchanged zero local', () => {
  for (const spell of [0, 0x20000])
    for (const doors of [0, 1])
      for (const biped of [0, 1]) {
        const f = slot400Fixture()
        Object.assign(f.o, { spell, doors, biped })
        assert.equal(f.run(), 0)
        const flags = (spell ? 3 : 0) | (doors === 0 ? 1 : 0) | (biped === 0 ? 2 : 0)
        assert.deepEqual(f.events, [
          ['spell'],
          ['doors'],
          ['biped'],
          ['terrain', { low: 21, high: 41 }, 0],
          ['collision', { low: 20, high: 40 }, 3, flags],
        ])
      }
})
test('native425760 blocked terrain skips collision after both native capability reads', () => {
  const f = slot400Fixture()
  f.o.terrain = -1
  assert.equal(f.run(), 1)
  assert.deepEqual(
    f.events.map(row => row[0]),
    ['spell', 'doors', 'biped', 'terrain'],
  )
  for (const collision of [-1, 1, 7]) {
    const f = slot400Fixture()
    f.o.collision = collision
    assert.equal(f.run(), 1)
  }
})
test('native425760 rejects asynchronous malformed and missing service outputs without reaching collision', () => {
  const f = slot400Fixture()
  ;(f.host as any).canOpenDoors = () => Promise.reject(Error('late doors'))
  assert.throws(f.run, /synchronous/)
  assert.deepEqual(f.events, [['spell']])
  const missing = slot400Fixture()
  delete (missing.host as any).isBiped
  assert.throws(missing.run, /own DATA/)
  const invalid = slot400Fixture()
  ;(invalid.host as any).terrainBlocked = () => NaN
  assert.throws(invalid.run, /signed32/)
  assert.equal(
    invalid.events.some(row => row[0] === 'collision'),
    false,
  )
})
const actor = (id: string, extra: Partial<Actor> = {}): Actor => ({ id, dead: 1, restricted: 1, eligible: 0, ...extra })
function fixture() {
  const events: any[] = [],
    o = {
      present: true,
      aid: 0x2a1019a0,
      flags: 0,
      index: 0,
      count: 8,
      slot: 0,
      tileInterrupt: 0,
      block: null as Actor | null,
    },
    lists = new Map<number, Actor[]>(),
    queries: { mask: number; closed: boolean; rows: Actor[] }[] = []
  const h: any = {
    guard(body: () => unknown) {
      return body()
    },
    actorPresent() {
      events.push(['present'])
      return o.present
    },
    assertionFailed(line: number) {
      events.push(['assert', line])
    },
    location() {
      events.push(['location'])
      return { low: 20, high: 40 }
    },
    currentAid() {
      events.push(['aid'])
      return o.aid
    },
    pathFlags() {
      events.push(['pathFlags'])
      return o.flags
    },
    pathIndex() {
      events.push(['index'])
      return o.index
    },
    pathCount() {
      events.push(['count'])
      return o.count
    },
    pathByte(i: number) {
      events.push(['byte', i])
      return 3
    },
    artRotation(aid: number) {
      events.push(['rotation', aid])
      return 5
    },
    adjacent(at: any, dir: number) {
      events.push(['adjacent', at.low, at.high, dir])
      return { low: 21, high: 41 }
    },
    queryLocation(at: any, mask: number) {
      events.push(['query', mask, at.low, at.high])
      const q = { mask, closed: false, rows: lists.get(mask) ?? [] }
      queries.push(q)
      return q
    },
    handles(q: any) {
      events.push(['handles', q.mask])
      return q.rows
    },
    cleanupQuery(q: any) {
      assert.equal(q.closed, false)
      q.closed = true
      events.push(['close', q.mask])
    },
    isDead(a: Actor) {
      events.push(['dead', a.id])
      return a.dead
    },
    setBlocker(a: Actor) {
      events.push(['block', a.id])
      o.block = a
    },
    slotFlags() {
      events.push(['slot'])
      return o.slot
    },
    slot400Interrupt(at: any, next: any, dir: number) {
      events.push(['slot400', at, next, dir])
      return o.tileInterrupt
    },
    objectRestricts(a: Actor) {
      events.push(['restrict', a.id])
      return a.restricted
    },
    trapEligible(a: Actor) {
      events.push(['trap', a.id])
      return a.eligible
    },
  }
  return { o, h, events, lists, queries, run: () => api.originalAttackNextTileInterrupt(h) }
}
test('native4270B0 asserts missing self before LOCATION AID or queries', () => {
  const f = fixture()
  f.o.present = false
  assert.equal(f.run(), 0)
  assert.deepEqual(f.events, [['present'], ['assert', 0x13b6]])
})
test('native427110 reads LOCATION then AID even when path byte supplies direction', () => {
  const f = fixture()
  assert.equal(f.run(), 0)
  assert.deepEqual(f.events.slice(0, 3), [['present'], ['location'], ['aid']])
  assert.deepEqual(
    f.events.find(e => e[0] === 'adjacent'),
    ['adjacent', 20, 40, 3],
  )
  assert.equal(
    f.events.some(e => e[0] === 'rotation'),
    false,
  )
  assert.deepEqual(
    f.queries.map(q => q.mask),
    [0x20000],
  )
  assert.ok(f.queries.every(q => q.closed))
})
test('native427110 art direction and flag2 bypass preserve lazy neighbor and query behavior', () => {
  const f = fixture()
  f.o.flags = 3
  assert.equal(f.run(), 0)
  assert.equal(
    f.events.some(e => e[0] === 'byte'),
    false,
  )
  assert.equal(
    f.events.some(e => e[0] === 'rotation'),
    true,
  )
  assert.equal(
    f.events.some(e => e[0] === 'adjacent'),
    false,
  )
  assert.equal(f.queries.length, 0)
  const noNeighbor = fixture()
  noNeighbor.h.adjacent = () => null
  assert.equal(noNeighbor.run(), 0)
  assert.equal(noNeighbor.queries.length, 0)
})
test('native427110 strict near-end inequality queries living blockers in original order and cleans up', () => {
  const f = fixture()
  f.o.index = 7
  const dead = actor('dead'),
    alive = actor('alive', { dead: 0 }),
    later = actor('later', { dead: 0 })
  f.lists.set(0x18000, [dead, alive, later])
  assert.equal(f.run(), 1)
  assert.equal(f.o.block === alive, true)
  assert.deepEqual(
    f.events.filter(e => ['dead', 'block', 'close'].includes(e[0])),
    [
      ['dead', 'dead'],
      ['dead', 'alive'],
      ['block', 'alive'],
      ['close', 0x18000],
    ],
  )
  assert.equal(f.queries.length, 1)
  const boundary = fixture()
  boundary.o.index = 6
  assert.equal(boundary.run(), 0)
  assert.deepEqual(
    boundary.queries.map(q => q.mask),
    [0x20000],
  )
})
test('native427110 dead near-end rows continue through slot400 before the Trap query', () => {
  const f = fixture()
  f.o.index = 7
  f.o.slot = 0x400
  f.lists.set(0x18000, [actor('corpse')])
  assert.equal(f.run(), 0)
  assert.deepEqual(
    f.queries.map(q => q.mask),
    [0x18000, 0x20000],
  )
  assert.ok(f.queries.every(q => q.closed))
  assert.equal(f.events.findIndex(e => e[0] === 'slot400') > f.events.findIndex(e => e[0] === 'close'), true)
  const blocked = fixture()
  blocked.o.slot = 0x400
  blocked.o.tileInterrupt = -1
  assert.equal(blocked.run(), 1)
  assert.equal(blocked.queries.length, 0)
})
test('native427110 Trap restriction is lazy and successful trigger never overwrites blocker', () => {
  const f = fixture(),
    old = actor('old')
  f.o.block = old
  f.lists.set(0x20000, [
    actor('restricted'),
    actor('no', { restricted: 0 }),
    actor('yes', { restricted: 0, eligible: 7 }),
    actor('later', { restricted: 0, eligible: 1 }),
  ])
  assert.equal(f.run(), 1)
  assert.equal(f.o.block === old, true)
  assert.deepEqual(
    f.events.filter(e => e[0] === 'trap'),
    [
      ['trap', 'no'],
      ['trap', 'yes'],
    ],
  )
  assert.equal(f.queries[0]!.closed, true)
})
test('native427110 end cursor skips Trap scan after the mandatory near-end query', () => {
  const f = fixture()
  f.o.index = 8
  assert.equal(f.run(), 0)
  assert.deepEqual(
    f.queries.map(q => q.mask),
    [0x18000],
  )
  assert.ok(f.queries.every(q => q.closed))
})
test('native427110 rechecks cursor and slot after reached life providers', () => {
  const f = fixture()
  f.o.index = 7
  f.lists.set(0x18000, [actor('corpse')])
  f.h.isDead = () => {
    f.o.index = 8
    f.o.slot = 0x400
    return 1
  }
  assert.equal(f.run(), 0)
  assert.equal(
    f.events.some(e => e[0] === 'slot400'),
    true,
  )
  assert.deepEqual(
    f.queries.map(q => q.mask),
    [0x18000],
  )
})
test('native427110 acquired query cleanup survives provider and independent cleanup faults', () => {
  const f = fixture()
  f.lists.set(0x20000, [actor('fault')])
  f.h.objectRestricts = () => {
    throw Error('restriction owner absent')
  }
  assert.throws(f.run, /restriction owner absent/)
  assert.equal(f.queries[0]!.closed, true)
  const both = fixture()
  both.lists.set(0x20000, [actor('fault')])
  both.h.objectRestricts = () => {
    throw Error('first fault')
  }
  both.h.cleanupQuery = () => {
    throw Error('cleanup fault')
  }
  assert.throws(
    both.run,
    (e: any) =>
      e instanceof AggregateError &&
      e.errors.length === 2 &&
      e.errors[0].message === 'first fault' &&
      e.errors[1].message === 'cleanup fault',
  )
})
test('native427110 real Engine rolls back earlier RNG and prepared effects on late Trap failure', () => {
  const engine = new api.Engine({
      seed: 17,
      resolver: {
        contentIdentity: 'owned-next-tile',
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
    }),
    state = { triggers: 0 },
    before = JSON.stringify(engine.snapshot())
  assert.throws(
    () =>
      engine.prepareDraft((draft: any) => {
        draft.random(1, 100)
        const f = fixture()
        f.lists.set(0x20000, [actor('one', { restricted: 0 }), actor('two', { restricted: 0 })])
        f.h.guard = (body: () => unknown) => draft.guard(body)
        f.h.trapEligible = (a: Actor) => {
          if (a.id === 'two') throw Error('late Trap owner')
          const old = state.triggers
          draft.enlist({
            apply() {
              state.triggers = old + 1
            },
            rollback() {
              state.triggers = old
            },
          })
          return 0
        }
        try {
          f.run()
        } catch {}
        assert.ok(f.queries.every(q => q.closed))
      }),
    /late Trap owner/,
  )
  assert.equal(JSON.stringify(engine.snapshot()), before)
  assert.equal(state.triggers, 0)
})
test('native427110 rejects accessor holes and async rows with acquired cleanup', async () => {
  const f = fixture()
  let calls = 0
  Object.defineProperty(f.h, 'currentAid', {
    get() {
      calls++
      return () => 0
    },
  })
  assert.throws(f.run, /own DATA/)
  assert.equal(calls, 0)
  const holes = fixture()
  holes.h.handles = () => new Array(1)
  assert.throws(holes.run, /dense/)
  assert.equal(holes.queries[0]!.closed, true)
  for (const name of ['handles', 'objectRestricts', 'trapEligible']) {
    const f = fixture()
    f.lists.set(0x20000, [actor('one', { restricted: 0 })])
    f.h[name] = () => Promise.reject(Error(name + ' rejection'))
    assert.throws(f.run, /synchronous/)
    assert.equal(f.queries[0]!.closed, true)
  }
  const guard = fixture()
  guard.h.guard = () => Promise.reject(Error('guard'))
  assert.throws(guard.run, /synchronous/)
  await new Promise<void>(resolve => setImmediate(resolve))
})
