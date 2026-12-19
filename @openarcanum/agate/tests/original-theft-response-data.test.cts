// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalPartyGroupHost } from '../dist-types/server/authority/OriginalPartyGroup'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: typeof import('../dist-types/server/authority/OriginalActorGoalData') &
  typeof import('../dist-types/server/authority/OriginalPartyGroup') &
  typeof import('../dist-types/server/authority/OriginalAttackGoalRun')
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalActorGoalData';export * from './server/authority/OriginalPartyGroup';export * from './server/authority/OriginalAttackGoalRun';",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as typeof api }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const host = (
  children: Record<string, readonly string[]>,
  pcs: readonly string[] = ['pc'],
): OriginalPartyGroupHost => ({
  guard: body => body(),
  objectType: id => (id === 'pc' || id === 'otherPc' ? 15 : 16),
  pcGroup: () => pcs,
  directFollowers: id => children[id] ?? [],
  effectiveLevel: id => (id === 'pc' ? 1 : 8),
})
test('433440 writes only initialized turn53 DATA+78 and exposes its exact frame direction', () => {
  const initial = api.initializeOriginalActorGoalData({ low: 17, high: 2 }, 53),
    before = JSON.stringify(initial.knownWords)
  const data = api.patchOriginalTurnGoalDirection(initial, 5),
    frame = api.createOriginalAttackRequestFrame(data)
  assert.equal(JSON.stringify(initial.knownWords), before)
  assert.equal(data.knownWords[30], 5)
  assert.equal(frame.goal, 53)
  assert.equal(frame.turnDirection, 5)
  assert.deepEqual(frame.self, { low: 17, high: 2 })
  assert.deepEqual(frame.target, { low: 0, high: 0 })
  assert.equal(Object.hasOwn(data.knownWords, 31), false)
  const state = api.createOriginalAttackGoalRun('guard', frame, 123, 30)
  assert.equal(state.frames[0].turnDirection, 5)
  assert.equal(state.dueNative, 128)
  assert.equal(state.flags, 1)
  assert.equal(api.readOriginalAttackGoalState(state).frames[0].goal, 53)
  assert.throws(
    () => api.patchOriginalTurnGoalDirection(api.initializeOriginalActorGoalData({ low: 1, high: 2 }, 18), 5),
    /turn53/,
  )
  for (const value of [-1, 8, 1.5, NaN])
    assert.throws(() => api.patchOriginalTurnGoalDirection(initial, value), /direction/)
})
test('441260 appends each original direct prefix then recursive descendants in original order', () => {
  const h = host({ pc: ['a', 'b'], a: ['x', 'y'], x: ['z'], b: ['c'] })
  assert.deepEqual(api.readOriginalRecursiveFollowers(h, 'pc'), ['a', 'b', 'x', 'y', 'z', 'c'])
  assert.deepEqual(api.readOriginalCombatGroup(h, 'pc'), ['pc', 'a', 'b', 'x', 'y', 'z', 'c'])
})
test('4413E0 captures all PC roots before their follower lists and retains duplicates', () => {
  const h = host({ pc: ['a'], otherPc: ['b', 'a'] }, ['pc', 'otherPc'])
  assert.deepEqual(api.readOriginalCombatGroup(h, 'pc'), ['pc', 'otherPc', 'a', 'b', 'a'])
  h.pcGroup = () => {
    throw new Error('NPC must not enumerate PCs')
  }
  h.directFollowers = () => {
    throw new Error('NPC group must not enumerate followers')
  }
  assert.deepEqual(api.readOriginalCombatGroup(h, 'a'), ['a'])
})
test('4AE0A0 includes the leader and every recursive follower in signed level accumulation', () => {
  const h = host({ pc: ['a'], a: ['b'] })
  assert.deepEqual(api.readOriginalLeaderGroupStrength(h, 'pc'), { strength: 3, level: 17 })
  h.effectiveLevel = id => (id === 'pc' ? 0x7fffffff : 1)
  assert.deepEqual(api.readOriginalLeaderGroupStrength(h, 'pc'), { strength: 3, level: -2147483647 })
  h.effectiveLevel = () => NaN
  assert.throws(() => api.readOriginalLeaderGroupStrength(h, 'pc'), /signed effective level/)
})
test('party list accessors holes cycles and replayed guards fail without invoking list getters', () => {
  const h = host({ pc: ['a'], a: ['pc'] })
  assert.throws(() => api.readOriginalRecursiveFollowers(h, 'pc'), /cyclic/)
  h.directFollowers = () => Array(1) as string[]
  assert.throws(() => api.readOriginalRecursiveFollowers(h, 'pc'), /dense own/)
  let reads = 0
  const rows: string[] = []
  Object.defineProperty(rows, 0, {
    get() {
      reads++
      return 'a'
    },
  })
  h.directFollowers = () => rows
  assert.throws(() => api.readOriginalRecursiveFollowers(h, 'pc'), /DATA/)
  assert.equal(reads, 0)
  h.directFollowers = () => []
  h.guard = body => {
    body()
    return body()
  }
  assert.throws(() => api.readOriginalCombatGroup(h, 'pc'), /replay/)
})
test('swallowed party provider faults remain faults and preserve thrown undefined', () => {
  const h = host({})
  h.directFollowers = () => {
    throw undefined
  }
  h.guard = body => {
    try {
      return body()
    } catch {
      return [] as never
    }
  }
  let thrown = false
  try {
    api.readOriginalRecursiveFollowers(h, 'pc')
  } catch (error) {
    thrown = true
    assert.equal(error, undefined)
  }
  assert.equal(thrown, true)
})
