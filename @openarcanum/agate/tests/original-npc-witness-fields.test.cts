// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalNpcWitnessFields';export {decodeCritterArtId} from '@openarcanum/original-formats/art/CritterArtId';export * from './server/authority/AuthorityRawPlanningData'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture() {
  return {
    base: { type: 'Npc' },
    critter: { flags: { _set: new Set<string>() } },
    spell: { flags: { _set: new Set<string>() } },
    npc: { origin: 1, faction: 50, socialClass: 5 },
  }
}
function withRaw(body: (raw: any) => void) {
  const raw = api.createAuthorityRawPlanningData()
  try {
    body(raw)
  } finally {
    api.disposeAuthorityRawPlanningData(raw)
  }
}
test('witness component fields read live Sleeping and MindControlled bits instead of any import seed', () => {
  const a = fixture()
  withRaw(raw => {
    assert.equal(api.readOriginalNpcWitnessField(raw, a, 0xda), 0)
  })
  a.critter.flags._set.add('Sleeping')
  a.spell.flags._set.add('MindControlled')
  withRaw(raw => {
    assert.equal(api.readOriginalNpcWitnessField(raw, a, 0xda), 0x1000)
    assert.equal(api.readOriginalNpcWitnessField(raw, a, 0x14), 0x08000000)
    api.assertAuthorityRawPlanningData(raw)
  })
})
test('witness component fields preserve current original origin faction social-class IDs and signed bit31', () => {
  const a = fixture()
  a.npc.origin = 2
  a.critter.flags._set.add('FatigueLimiting')
  withRaw(raw => {
    for (const [id, value] of [
      [0x14f, 16],
      [0x123, 2],
      [0x124, 50],
      [0x128, 5],
      [0xda, -0x80000000],
    ])
      assert.equal(api.readOriginalNpcWitnessField(raw, a, id), value)
    api.assertAuthorityRawPlanningData(raw)
  })
})
test('witness component consumed reads detect changed flags and social fields at independent close', () => {
  for (const changeFlags of [true, false]) {
    const a = fixture()
    withRaw(raw => {
      api.readOriginalNpcWitnessField(raw, a, changeFlags ? 0xda : 0x123)
      if (changeFlags) a.critter.flags._set.add('Sleeping')
      else a.npc.origin = 2
      assert.throws(() => api.assertAuthorityRawPlanningData(raw))
    })
  }
})
test('witness component fields reject accessor data before getters and unknown flag names', () => {
  const a = fixture()
  let reads = 0
  Object.defineProperty(a.npc, 'origin', {
    get() {
      reads++
      throw Error('getter')
    },
  })
  withRaw(raw => {
    assert.throws(() => api.readOriginalNpcWitnessField(raw, a, 0x123))
    assert.equal(reads, 0)
  })
  const b = fixture()
  b.critter.flags._set.add('invented')
  withRaw(raw => assert.throws(() => api.readOriginalNpcWitnessField(raw, b, 0xda), /flag/))
})
test('witness component fields grant no resource damage native-word or non-NPC read fallback', () => {
  const a = fixture()
  withRaw(raw => assert.throws(() => api.readOriginalNpcWitnessField(raw, a, 0x26), /unsupported/))
  a.base.type = 'Pc'
  withRaw(raw => assert.throws(() => api.readOriginalNpcWitnessField(raw, a, 0xda), /actual NPC/))
})

test('ordinary witness current AID verifies full live selectors and keeps physical location separate', () => {
  const a: any = fixture()
  a.base.location = { x: 100, y: 200 }
  a.visual = { classes: { current: { ...api.decodeCritterArtId(0x28102020).visual, rawId: 0x28102020 } } }
  withRaw(raw => {
    assert.equal(api.readOriginalNpcWitnessAid(raw, a), 0x28102020)
    assert.deepEqual(api.readOriginalNpcWitnessLocation(raw, a), { low: 200, high: 100 })
    api.assertAuthorityRawPlanningData(raw)
  })
  a.visual.classes.current.stage = 'North'
  withRaw(raw => assert.throws(() => api.readOriginalNpcWitnessAid(raw, a), /selectors/))
})
test('ordinary witness AID and location reject getters and detect changes at independent close', () => {
  const a: any = fixture()
  a.base.location = { x: 100, y: 200 }
  a.visual = { classes: { current: { ...api.decodeCritterArtId(0x28102020).visual, rawId: 0x28102020 } } }
  withRaw(raw => {
    api.readOriginalNpcWitnessLocation(raw, a)
    a.base.location.x++
    assert.throws(() => api.assertAuthorityRawPlanningData(raw))
  })
  let calls = 0
  Object.defineProperty(a.visual.classes.current, 'rawId', {
    get() {
      calls++
      throw Error('getter')
    },
  })
  withRaw(raw => assert.throws(() => api.readOriginalNpcWitnessAid(raw, a)))
  assert.equal(calls, 0)
})
