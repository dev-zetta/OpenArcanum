// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: [
          "export * from './@openarcanum/agate/src/server/combat/OriginalAttackFaceTarget'",
          "export * from './@openarcanum/agate/src/shared/entity/OriginalCurrentAid'",
          "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'face-controls.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(s: string, p: string): void
    }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(r.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture(options: any = {}) {
  const trace: any[] = [],
    source = Object.hasOwn(options, 'source') ? options.source : 'npc',
    target = Object.hasOwn(options, 'target') ? options.target : 'pc',
    aid = 0x2a100020
  const host = {
    guard: (f: () => any) => f(),
    sourceId: () => {
      trace.push('source')
      return source
    },
    targetId: () => {
      trace.push('target')
      return target
    },
    assertionFailed: (line: number) => trace.push(['assert', line]) && undefined,
    intField: (id: string, field: number) => {
      trace.push(['field', id, field])
      return field === 0x14
        ? (options.spell ?? 0)
        : field === 0x14f
          ? (options.type ?? 16)
          : field === 0xda
            ? (options.critter ?? 0)
            : aid
    },
    location: (id: string) => {
      trace.push(['location', id])
      return id === source ? { low: 10, high: 20 } : { low: 11, high: 20 }
    },
    direction: (from: any, to: any) => {
      trace.push(['direction', from, to])
      return 2
    },
    withRotation: (raw: number, rotation: number) => {
      trace.push(['rotate', raw, rotation])
      return options.equal ? raw : api.withOriginalCritterAidRotation(raw, rotation)
    },
    artExists: (raw: number) => {
      trace.push(['exists', raw])
      return options.exists ?? 0
    },
    installAid: (id: string, raw: number) => {
      trace.push(['install', id, raw])
    },
    storeFrameAid: (raw: number) => {
      trace.push(['frame48', raw])
    },
  }
  return { host, trace, aid, run: () => api.originalAttackFaceTarget(host) }
}
test('faceTarget preserves NULL assertion order and refuses without reading actor fields', () => {
  const f = fixture({ source: null, target: null })
  assert.equal(f.run(), 0)
  assert.deepEqual(f.trace, ['source', 'target', ['assert', 0x2280], ['assert', 0x2281]])
})
test('faceTarget spell and critter posture guards short circuit in original order', () => {
  const spell = fixture({ spell: 0x10000 })
  assert.equal(spell.run(), 0)
  assert.deepEqual(spell.trace, ['source', 'target', ['field', 'npc', 0x14]])
  for (const type of [15, 16]) {
    const f = fixture({ type, critter: 0x20 })
    assert.equal(f.run(), 0)
    assert.equal(
      f.trace.some((x: any) => Array.isArray(x) && x[0] === 'location'),
      false,
    )
  }
  const other = fixture({ type: 0, critter: 0x60 })
  assert.equal(other.run(), 1)
  assert.equal(
    other.trace.some((x: any) => Array.isArray(x) && x[0] === 'field' && x[2] === 0xda),
    false,
  )
})
test('faceTarget reads target then source LOCATION and publishes native aid before current frame48', () => {
  const f = fixture(),
    selected = (f.aid & ~0x3800) | (2 << 11)
  assert.equal(f.run(), 1)
  assert.deepEqual(f.trace.slice(5), [
    ['location', 'pc'],
    ['location', 'npc'],
    ['direction', { low: 10, high: 20 }, { low: 11, high: 20 }],
    ['field', 'npc', 1],
    ['rotate', f.aid, 2],
    ['exists', selected],
    ['install', 'npc', selected],
    ['frame48', selected],
  ])
})
test('faceFlee42C240 reads source then target LOCATION before the shared artwork and frame48 effects', () => {
  const f = fixture()
  assert.equal(api.originalAttackFaceFleeTarget(f.host), 1)
  assert.deepEqual(
    f.trace.filter((row: any) => Array.isArray(row) && row[0] === 'location'),
    [
      ['location', 'npc'],
      ['location', 'pc'],
    ],
  )
  assert.deepEqual(
    f.trace.slice(-2).map((row: any) => row[0]),
    ['install', 'frame48'],
  )
  const g = fixture()
  g.host.location = ((id: string) => {
    g.trace.push(['location', id])
    throw Error('source location unavailable')
  }) as any
  assert.throws(() => api.originalAttackFaceFleeTarget(g.host), /source location unavailable/)
  assert.deepEqual(g.trace.at(-1), ['location', 'npc'])
})
test('faceFlee42C240 keeps its own NULL assertion lines and short circuits spell posture and missing ART', () => {
  const f = fixture({ source: null, target: null })
  assert.equal(api.originalAttackFaceFleeTarget(f.host), 0)
  assert.deepEqual(f.trace, ['source', 'target', ['assert', 0x22b0], ['assert', 0x22b1]])
  for (const options of [{ spell: 0x10000 }, { critter: 0x20 }]) {
    const g = fixture(options)
    assert.equal(api.originalAttackFaceFleeTarget(g.host), 0)
    assert.equal(
      g.trace.some((r: any) => Array.isArray(r) && r[0] === 'location'),
      false,
    )
  }
  const missing = fixture({ exists: 1 })
  assert.equal(api.originalAttackFaceFleeTarget(missing.host), 1)
  assert.equal(
    missing.trace.some((r: any) => Array.isArray(r) && ['install', 'frame48'].includes(r[0])),
    false,
  )
})
test('faceTarget missing ART returns true without aid or frame writes and an equal aid still calls both setters', () => {
  const missing = fixture({ exists: 16 })
  assert.equal(missing.run(), 1)
  assert.equal(
    missing.trace.some((x: any) => Array.isArray(x) && ['install', 'frame48'].includes(x[0])),
    false,
  )
  const equal = fixture({ equal: true })
  assert.equal(equal.run(), 1)
  assert.deepEqual(equal.trace.slice(-2), [
    ['install', 'npc', equal.aid],
    ['frame48', equal.aid],
  ])
})
test('critter rotation keeps all unrelated bits and native negative and overflow normalization', () => {
  for (const family of [2, 12, 13])
    for (const requested of [-2147483648, -1, 0, 1, 7, 8, 2147483647]) {
      const aid = ((family << 28) | 0x0a17803f) >>> 0,
        out = api.withOriginalCritterAidRotation(aid, requested),
        rotation = requested < 0 ? 7 : requested >= 8 ? 0 : requested
      assert.equal((out >>> 11) & 7, rotation)
      assert.equal((out & ~0x3800) >>> 0, (aid & ~0x3800) >>> 0)
    }
  assert.throws(() => api.withOriginalCritterAidRotation(0x90000000, 2), /family/)
  assert.throws(() => api.withOriginalCritterAidRotation(0x20000000, 1.5), /signed/)
})
test('faceTarget refuses asynchronous effects and LOCATION accessors before invoking suppliers', () => {
  const f = fixture()
  f.host.installAid = (() => Promise.resolve()) as any
  assert.throws(() => f.run(), /synchronous/)
  let getters = 0
  const g = fixture()
  g.host.location = (() => ({
    get low() {
      getters++
      return 1
    },
    high: 2,
  })) as any
  assert.throws(() => g.run(), /LOCATION/)
  assert.equal(getters, 0)
})
test('real Engine rolls back face aid frame and RNG when a later participant fails', () => {
  const f = fixture(),
    state = { aid: f.aid, frame: 91 },
    engine = new api.Engine({
      host: { getObject: () => null, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) },
      resolver: { contentIdentity: 'owned-face', resolve: () => undefined },
    })
  const beforeRng = engine.snapshot().rng
  const tx = engine.prepareHostDraft((draft: any) => {
    draft.random(1, 100)
    f.host.guard = (action: () => any) => draft.guard(action)
    f.host.installAid = (_id: string, aid: number) => {
      const old = state.aid
      draft.enlist({
        apply() {
          state.aid = aid
        },
        rollback() {
          state.aid = old
        },
      })
    }
    f.host.storeFrameAid = (aid: number) => {
      const old = state.frame
      draft.enlist({
        apply() {
          state.frame = aid
        },
        rollback() {
          state.frame = old
        },
      })
    }
    assert.equal(f.run(), 1)
    draft.enlist({
      apply() {
        throw Error('owned later failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned later failure/)
  tx.rollback()
  assert.deepEqual(state, { aid: f.aid, frame: 91 })
  assert.deepEqual(engine.snapshot().rng, beforeRng)
  engine.dispose()
})
