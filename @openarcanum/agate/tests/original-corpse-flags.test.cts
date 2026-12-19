// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { applyOriginalCorpseFlags, ORIGINAL_HEADLESS_CORPSE_VIEWPORT } =
  require('../src/server/combat/OriginalCorpseFlags.ts') as typeof import('../src/server/combat/OriginalCorpseFlags')
function fixture(initial = 0x4030) {
  const trace: unknown[][] = []
  let flags = initial,
    render = 0xe8000001
  const host: import('../src/server/combat/OriginalCorpseFlags').OriginalCorpseFlagsHost = {
    guard: fn => fn(),
    flags: () => {
      trace.push(['read13', flags])
      return flags
    },
    setFlags: v => {
      trace.push(['write13', v])
      flags = v
    },
    renderFlags: () => {
      trace.push(['read147', render])
      return render
    },
    setRenderFlags: v => {
      trace.push(['write147', v])
      render = v
    },
    rectangle: () => {
      trace.push(['rect', flags])
      return [1, 2, 3, 4]
    },
    invalidate: r => {
      trace.push(['invalidate', ...r])
    },
    reorderLoaded: () => {
      trace.push(['loaded-reorder', flags])
    },
  }
  return { host, trace, state: () => ({ flags, render }) }
}
test('corpse404 writes Flat before loaded reorder then NoBlock and preserves the equal147 write', () => {
  const f = fixture()
  applyOriginalCorpseFlags(f.host)
  assert.deepEqual(f.trace, [
    ['rect', 0x4030],
    ['read13', 0x4030],
    ['write13', 0x4034],
    ['loaded-reorder', 0x4034],
    ['invalidate', 1, 2, 3, 4],
    ['rect', 0x4034],
    ['invalidate', 1, 2, 3, 4],
    ['read13', 0x4034],
    ['read147', 0xe8000001],
    ['write13', 0x4434],
    ['write147', 0xe8000001],
    ['rect', 0x4434],
    ['invalidate', 1, 2, 3, 4],
  ])
  assert.deepEqual(f.state(), { flags: 0x4434, render: 0xe8000001 })
})
test('an already Flat corpse still performs both equal flag writes loaded reorder and three invalidations', () => {
  const f = fixture(0x4434)
  applyOriginalCorpseFlags(f.host)
  assert.equal(f.trace.filter(r => r[0] === 'loaded-reorder').length, 1)
  assert.equal(f.trace.filter(r => r[0] === 'invalidate').length, 3)
  assert.deepEqual(
    f.trace.filter(r => r[0] === 'write13'),
    [
      ['write13', 0x4434],
      ['write13', 0x4434],
    ],
  )
  assert.deepEqual(ORIGINAL_HEADLESS_CORPSE_VIEWPORT, {
    profile: 'headless-empty-native-viewport-v1',
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  })
})
test('a reached reorder fault prevents NoBlock render writes and later rectangle invalidations', () => {
  const f = fixture()
  f.host.reorderLoaded = () => {
    throw Error('owned failure')
  }
  assert.throws(() => applyOriginalCorpseFlags(f.host), /owned failure/)
  assert.deepEqual(f.state(), { flags: 0x4034, render: 0xe8000001 })
  assert.equal(
    f.trace.some(r => r[0] === 'write147' || r[0] === 'invalidate'),
    false,
  )
})
test('corpse ports reject invalid words rectangles asynchronous writes and guard replay', () => {
  const f = fixture()
  f.host.flags = () => -1
  assert.throws(() => applyOriginalCorpseFlags(f.host), /DWORD/)
  const g = fixture()
  g.host.rectangle = () => [0, 0, 0, Infinity]
  assert.throws(() => applyOriginalCorpseFlags(g.host), /signed32/)
  const h = fixture()
  h.host.setFlags = () => Promise.resolve() as never
  assert.throws(() => applyOriginalCorpseFlags(h.host), /synchronously/)
  const j = fixture()
  j.host.guard = fn => {
    fn()
    return fn()
  }
  assert.throws(() => applyOriginalCorpseFlags(j.host), /replay/)
})
