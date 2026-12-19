// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export {runOriginalNpcFleeDecision} from './server/authority/OriginalNpcTargetDecision'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture(flags = 0x40010, accepted = false) {
  let word = flags
  const calls: any[] = [],
    context = {
      actor: { low: 1, high: 2 },
      target: { low: 3, high: 4 },
      state: 2,
      action: 0,
      spell: 10000,
      category: -1,
      item: null,
      leader: null,
      targetMode: -1,
    },
    host: any = {
      guard(body: () => void) {
        const before = word
        try {
          body()
        } catch (error) {
          word = before
          throw error
        }
      },
      critterFlags: () => {
        calls.push('flags')
        return word
      },
      setCritterFlags: (_actor: any, value: number) => {
        calls.push(['write', value])
        word = value
      },
      trySpell: (c: any, category: number) => {
        assert.equal(c === context, true)
        calls.push(['spell', category])
        if (accepted) {
          c.action = 1
          c.spell = 42
        }
        return accepted
      },
    }
  return { host, context, calls, word: () => word, run: () => api.runOriginalNpcFleeDecision(host, context) }
}
test('fleeing decision clears only preceding defensive-cast marker and skips spell-pool construction', () => {
  const f = fixture(0x80050010)
  assert.equal(f.run(), false)
  assert.equal(f.word(), 0x80040010)
  assert.deepEqual(f.calls, ['flags', ['write', 0x80040010]])
})
test('fleeing decision queries defensive category0 and leaves action and flags unchanged when no spell exists', () => {
  const f = fixture()
  assert.equal(f.run(), false)
  assert.equal(f.word(), 0x40010)
  assert.equal(f.context.action, 0)
  assert.deepEqual(f.calls, ['flags', ['spell', 0]])
})
test('fleeing decision marks an actual selected defensive spell after preserving its mutable context', () => {
  const f = fixture(0x40010, true)
  assert.equal(f.run(), true)
  assert.equal(f.word(), 0x50010)
  assert.equal(f.context.action, 1)
  assert.equal(f.context.spell, 42)
  assert.deepEqual(f.calls, ['flags', ['spell', 0], ['write', 0x50010]])
})
test('fleeing decision refuses asynchronous spell results before setting the cast marker', () => {
  const f = fixture()
  f.host.trySpell = () => Promise.resolve(false)
  assert.throws(f.run, /boolean/)
  assert.equal(f.word(), 0x40010)
})
test('fleeing decision refuses unknown context actor mutation after spell query', () => {
  const f = fixture()
  f.host.trySpell = () => {
    f.context.actor = { low: 8, high: 9 }
    return true
  }
  assert.throws(f.run, /context actor changed/)
  assert.equal(f.word(), 0x40010)
})
test('fleeing decision writer faults roll back the exact previous flag word', () => {
  const f = fixture(0x50010),
    write = f.host.setCritterFlags
  f.host.setCritterFlags = (actor: any, value: number) => {
    write(actor, value)
    throw Error('late native write fault')
  }
  assert.throws(f.run, /late native write fault/)
  assert.equal(f.word(), 0x50010)
})
test('fleeing decision requires one synchronous guard and refuses replay or escaped providers', () => {
  const f = fixture()
  f.host.guard = (body: () => void) => {
    body()
    body()
  }
  assert.throws(f.run, /replay/)
  const g = fixture()
  g.host.guard = () => {}
  assert.throws(g.run, /completed synchronous guard/)
})
