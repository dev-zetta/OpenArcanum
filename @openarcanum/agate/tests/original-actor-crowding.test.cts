// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric kernel checks only; these owned handles grant no Source authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let resolve: any
before(async () => {
  const { build } = await import('esbuild'),
    b = await build({
      stdin: {
        contents: "export {resolveOriginalActorCrowding} from './server/combat/OriginalActorCrowding'",
        resolveDir: path.resolve('@openarcanum/agate/src'),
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
  m.paths = module.paths
  m._compile(b.outputFiles[0]!.text, __filename)
  resolve = m.exports.resolveOriginalActorCrowding
})
const handle = (low: number, high = 0) => ({ low, high }),
  key = (h: any) => h.high + ':' + h.low
function fixture(rows: any[], types: Record<string, number> = {}, flags = 0) {
  const calls: string[] = [],
    moves: any[] = [],
    dead = new Set<string>(),
    excluded = new Set<string>()
  const host: any = {
    guard: (fn: () => unknown) => fn(),
    sameTileCritters: (h: any) => {
      calls.push('query:' + key(h))
      return rows
    },
    isDead: (h: any) => {
      calls.push('dead:' + key(h))
      return Number(dead.has(key(h)))
    },
    hasHeader12ZeroGoal: (h: any) => {
      calls.push('header12:' + key(h))
      return Number(excluded.has(key(h)))
    },
    objectType: (h: any) => {
      calls.push('type:' + key(h))
      return types[key(h)] ?? 16
    },
    legacyNetworkFlags: () => {
      calls.push('network')
      return flags
    },
    pleaseMove: (from: any, to: any) => {
      calls.push('move:' + key(to))
      moves.push([from, to])
    },
    assertionFailed: () => {
      calls.push('assertion')
    },
  }
  return { host, calls, moves, dead, excluded }
}
test('NULL source asserts before a list query; zero/one eligible critters never query type or network', () => {
  const nullCase = fixture([handle(1)])
  resolve(handle(0), nullCase.host)
  assert.deepEqual(nullCase.calls, ['assertion'])
  for (const rows of [[], [handle(1)]]) {
    const f = fixture(rows)
    resolve(handle(7), f.host)
    assert.deepEqual(f.moves, [])
    assert.equal(
      f.calls.some(x => x === 'network' || x.startsWith('type:')),
      false,
    )
  }
})
test('dead members short-circuit header12 and two-pass eligibility is read afresh', () => {
  const a = handle(1),
    b = handle(2),
    c = handle(3),
    f = fixture([a, b, c])
  f.dead.add(key(a))
  f.excluded.add(key(b))
  resolve(c, f.host)
  assert.deepEqual(f.calls, ['query:0:3', 'dead:0:1', 'dead:0:2', 'header12:0:2', 'dead:0:3', 'header12:0:3'])
  assert.deepEqual(f.moves, [])
  const g = fixture([a, b])
  let reads = 0
  g.host.isDead = () => (++reads > 2 ? 1 : 0)
  resolve(a, g.host)
  assert.equal(reads, 4)
  assert.deepEqual(g.moves, [])
})
test('NPC-only crowd selects minimum signed-high/unsigned-low handle and reverses movement order', () => {
  const a = handle(9),
    b = handle(3),
    c = handle(7),
    f = fixture([a, b, c])
  resolve(a, f.host)
  assert.deepEqual(f.moves, [
    [b, c],
    [b, a],
  ])
  assert.equal(f.calls.includes('network'), false)
  assert.equal(f.calls.filter(x => x.startsWith('dead:')).length, 6)
})
test('signed high DWORD comparison takes precedence over unsigned low DWORD', () => {
  const a = handle(1, 0x7fffffff),
    b = handle(0xffffffff, 0x80000000),
    c = handle(0xfffffffe, 0x80000000),
    f = fixture([a, b, c])
  resolve(a, f.host)
  assert.deepEqual(f.moves, [
    [c, b],
    [c, a],
  ])
})
test('a non-NPC representative wins over every NPC and all NPC requests retain reversed order', () => {
  const npc = handle(1),
    pc = handle(50),
    other = handle(70),
    npc2 = handle(2),
    f = fixture([npc, pc, other, npc2], { [key(pc)]: 15, [key(other)]: 15 })
  resolve(pc, f.host)
  assert.deepEqual(f.moves, [
    [pc, npc2],
    [pc, npc],
  ])
  assert.equal(f.calls.filter(x => x === 'network').length, 1)
})
for (const flags of [0, 1, 2, 4])
  test('legacy flags' + flags + ' do not negotiate non-NPC members', () => {
    const a = handle(3),
      b = handle(1),
      f = fixture([a, b], { [key(a)]: 15, [key(b)]: 15 }, flags)
    resolve(a, f.host)
    assert.deepEqual(f.moves, [])
  })
test('legacy bits1+2 skip the list head, rather than skipping the chosen non-NPC representative', () => {
  const a = handle(3),
    b = handle(1),
    c = handle(8),
    f = fixture([a, b, c], { [key(a)]: 15, [key(b)]: 15, [key(c)]: 15 }, 3)
  resolve(a, f.host)
  assert.deepEqual(f.moves, [
    [b, b],
    [b, a],
  ])
})
test('second-pass changes can choose a new member set without reusing first-pass eligibility', () => {
  const a = handle(1),
    b = handle(2),
    c = handle(3),
    f = fixture([a, b, c])
  let pass = 0
  f.host.hasHeader12ZeroGoal = (h: any) => {
    if (key(h) === key(a)) pass++
    return Number(pass === 2 && key(h) === key(a))
  }
  resolve(a, f.host)
  assert.deepEqual(f.moves, [[b, c]])
})
test('reached asynchronous effects and malformed lists/handles reject explicitly', () => {
  const a = handle(1),
    b = handle(2),
    f = fixture([a, b])
  f.host.pleaseMove = () => Promise.resolve()
  assert.throws(() => resolve(a, f.host), /synchronous effect/)
  f.host.pleaseMove = () => ({
    then() {
      throw Error('then must not run')
    },
  })
  assert.throws(() => resolve(a, f.host), /return no result/)
  f.host.pleaseMove = () => 1
  assert.throws(() => resolve(a, f.host), /return no result/)
  for (const rows of [new Array(2), [handle(-1)], [handle(1, 0x100000000)]]) {
    const g = fixture(rows)
    assert.throws(() => resolve(a, g.host), /dense|native integer/)
  }
})
