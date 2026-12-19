// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      entryPoints: [path.resolve(__dirname, '../src/server/combat/OriginalNpcRelations.ts')],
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
    a = {
      type: 16,
      spell: 0,
      faction: 0,
      social: 5,
      origin: 1,
      leader: null as string | null,
      pcLeader: null as string | null,
    },
    b = { ...a },
    rows: any = { a, b },
    s = { reputation: 0 },
    h = {
      guard: (body: () => unknown) => body(),
      intField: (id: string, key: number) => {
        calls.push(['field', id, key])
        const x = rows[id]
        return x[
          key === 0x14f
            ? 'type'
            : key === 0x14
              ? 'spell'
              : key === 0x124
                ? 'faction'
                : key === 0x123
                  ? 'origin'
                  : 'social'
        ]
      },
      leader: (id: string) => {
        calls.push(['leader', id])
        return rows[id].leader
      },
      pcLeader: (id: string) => {
        calls.push(['pcLeader', id])
        return rows[id].pcLeader
      },
      reputationFaction: (id: string, faction: number) => {
        calls.push(['reputation', id, faction])
        return s.reputation
      },
    }
  return {
    a,
    b,
    s,
    h,
    calls,
    protect: () => api.originalNpcProtection(h, 'a', 'b'),
    allies: () => api.originalNpcAllies(h, 'a', 'b'),
    origin: () => api.originalNpcSameOrigin(h, 'a', 'b'),
  }
}
test('native4AE3A0 protection preserves self4 direct-leader3 and their lazy reads', () => {
  const f = fixture()
  assert.equal(api.originalNpcProtection(f.h, 'a', 'a'), 4)
  assert.equal(f.calls.length, 0)
  f.a.leader = 'b'
  assert.equal(f.protect(), 3)
  assert.deepEqual(f.calls, [['leader', 'a']])
})
test('native4AE3A0 mind control blocks faction and guard protection after the direct-leader check', () => {
  const f = fixture()
  f.a.spell = 0x08000000
  f.a.faction = f.b.faction = 50
  assert.equal(f.protect(), 0)
  assert.deepEqual(f.calls, [
    ['leader', 'a'],
    ['field', 'a', 0x14],
  ])
})
test('native45D110 shared PC leader is tested before direct leaders and faction', () => {
  const f = fixture()
  f.a.pcLeader = f.b.pcLeader = 'pc'
  assert.equal(f.allies(), 1)
  assert.deepEqual(f.calls, [
    ['field', 'a', 0x14f],
    ['field', 'b', 0x14f],
    ['pcLeader', 'a'],
    ['pcLeader', 'b'],
  ])
})
test('native45D110 direct mutual and common NPC leaders establish alliance before faction', () => {
  for (const mode of ['forward', 'reverse', 'common']) {
    const f = fixture()
    if (mode === 'forward') f.a.leader = 'b'
    if (mode === 'reverse') f.b.leader = 'a'
    if (mode === 'common') f.a.leader = f.b.leader = 'leader'
    assert.equal(f.allies(), 1)
    assert.equal(
      f.calls.some(r => r[0] === 'field' && r[2] === 0x124),
      false,
    )
  }
})
test('native45D110 equal nonzero factions establish alliance while zero factions do not', () => {
  const yes = fixture()
  yes.a.faction = yes.b.faction = 50
  assert.equal(yes.allies(), 1)
  const no = fixture()
  no.b.faction = 50
  assert.equal(no.allies(), 0)
  assert.equal(
    no.calls.some(r => r[0] === 'field' && r[1] === 'b' && r[2] === 0x124),
    false,
  )
  const different = fixture()
  different.a.faction = 50
  different.b.faction = 51
  assert.equal(different.allies(), 0)
})
test('native45D110 PC pairs return zero and mixed pairs use PC leadership before reputation', () => {
  const both = fixture()
  both.a.type = both.b.type = 15
  assert.equal(both.allies(), 0)
  assert.equal(both.calls.length, 2)
  for (const pcFirst of [true, false]) {
    const f = fixture()
    ;(pcFirst ? f.a : f.b).type = 15
    ;(pcFirst ? f.b : f.a).pcLeader = pcFirst ? 'a' : 'b'
    assert.equal(f.allies(), 1)
    assert.equal(
      f.calls.some(r => r[0] === 'reputation'),
      false,
    )
  }
})
test('native45D110 mixed-pair reputation uses the actual PC and nonzero NPC faction', () => {
  for (const pcFirst of [true, false]) {
    const f = fixture()
    ;(pcFirst ? f.a : f.b).type = 15
    ;(pcFirst ? f.b : f.a).faction = 50
    f.s.reputation = 1
    assert.equal(f.allies(), 1)
    assert.deepEqual(f.calls.at(-1), ['reputation', pcFirst ? 'a' : 'b', 50])
  }
  const f = fixture()
  f.a.type = 15
  assert.equal(f.allies(), 0)
  assert.equal(
    f.calls.some(r => r[0] === 'reputation'),
    false,
  )
})
test('native45D320 origin requires a nonzero NPC origin and short-circuits zero or non-NPC observer', () => {
  const f = fixture()
  assert.equal(f.origin(), 1)
  f.b.origin = 2
  assert.equal(f.origin(), 0)
  const zero = fixture()
  zero.a.origin = 0
  assert.equal(zero.origin(), 0)
  assert.equal(
    zero.calls.some(r => r[1] === 'b'),
    false,
  )
  const pc = fixture()
  pc.a.type = 15
  assert.equal(pc.origin(), 0)
  assert.deepEqual(pc.calls, [['field', 'a', 0x14f]])
})
test('native4AE3A0 preserves alliance1 ahead of guard-origin2 and class5 gate', () => {
  const ally = fixture()
  ally.a.faction = ally.b.faction = 50
  assert.equal(ally.protect(), 1)
  assert.equal(
    ally.calls.some(r => r[0] === 'field' && r[2] === 0x128),
    false,
  )
  const guard = fixture()
  guard.a.faction = 50
  assert.equal(guard.protect(), 2)
  const neutral = fixture()
  neutral.a.social = 4
  assert.equal(neutral.protect(), 0)
  assert.equal(
    neutral.calls.some(r => r[0] === 'field' && r[2] === 0x123),
    false,
  )
})
test('native relations reject accessor ports and altered or replayed guard results', () => {
  const f = fixture()
  let reads = 0
  Object.defineProperty(f.h, 'leader', {
    get() {
      reads++
      throw Error('supplier')
    },
  })
  assert.throws(f.protect, /synchronous/)
  assert.equal(reads, 0)
  const changed = fixture()
  changed.h.guard = (body: () => unknown) => {
    body()
    return 4
  }
  assert.throws(changed.allies, /guard result/)
  const twice = fixture()
  twice.h.guard = (body: () => unknown) => {
    body()
    return body()
  }
  assert.throws(twice.allies, /guard replay/)
})
test('native relations reject asynchronous and rejected Promise suppliers before later native queries', async () => {
  for (const async of [true, false]) {
    const f = fixture()
    let called = 0
    f.h.leader = (
      async
        ? async () => {
            called++
          }
        : () => Promise.reject(Error('rejected supplier'))
    ) as any
    assert.throws(f.protect, /synchronous|scalar/)
    assert.equal(called, 0)
    assert.equal(f.calls.length, 0)
  }
  await new Promise(resolve => setImmediate(resolve))
})
