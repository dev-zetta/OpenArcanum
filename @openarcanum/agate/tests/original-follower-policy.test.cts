// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let policy: Record<string, (...args: any[]) => any>
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: "export * from './server/authority/OriginalFollowerPolicy';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-follower-policy-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  policy = compiled.exports
})

test('original ordinary FOLLOW uses acquisition4/7 versus captured near2/5 and source Chebyshev distance', () => {
  assert.equal(policy.originalFollowerDistance([0, 0], [4, 4]), 4)
  for (const spread of [false, true]) {
    assert.equal(policy.originalFollowerActivationRange(spread), spread ? 7 : 4)
    assert.equal(policy.originalFollowerNearRange(spread), spread ? 5 : 2)
  }
  assert.equal(policy.originalFollowerMode(4, 2), 'walk')
  assert.equal(policy.originalFollowerMode(5, 2), 'run')
  assert.equal(policy.originalFollowerMode(7, 5), 'walk')
  assert.equal(policy.originalFollowerMode(8, 5), 'run')
})

test('source ray quantization keeps exact2:1 ties diagonal and transposes native rotation once', () => {
  for (const [delta, expected] of [
    [
      [2, 1],
      [1, 1],
    ],
    [
      [3, 1],
      [1, 0],
    ],
    [
      [1, 2],
      [1, 1],
    ],
    [
      [1, 3],
      [0, 1],
    ],
    [
      [-2, 1],
      [-1, 1],
    ],
    [
      [-3, 1],
      [-1, 0],
    ],
    [
      [1, -2],
      [1, -1],
    ],
    [
      [1, -3],
      [0, -1],
    ],
    [
      [0, 0],
      [0, 1],
    ],
  ]) {
    assert.deepEqual(policy.originalFollowerDirection([100, 100], [100 + delta[0], 100 + delta[1]]), expected)
  }
  const runtime = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
  ]
  runtime.forEach((direction, index) => assert.equal(policy.originalFollowerRotation(direction), index))
  assert.throws(() => policy.originalFollowerRotation([0, 0]), /direction/)
})

test('explicit SO separation asks for source range+1 along the quantized ray, including identical-location rotation5', () => {
  assert.deepEqual(policy.originalFollowerSeparationTarget([100, 200], [100, 201], 5), [100, 206])
  assert.deepEqual(policy.originalFollowerSeparationTarget([100, 200], [102, 201], 5), [106, 206])
  assert.deepEqual(policy.originalFollowerSeparationTarget([100, 200], [103, 201], 2), [103, 200])
  assert.deepEqual(policy.originalFollowerSeparationTarget([100, 200], [100, 200], 5), [100, 206])
})

test('native Near rejects target blocking and first Wall failure, while non-Wall typed blockers intentionally pass', () => {
  const clear = { targetBlocked: false, cost: 0, blockerPresent: false, blockerType: 0 }
  assert.equal(policy.originalFollowerNear(5, 5, clear), true)
  assert.equal(policy.originalFollowerNear(6, 5, clear), false)
  assert.equal(policy.originalFollowerNear(1, 2, { ...clear, targetBlocked: true }), false)
  assert.equal(policy.originalFollowerNear(1, 2, { ...clear, blockerPresent: true }), false)
  assert.equal(policy.originalFollowerNear(1, 2, { ...clear, cost: 1 }), false)
  for (const type of [1, 4, 16])
    assert.equal(
      policy.originalFollowerNear(1, 2, { ...clear, cost: 50, blockerPresent: true, blockerType: type }),
      true,
    )
})

test('SO compatible-child reuse retains queued SO, active SO, RunNear and MoveNear throughdistance7', () => {
  const state = policy.createOriginalFollowerState()
  assert.equal(policy.originalFollowerReusesSpread(state, 1, '0'), false)
  state.nextRequestId = 2
  state.pending = { requestId: 1, leaderId: '0', eligibleAtMs: 5 }
  assert.equal(policy.originalFollowerReusesSpread(state, 1, '0'), true)
  assert.equal(policy.originalFollowerReusesSpread(state, 1, 'other'), false)
  state.pending = null
  state.active = policy.createOriginalFollowerGoal('spread-out', '0', 1)
  assert.equal(policy.originalFollowerReusesSpread(state, 20, '0'), true)
  state.active = policy.createOriginalFollowerGoal('follow', '0')
  state.active.phase = 'approach'
  state.active.nearRange = 2
  assert.equal(policy.originalFollowerReusesSpread(state, 7, '0'), true)
  assert.equal(policy.originalFollowerReusesSpread(state, 8, '0'), false)
  state.active.requestedMode = 'run'
  assert.equal(policy.originalFollowerReusesSpread(state, 20, '0'), true)
})

