// SPDX-License-Identifier: GPL-3.0-or-later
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
          "export * from './@openarcanum/agate/src/shared/character/OriginalCritterSpeed'",
          "export {foldOriginalResourceEffects} from './@openarcanum/agate/src/shared/character/OriginalCritterResources'",
          "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: root,
        sourcefile: 'owned-original-critter-speed-tests.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const events: unknown[][] = [],
    o = {
      type: 16,
      dx: [13, 13],
      global: 0,
      spell: 0 as number,
      critter: 0 as number,
      min: 1,
      max: 100,
      effects: [] as any[],
    }
  let index = 0
  const host: any = {
    guard(body: () => unknown) {
      events.push(['guard'])
      return body()
    },
    objectType() {
      events.push(['type'])
      return o.type
    },
    effectiveDexterity() {
      const value = o.dx[Math.min(index++, o.dx.length - 1)]!
      events.push(['DX', value])
      return value
    },
    queryControlledPcSpellFlag(mask: number) {
      events.push(['PCspell', mask])
      return o.global
    },
    actorSpellFlags() {
      events.push(['actorSpell'])
      return o.spell
    },
    actorCritterFlags() {
      events.push(['actorDA'])
      return o.critter
    },
    foldSpeedEffects(value: number) {
      events.push(['fold', value])
      return api.foldOriginalResourceEffects(value, 11, o.effects)
    },
    minimumSpeed() {
      events.push(['min'])
      return o.min
    },
    maximumSpeed() {
      events.push(['max'])
      return o.max
    },
  }
  return { events, o, host, run: () => api.originalEffectiveCritterSpeed(host) }
}
test('native Speed11 preserves NPC repeated type checks two fresh DX reads and lazy current-word order', () => {
  const f = fixture()
  assert.equal(f.run(), 13)
  assert.deepEqual(f.events, [
    ['guard'],
    ['type'],
    ['type'],
    ['type'],
    ['type'],
    ['DX', 13],
    ['type'],
    ['type'],
    ['DX', 13],
    ['PCspell', 0x04000000],
    ['actorDA'],
    ['fold', 13],
    ['min'],
    ['max'],
  ])
  assert.equal(
    f.events.some(row => row[0] === 'actorSpell'),
    false,
  )
})
test('native Speed11 gates invalid types and repeats the extraordinary DX query instead of caching it', () => {
  const invalid = fixture()
  invalid.o.type = 5
  assert.equal(invalid.run(), 0)
  assert.deepEqual(invalid.events, [['guard'], ['type'], ['type']])
  const pc = fixture()
  pc.o.type = 15
  assert.equal(pc.run(), 13)
  assert.equal(pc.events.filter(row => row[0] === 'type').length, 3)
  const fresh = fixture()
  fresh.o.dx = [19, 20]
  assert.equal(fresh.run(), 24)
  assert.deepEqual(
    fresh.events.filter(row => row[0] === 'DX'),
    [
      ['DX', 19],
      ['DX', 20],
    ],
  )
  const reverse = fixture()
  reverse.o.dx = [20, 19]
  assert.equal(reverse.run(), 20)
})
test('native Speed11 uses actual PC spell branch then actor spell then DA400 before effects', () => {
  const slow = fixture()
  slow.o.global = 1
  assert.equal(slow.run(), 3)
  const fast = fixture()
  fast.o.global = 1
  fast.o.spell = 0x84000000
  fast.o.critter = 0x80000400
  assert.equal(fast.run(), 18)
  assert.deepEqual(fast.events.slice(-6), [
    ['PCspell', 0x04000000],
    ['actorSpell'],
    ['actorDA'],
    ['fold', 18],
    ['min'],
    ['max'],
  ])
  const noGlobal = fixture()
  noGlobal.o.critter = 0x400
  Object.defineProperty(noGlobal.host, 'actorSpellFlags', {
    get() {
      throw Error('unreached spell supplier')
    },
  })
  assert.equal(noGlobal.run(), 8)
})
test('native Speed11 folds signed intermediates after current-word adjustments and clamps only at the end', () => {
  const f = fixture()
  f.o.global = 1
  f.o.critter = 0x400
  f.o.effects = [
    {
      cause: 0,
      changes: [
        { id: 11, operator: 0, value: 5 },
        { id: 11, operator: 5, value: 50 },
        { id: 11, operator: 1, value: 2 },
        { id: 11, operator: 2, value: 2 },
      ],
    },
  ]
  assert.equal(f.run(), 2)
  assert.deepEqual(
    f.events.find(row => row[0] === 'fold'),
    ['fold', -2],
  )
  const low = fixture()
  low.o.dx = [1, 1]
  low.o.global = 1
  assert.equal(low.run(), 1)
  assert.deepEqual(low.events.slice(-2), [['min'], ['max']])
  const high = fixture()
  high.o.dx = [99, 99]
  assert.equal(high.run(), 100)
})
test('native Speed11 preserves signed32 wrap and both bound calls even below minimum', () => {
  const f = fixture()
  f.o.dx = [0x7fffffff, 20]
  f.o.global = 1
  f.o.spell = 0x04000000
  f.o.critter = 0x400
  f.o.min = -0x80000000
  f.o.max = 0x7fffffff
  assert.equal(f.run(), -2147483639)
  assert.deepEqual(
    f.events.find(row => row[0] === 'fold'),
    ['fold', -2147483639],
  )
  const bounds = fixture()
  bounds.o.min = 50
  bounds.o.max = 10
  assert.equal(bounds.run(), 50)
  assert.deepEqual(
    bounds.events.slice(-2),
    [['min'], ['max']],
    'native obtains maximum before choosing the minimum branch',
  )
})
test('native Speed11 rejects reached async accessors Proxy results and leaves unreached ports untouched', () => {
  const f = fixture()
  let getters = 0
  Object.defineProperty(f.host, 'effectiveDexterity', {
    get() {
      getters++
      return () => 13
    },
  })
  assert.throws(f.run, /DATA|port/)
  assert.equal(getters, 0)
  const promise = fixture(),
    value = Promise.resolve(13)
  Object.defineProperty(value, 'constructor', {
    get() {
      getters++
      throw Error('constructor supplier')
    },
  })
  promise.host.effectiveDexterity = () => value
  assert.throws(promise.run, /synchronous|scalar/)
  assert.equal(getters, 0)
  const proxy = fixture()
  proxy.host.effectiveDexterity = () =>
    new Proxy(
      {},
      {
        get() {
          getters++
          throw Error('proxy supplier')
        },
      },
    )
  assert.throws(proxy.run, /synchronous|scalar/)
  assert.equal(getters, 0)
  const invalid = fixture()
  invalid.o.type = 1
  delete invalid.host.effectiveDexterity
  delete invalid.host.queryControlledPcSpellFlag
  assert.equal(invalid.run(), 0)
})
function markerIn(error: any, marker: Error, depth = 0): boolean {
  return (
    error === marker ||
    (depth < 12 &&
      !!error &&
      (markerIn(error.cause, marker, depth + 1) ||
        (Array.isArray(error.errors) && error.errors.some((child: any) => markerIn(child, marker, depth + 1)))))
  )
}
test('real Engine caught late Speed supplier fault poisons earlier41 and RNG with no committed mutation', () => {
  const script = api.defineScript({
      id: 'owned:speed-credit',
      name: 'speed credit',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.shared.variable(0).value = 41
          return api.flow.runDefault()
        },
      },
    }),
    engine = new api.Engine({
      host: {
        getObject() {
          return null
        },
        isOff() {
          return false
        },
        prepareObjectWrites(writes: readonly unknown[]) {
          assert.equal(writes.length, 0)
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
      resolver: {
        contentIdentity: 'owned-native-speed-control',
        resolve(id: string) {
          return id === 'owned:speed-credit' ? script : undefined
        },
      },
    }),
    before = engine.snapshot(),
    marker = Error('actual late Speed effect Source fault')
  let caught = false,
    outer: any,
    reached = false
  try {
    try {
      engine.prepareDraft((draft: any) => {
        draft.invoke({ scriptId: 'owned:speed-credit', entryLine: 0 })
        draft.random(1, 100)
        const f = fixture()
        f.host.guard = (body: () => unknown) => draft.guard(body)
        f.host.foldSpeedEffects = (value: number) => {
          assert.equal(value, 13)
          reached = true
          throw marker
        }
        try {
          f.run()
        } catch (error) {
          caught = markerIn(error, marker)
        }
      })
    } catch (error) {
      outer = error
    }
    assert.equal(reached, true)
    assert.equal(caught, true)
    assert.equal(markerIn(outer, marker), true)
    assert.equal(engine.phase, 'idle')
    assert.deepEqual(engine.snapshot(), before)
    const tx = engine.prepareDraft((draft: any) => {
      draft.invoke({ scriptId: 'owned:speed-credit', entryLine: 0 })
      draft.random(1, 100)
      const f = fixture()
      f.host.guard = (body: () => unknown) => draft.guard(body)
      assert.equal(f.run(), 13)
    })
    tx.commit()
    assert.equal(engine.snapshot().shared.variables['owned:0'], 41)
    assert.notDeepEqual(engine.snapshot().rng, before.rng)
    tx.preflightRollback()
    tx.rollback()
    assert.deepEqual(engine.snapshot(), before)
  } finally {
    engine.dispose()
  }
})
