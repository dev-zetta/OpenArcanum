// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let select: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export {selectOriginalActorAnimation} from './server/combat/OriginalActorAnimationSelection'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  select = m.exports.selectOriginalActorAnimation
})
function fixture() {
  const calls: any[] = [],
    h: any = {
      guard: (f: () => number) => f(),
      sourceId: () => 'npc',
      animationArgument: () => 0,
      currentAid: () => 0xd0318501,
      setArtAnimation: (aid: number, animation: number) => {
        calls.push(['animation', aid, animation])
        return (aid & ~0x7c0) >>> 0
      },
      setArtFrame: (aid: number, frame: number) => {
        calls.push(['frame', aid, frame])
        return (aid & ~0x7c000) >>> 0
      },
      artExists: (aid: number) => {
        calls.push(['exists', aid])
        return 0
      },
      installAid: (id: string, aid: number) => {
        calls.push(['install', id, aid])
      },
      writeFrameAnimationAid: (aid: number) => {
        calls.push(['frame48', aid])
      },
      artInfo: (aid: number) => {
        calls.push(['info', aid])
        return { status: 0, fps: 30 }
      },
      setFrameIntervalMs: (value: number) => {
        calls.push(['interval', value])
      },
      reportArtFailure: (aid: number) => {
        calls.push(['report', aid])
      },
      assertionFailed: (line: number) => {
        calls.push(['assert', line])
      },
      debugBreak: () => {
        calls.push(['break'])
      },
    }
  return { h, calls }
}
test('42BD40 installs frame zero before frame48 and original floor-divided ART timing', () => {
  const f = fixture()
  assert.equal(select(f.h), 1)
  const aid = 0xd0300001
  assert.deepEqual(
    f.calls,
    [
      ['animation', 0xd0318501, 0],
      ['frame', 0xd0318501 & ~0x7c0, 0],
      ['exists', aid],
      ['install', 'npc', aid],
      ['frame48', aid],
      ['info', aid],
      ['interval', 33],
    ].map(r => (r[0] === 'frame' ? [r[0], Number(r[1]) >>> 0, r[2]] : r)),
  )
})
test('42BD40 absent ART is lazy and failed metadata still installs with native100ms fallback', () => {
  const f = fixture()
  f.h.artExists = () => 1
  assert.equal(select(f.h), 0)
  assert.equal(
    f.calls.some(r => r[0] === 'install' || r[0] === 'interval' || r[0] === 'info'),
    false,
  )
  const g = fixture()
  g.h.artInfo = () => {
    const result = { status: 1 }
    Object.defineProperty(result, 'fps', {
      get() {
        throw Error('unused fps')
      },
    })
    return result
  }
  assert.equal(select(g.h), 1)
  assert.deepEqual(g.calls.slice(-2), [
    ['report', 0xd0300001],
    ['interval', 100],
  ])
})
test('42BD40 preserves null-source assertion order and refuses zero-fps division', () => {
  const f = fixture()
  f.h.sourceId = () => null
  f.h.animationArgument = () => -1
  assert.equal(select(f.h), 0)
  assert.deepEqual(f.calls, [['assert', 0x21e4], ['break'], ['assert', 0x21e5], ['break']])
  const g = fixture()
  g.h.artInfo = () => ({ status: 0, fps: 0 })
  assert.throws(() => select(g.h), /division by zero/)
  assert.equal(
    g.calls.some(r => r[0] === 'interval'),
    false,
  )
})
test('42BD40 rejects replay swallowed faults and accessor or asynchronous suppliers', () => {
  const f = fixture()
  f.h.guard = (body: () => number) => {
    body()
    return body()
  }
  assert.throws(() => select(f.h), /guard.*replay/)
  const g = fixture()
  g.h.installAid = () => {
    throw Error('owned install fault')
  }
  g.h.guard = (body: () => number) => {
    try {
      return body()
    } catch {
      return 0
    }
  }
  assert.throws(() => select(g.h), /owned install fault/)
  let touched = 0
  const h = fixture()
  Object.defineProperty(h.h, 'artInfo', {
    get() {
      touched++
      throw Error('supplier')
    },
  })
  assert.throws(() => select(h.h), /own port/)
  assert.equal(touched, 0)
  const i = fixture()
  i.h.artExists = async () => 0
  assert.throws(() => select(i.h), /synchronous own port/)
  const j = fixture()
  let escaped: undefined | (() => number)
  j.h.guard = (body: () => number) => {
    escaped = body
    return 0
  }
  assert.throws(() => select(j.h), /completed synchronous guard/)
  assert.throws(() => escaped!(), /expired guard/)
  assert.deepEqual(j.calls, [])
})
export type {}