test('source scheduler snapshots keep pending requests, captured child ranges, paths and parent retry separate', () => {
  const state = policy.createOriginalFollowerState()
  state.nextRequestId = 2
  state.pending = { requestId: 1, leaderId: '0', eligibleAtMs: 5 }
  const pending = policy.validateOriginalFollowerState(state, 0)
  state.pending.leaderId = 'mutated'
  assert.equal(pending.pending.leaderId, '0')
  const active = policy.createOriginalFollowerState()
  active.nextRequestId = 2
  active.active = policy.createOriginalFollowerGoal('spread-out', '0', 1)
  Object.assign(active.active, {
    phase: 'separate',
    nearRange: 5,
    target: [10, 16],
    path: [
      [10, 11],
      [10, 12],
      [10, 13],
      [10, 14],
      [10, 15],
      [10, 16],
    ],
    pathIndex: 0,
    pathLeader: [10, 10],
    steering: { from: [10, 11], to: [10, 12], direction: 5 },
  })
  const captured = policy.validateOriginalFollowerState(active, 0)
  // A separately cleared social flag cannot rewrite an already captured child.
  assert.equal(policy.originalFollowerNearRange(false), 2)
  assert.equal(captured.active.nearRange, 5)
  const cancelled = policy.cancelOriginalFollowerState(captured)
  assert.equal(cancelled.pending, null)
  assert.equal(cancelled.active, null)
  assert.equal(cancelled.nextRequestId, 2)
  assert.equal(cancelled.lastOutcome, 'cancelled')
  assert.equal(captured.active.nearRange, 5)
  const parent = policy.createOriginalFollowerState()
  parent.active = policy.createOriginalFollowerGoal('follow', '0')
  Object.assign(parent.active, { phase: 'near-wait', nearRange: 2, retryAtMs: 800 })
  assert.equal(policy.validateOriginalFollowerState(parent, 0).active.retryAtMs, 800)
})

test('malformed or contradictory source task snapshots reject without silently repairing state', () => {
  const base = policy.createOriginalFollowerState()
  base.nextRequestId = 2
  base.active = policy.createOriginalFollowerGoal('spread-out', '0', 1)
  Object.assign(base.active, {
    phase: 'separate',
    nearRange: 5,
    target: [10, 16],
    path: [
      [10, 11],
      [10, 12],
      [10, 13],
      [10, 14],
      [10, 15],
      [10, 16],
    ],
    pathIndex: 0,
    pathLeader: [10, 10],
    steering: { from: [10, 11], to: [10, 12], direction: 5 },
  })
  for (const change of [
    (value: any) => (value.extra = true),
    (value: any) => (value.nextRequestId = 1),
    (value: any) => (value.active.nearRange = 3),
    (value: any) => (value.active.target = [10, 17]),
    (value: any) => (value.active.kind = 'follow'),
    (value: any) => (value.active.pathIndex = 1),
    (value: any) => (value.active.path[1] = [12, 12]),
    (value: any) => (value.active.steering.direction = 3),
    (value: any) => (value.active.steering.to = [11, 12]),
    (value: any) => (value.pending = { requestId: 1, leaderId: '0', eligibleAtMs: 5 }),
  ]) {
    const value = structuredClone(base)
    change(value)
    assert.throws(() => policy.validateOriginalFollowerState(value, 0), /original follower/)
  }
  const parent = policy.createOriginalFollowerState()
  parent.active = policy.createOriginalFollowerGoal('follow', '0')
  Object.assign(parent.active, { phase: 'near-wait', nearRange: 2, retryAtMs: 801 })
  assert.throws(() => policy.validateOriginalFollowerState(parent, 0), /active goal/)
})

test('approach checkpoints require their child endpoint inside captured near range around the sampled leader', () => {
  const state = policy.createOriginalFollowerState()
  state.active = policy.createOriginalFollowerGoal('follow', '0')
  Object.assign(state.active, {
    phase: 'approach',
    nearRange: 2,
    path: [
      [10, 15],
      [10, 14],
      [10, 13],
      [10, 12],
    ],
    pathLeader: [10, 10],
  })
  assert.equal(policy.validateOriginalFollowerState(state, 0).active.path.length, 4)
  for (const leader of [
    [10, 9],
    [10, 12],
  ]) {
    const bad = structuredClone(state)
    bad.active.pathLeader = leader
    assert.throws(() => policy.validateOriginalFollowerState(bad, 0), /captured goal/)
  }
})
