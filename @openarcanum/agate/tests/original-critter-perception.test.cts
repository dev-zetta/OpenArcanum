// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    b = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalCritterPerception'",
        resolveDir: root,
        sourcefile: 'owned-critter-perception.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(b.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture(changes: any = {}) {
  const events: string[] = [],
    host: any = {
      guard: (body: () => unknown) => body(),
      critterFlags: () => 0,
      unconscious: () => false,
      objectFlags: () => 0,
      spellFlags: () => 0,
      minimumPerception: () => 1,
      facesTarget: () => true,
      perception: () => 8,
      prowling: () => false,
      prowlingChance: () => 50,
      prowlingModifier: () => 0,
      distance: () => 1n,
      sightRay: () => ({ cost: 0, blocked: false }),
      hearingAdjustment: () => 0,
      soundPathCost: () => 0,
      ...changes,
    }
  for (const key of Object.keys(host))
    if (key !== 'guard') {
      const fn = host[key]
      host[key] = (...args: any[]) => {
        events.push(key)
        return fn(...args)
      }
    }
  return {
    events,
    host,
    sight: () => api.originalCritterSightDistance('observer', 'subject', host),
    hearing: (index = 0) => api.originalCritterHearingDistance('observer', 'subject', index, host),
  }
}
test('original perception range and facing preserve one-to-ten bounds and the exact five-direction cone', () => {
  for (const [value, expected] of [
    [-4, 1],
    [0, 1],
    [1, 1],
    [8, 8],
    [10, 10],
    [20, 10],
  ])
    assert.equal(api.originalPerceptionRange(value), expected)
  for (let facing = 0; facing < 8; facing++)
    for (let direction = 0; direction < 8; direction++)
      assert.equal(
        api.originalCritterFacesDirection(direction, facing),
        [0, 1, 2, 6, 7].includes((direction - facing + 8) % 8),
      )
  assert.throws(() => api.originalCritterFacesDirection(8, 0))
  assert.throws(() => api.originalPerceptionRange(NaN))
})
test('original sight keeps incapacity invisibility and facing gates lazy before PE distance and ray', () => {
  for (const flags of [0x20, 0x80, 0x1000]) {
    const f = fixture({ critterFlags: () => flags })
    assert.equal(f.sight(), 1000)
    assert.deepEqual(f.events, ['critterFlags'])
  }
  const asleep = fixture({ unconscious: () => true })
  assert.equal(asleep.sight(), 1000)
  assert.deepEqual(asleep.events, ['critterFlags', 'unconscious'])
  const invisible = fixture({ objectFlags: () => 0x200, minimumPerception: () => 0 })
  assert.equal(invisible.sight(), 1000)
  assert.equal(invisible.events.includes('facesTarget'), false)
  const behind = fixture({ facesTarget: () => false })
  assert.equal(behind.sight(), 1000)
  assert.equal(behind.events.includes('perception'), false)
  assert.equal(behind.events.includes('sightRay'), false)
  const visible = fixture()
  assert.equal(visible.sight(), 0)
  assert.equal(visible.events.includes('minimumPerception'), false)
})
test('original sight adds obstruction after range shortfall and preserves the signed64 thousand-tile gate', () => {
  assert.equal(fixture({ distance: () => 12n }).sight(), 4)
  assert.equal(fixture({ sightRay: () => ({ cost: 8, blocked: false }) }).sight(), 1)
  assert.equal(fixture({ sightRay: () => ({ cost: 0, blocked: true }) }).sight(), 1)
  const far = fixture({ distance: () => 1001n })
  assert.equal(far.sight(), 1000)
  assert.equal(far.events.includes('sightRay'), false)
  assert.equal(fixture({ distance: () => 1000n }).sight(), 992)
})
test('original concealment applies bounded chance-minus-modifier using native truncation before range conversion', () => {
  const f = fixture({
    perception: () => 20,
    prowling: () => true,
    prowlingChance: () => 76,
    prowlingModifier: () => 1,
    distance: () => 6n,
  })
  assert.equal(f.sight(), 1, '20 reduced by75 percent gives5 before range')
  assert.equal(f.events.filter(n => n === 'prowlingChance').length, 1)
  assert.equal(
    fixture({ perception: () => 8, prowling: () => true, prowlingChance: () => 1000, distance: () => 2n }).sight(),
    1,
    'concealment clamps to100; range still minimum1',
  )
  assert.equal(
    fixture({ perception: () => 8, prowling: () => true, prowlingChance: () => -100, distance: () => 2n }).sight(),
    0,
  )
})
test('original hearing preserves gate order half-PE hearing adjustment and signed path-cost arithmetic', () => {
  const sleeping = fixture({ critterFlags: () => 0x20 })
  assert.equal(sleeping.hearing(), 1000)
  assert.deepEqual(sleeping.events, ['critterFlags'])
  const far = fixture({ distance: () => 1001n })
  assert.equal(far.hearing(), 1000)
  assert.equal(far.events.includes('perception'), false)
  assert.equal(fixture().hearing(), 0)
  assert.equal(fixture({ critterFlags: (id: string) => (id === 'observer' ? 0x1000 : 0) }).hearing(), 1)
  assert.equal(fixture({ soundPathCost: () => 3 }).hearing(), 2, 'range4 /2 minus3 gives reach-1, shortfall2')
  assert.equal(fixture({ distance: () => 4n, hearingAdjustment: () => 4 }).hearing(1), 0)
  const concealed = fixture({ critterFlags: (id: string) => (id === 'subject' ? 2 : 0) })
  assert.equal(concealed.hearing(), 1)
  assert.equal(concealed.events.includes('prowlingChance'), true)
})
test('original perception propagates reached faults and rejects asynchronous or invalid scalar results', () => {
  const marker = Error('actual sound owner failed')
  assert.throws(
    () =>
      fixture({
        soundPathCost() {
          throw marker
        },
      }).hearing(),
    (e: unknown) => e === marker,
  )
  assert.throws(() => fixture({ unconscious: () => Promise.resolve(false) }).sight(), /synchronous Boolean/)
  assert.throws(() => fixture({ distance: () => -1n }).hearing(), /distance/)
  assert.throws(() => fixture({ soundPathCost: () => NaN }).hearing(), /signed32/)
})
