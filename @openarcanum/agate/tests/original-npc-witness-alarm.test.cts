// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      entryPoints: [path.resolve(__dirname, '../src/server/combat/OriginalNpcWitnessAlarm.ts')],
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
  const calls: any[] = [],
    s = {
      flags: 0,
      leader: null as string | null,
      sleeping: false,
      protection: { t: 0, s: 0 } as any,
      sight: 1,
      hearing: 1,
      socialClass: 0,
      critterFlags: 0,
      state: 0,
    },
    r = (name: string, ...args: any[]) => calls.push([name, ...args]),
    h = {
      guard: (body: () => unknown) => body(),
      npcFlags: () => {
        r('flags')
        return s.flags
      },
      leader: () => {
        r('leader')
        return s.leader
      },
      isSleeping: () => {
        r('sleep')
        return s.sleeping
      },
      wake: (...a: any[]) => {
        r('wake', ...a)
      },
      protection: (_w: any, who: string) => {
        r('protect', who)
        return s.protection[who]
      },
      query4AF260: (_w: any, who: any) => {
        r('sight', who)
        return s.sight
      },
      query4AF470: (_w: any, who: any, volume: any) => {
        r('hearing', who, volume)
        return s.hearing
      },
      reactToThreat: (...a: any[]) => {
        r('threat', ...a)
      },
      socialClass: () => {
        r('class')
        return s.socialClass
      },
      critterFlags: () => {
        r('critter')
        return s.critterFlags
      },
      currentState: () => {
        r('state')
        return s.state
      },
      notifyFromObject: (...a: any[]) => {
        r('notify', ...a)
      },
    }
  return { s, h, calls, run: (w = 'w') => api.notifyOriginalNpcWitnessAlarm(h, w, 's', 't', 1) }
}
test('native4A9F10 reads flags and direct leader before self and leader exclusions', () => {
  for (const who of ['s', 't']) {
    const f = fixture()
    f.run(who)
    assert.deepEqual(f.calls, [['flags'], ['leader']])
  }
  for (const leader of ['s', 't']) {
    const f = fixture()
    f.s.leader = leader
    f.run()
    assert.deepEqual(f.calls, [['flags'], ['leader']])
  }
  const f = fixture()
  f.s.flags = 8
  f.run('s')
  assert.deepEqual(f.calls, [['flags']])
})
test('native4A9F10 sleeping wake precedes either protection query', () => {
  const f = fixture()
  f.s.sleeping = true
  f.s.socialClass = 5
  f.run()
  assert.deepEqual(f.calls.slice(0, 6), [
    ['flags'],
    ['leader'],
    ['sleep'],
    ['wake', 'w'],
    ['protect', 't'],
    ['protect', 's'],
  ])
})
test('native4A9F10 protecting victim reacts to attacker when at least one native perception cost is zero', () => {
  for (const sight of [0, 1])
    for (const hearing of [0, 1]) {
      const f = fixture()
      f.s.protection.t = 1
      f.s.sight = sight
      f.s.hearing = hearing
      f.run()
      assert.equal(
        f.calls.some(r => r[0] === 'threat'),
        !(sight && hearing),
      )
      if (!(sight && hearing)) assert.deepEqual(f.calls.at(-1), ['threat', 'w', 's'])
      assert.equal(
        f.calls.some(r => r[0] === 'hearing'),
        !!sight,
      )
      assert.equal(
        f.calls.some(r => r[0] === 'protect' && r[1] === 's'),
        false,
      )
    }
})
test('native4A9F10 protecting attacker reacts to victim and preserves original hearing loudness', () => {
  const f = fixture()
  f.s.protection.s = 2
  f.s.hearing = 0
  f.run()
  assert.deepEqual(f.calls.slice(-3), [
    ['sight', 's'],
    ['hearing', 's', 1],
    ['threat', 'w', 't'],
  ])
})
test('native4A9F10 class5 and undead gates precede neutral AI state and perception', () => {
  const c = fixture()
  c.s.socialClass = 5
  c.run()
  assert.equal(c.calls.at(-1)[0], 'class')
  const undead = fixture()
  undead.s.critterFlags = 0x08000000
  undead.run()
  assert.equal(undead.calls.at(-1)[0], 'critter')
  const active = fixture()
  active.s.state = 1
  active.run()
  assert.equal(active.calls.at(-1)[0], 'state')
})
test('native4A9F10 neutral bystander calls mode2 source notification when at least one victim perception cost is zero', () => {
  const heard = fixture()
  heard.run()
  assert.equal(
    heard.calls.some(r => r[0] === 'notify'),
    false,
  )
  const f = fixture()
  f.s.sight = 0
  f.run()
  assert.deepEqual(f.calls.at(-1), ['notify', 'w', 2, 's', 0])
  assert.equal(
    f.calls.some(r => r[0] === 'hearing'),
    false,
  )
})
test('native4A9F10 refuses accessor providers and replayed guards without duplicate effects', () => {
  const f = fixture()
  let reads = 0
  Object.defineProperty(f.h, 'npcFlags', {
    get() {
      reads++
      throw Error('supplier')
    },
  })
  assert.throws(f.run, /own synchronous/)
  assert.equal(reads, 0)
  const twice = fixture()
  twice.h.guard = (body: () => unknown) => {
    body()
    return body()
  }
  assert.throws(twice.run, /guard replay/)
  assert.equal(twice.calls.filter(r => r[0] === 'flags').length, 1)
})

test('native4A9F10 refuses asynchronous effects and rejected Promise results before later suppliers', async () => {
  for (const asynchronous of [true, false]) {
    const f = fixture()
    f.s.sleeping = true
    let writes = 0
    f.h.wake = (
      asynchronous
        ? async () => {
            writes++
          }
        : () => Promise.reject(Error('rejected native supplier'))
    ) as any
    assert.throws(f.run, /synchronous|scalar/)
    assert.equal(writes, 0)
    assert.equal(
      f.calls.some(r => r[0] === 'protect'),
      false,
    )
  }
  await new Promise(resolve => setImmediate(resolve))
})
