// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let run: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export {processOriginalMeleeAttack} from './server/combat/OriginalMeleeAttack'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  run = (m.exports as any).processOriginalMeleeAttack
})
const packet = (flags = 0) => ({
  flags,
  attackerId: 'attacker',
  targetId: 'target',
  weaponId: null,
  damage: [0, 0, 0, 0, 0],
})
function host(events: any[]) {
  return {
    guard: (f: any) => f(),
    itemSound: (_w: any, _a: any, _t: any, e: number) => {
      events.push(['sound', e])
      return 4010
    },
    playSound: (s: number, v: number, a: string) => {
      events.push(['play', s, v, a])
      return -1
    },
    objectType: () => 16,
    runNpcAi: (id: string) => {
      events.push(['ai', id])
    },
    objectEvent: (...args: any[]) => {
      events.push(['event', ...args])
    },
    prepareCritical: () => {
      events.push(['critical'])
    },
    applyDamage: (c: any) => {
      events.push(['damage', c.attackerId, ...c.damage])
    },
    actorSound: () => {
      events.push(['voice'])
      return -1
    },
    spellFlags: () => 0,
    initializeContext: (a: string, t: string) => ({ ...packet(), attackerId: a, targetId: t }),
  }
}
test('ordinary melee misses play sound then run NPC AI before optional item events and never damage', () => {
  const events: any[] = [],
    h = host(events),
    c = packet()
  run(h, c)
  assert.deepEqual(events, [
    ['sound', 5],
    ['play', 4010, 1, 'attacker'],
    ['ai', 'target'],
  ])
  events.length = 0
  run({ ...h, objectType: () => 15 }, { ...packet(4), weaponId: 'weapon' })
  assert.deepEqual(events, [
    ['sound', 5],
    ['play', 4010, 1, 'attacker'],
    ['event', 'attacker', 'weapon', 'target', 8, 0],
    ['event', 'attacker', 'weapon', 'target', 0x23, 0],
  ])
})
test('melee hits preserve object events critical damage audio and fire retaliation order', () => {
  const events: any[] = [],
    h = host(events),
    c = { ...packet(6), weaponId: 'weapon' }
  run(
    {
      ...h,
      spellFlags: (id: string) => {
        events.push(['spell', id])
        return id === 'target' ? 0x10 : 0
      },
      initializeContext: (a: string, t: string) => {
        events.push(['initialize', a, t])
        return { ...packet(), attackerId: a, targetId: t }
      },
    },
    c,
  )
  assert.deepEqual(events, [
    ['event', 'attacker', 'weapon', 'target', 7, 0],
    ['event', 'attacker', 'weapon', 'target', 0x22, 0],
    ['event', 'target', 'attacker', null, 0x1a, 0],
    ['critical'],
    ['damage', 'attacker', 0, 0, 0, 0, 0],
    ['voice'],
    ['play', -1, 1, 'target'],
    ['sound', 6],
    ['play', 4010, 1, 'attacker'],
    ['spell', 'attacker'],
    ['spell', 'target'],
    ['initialize', 'target', 'attacker'],
    ['damage', 'target', 0, 0, 0, 5, 0],
  ])
  assert.deepEqual(c.damage, [0, 0, 0, 0, 0])
})
test('melee faults preserve the reached operation and reject replayed guards and async effects', () => {
  const events: any[] = [],
    h = host(events)
  assert.throws(
    () =>
      run(
        {
          ...h,
          runNpcAi: () => {
            throw Error('actual AI fault')
          },
        },
        packet(),
      ),
    /actual AI fault/,
  )
  assert.deepEqual(events, [
    ['sound', 5],
    ['play', 4010, 1, 'attacker'],
  ])
  assert.throws(
    () =>
      run(
        {
          ...h,
          guard: (f: any) => {
            f()
            f()
          },
        },
        packet(),
      ),
    /replay/,
  )
  assert.throws(() => run({ ...h, runNpcAi: () => Promise.resolve() }, packet()), /synchronous/)
  let reads = 0
  const foreign = Object.defineProperty({ ...h }, 'itemSound', {
    get() {
      reads++
      throw Error('getter')
    },
  })
  assert.throws(() => run(foreign, packet()), /own native port/)
  assert.equal(reads, 0)
})
