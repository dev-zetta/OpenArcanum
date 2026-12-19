// SPDX-License-Identifier: GPL-3.0-or-later
// Synthetic owned clip vectors exercise the source algorithm; no retail clips.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export * from './shared/ai/OriginalLocomotion'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-source-locomotion.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const steps = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
]
function rawProfile(): any {
  const vectors = [
    [0, -6],
    [6, -3],
    [12, 0],
    [6, 3],
    [0, 6],
    [-6, 3],
    [-12, 0],
    [-6, -3],
  ]
  const motions = multiplier =>
    vectors.map(([x, y]) => [1, 2, 1].map(scale => [x * scale * multiplier, y * scale * multiplier]))
  return {
    semantics: 'reviewed-ordinary-critter-v1',
    bodyType: 3,
    speed: 10,
    clips: { walk: { rawFps: 17, motions: motions(1) }, run: { rawFps: 20, motions: motions(2) } },
  }
}
const profile = () => api.validateOriginalLocomotionProfile(rawProfile())
const tile = [10, 10],
  target = direction => [tile[0] + steps[direction][0], tile[1] + steps[direction][1]]
const begin = (gait = 'walk', direction = 0, p = profile(), now = 0) =>
  api.startOriginalLocomotion(api.createOriginalLocomotionState(direction), gait, direction, now, p, target(direction))
function next(state, location, p = profile()) {
  return api.advanceOriginalLocomotionFrame(state, location, state.dueGameMs, p)
}

test('read-only source AID follows accepted Stand Walk Run direction/frame while preserving immutable source selectors', () => {
  const seed = 0x2b981830,
    p = api.validateOriginalLocomotionProfile({ ...rawProfile(), standingAid: seed })
  assert.equal(p.standingAid, seed)
  assert.ok(Object.isFrozen(p))
  for (const gait of [null, 'walk', 'run'])
    for (let direction = 0; direction < 8; direction++) {
      let state = api.createOriginalLocomotionState(direction, [3, -2])
      if (gait !== null) state = begin(gait, direction, p)
      for (let frame = 0; frame < (gait === null ? 1 : 3); frame++) {
        const value = api.originalLocomotionCurrentAid({ ...state, frame }, 0, p)
        assert.equal((value >>> 11) & 7, direction)
        assert.equal((value >>> 14) & 31, frame)
        assert.equal((value >>> 6) & 31, gait === 'walk' ? 1 : gait === 'run' ? 6 : 0)
        assert.equal((value & ~0x7ffc0) >>> 0, (seed & ~0x7ffc0) >>> 0)
      }
    }
  const old = profile()
  assert.equal(api.originalLocomotionCurrentAid(api.createOriginalLocomotionState(), 0, old), null)
})

test('AID projection rejects unsupported source family, armed/animated seeds, body mismatch and unadmitted frames', () => {
  for (const standingAid of [-1, NaN, 2 ** 32, 0xd0100000, 0xc0100000, 0x2b100801, 0x2b100840, 0x2b104800, undefined])
    assert.throws(() => api.validateOriginalLocomotionProfile({ ...rawProfile(), standingAid }), /original locomotion/)
  assert.throws(
    () => api.validateOriginalLocomotionProfile({ ...rawProfile(), standingAid: 0x28100000 }),
    /body mismatch/,
  )
  const p = api.validateOriginalLocomotionProfile({ ...rawProfile(), standingAid: 0x2b100800 }),
    state = begin('walk', 0, p)
  for (const edit of [{ frame: 3 }, { frame: -1 }, { direction: 8 }, { mode: 'other' }, { mode: null, frame: 1 }])
    assert.throws(() => api.originalLocomotionCurrentAid({ ...state, ...edit }, 0, p), /original locomotion/)
  for (const [mode, direction, frame] of [
    ['walk', 0, 32],
    [null, 0, 1],
    ['run', -1, 0],
    ['other', 0, 0],
  ])
    assert.throws(() => api.originalLocomotionFrameAid(0x2b100800, mode, direction, frame), /original locomotion/)
})

test('reviewed profiles copy and freeze eight source rotations while rejecting ambiguous or unreviewed metadata', () => {
  const raw = rawProfile(),
    p = api.validateOriginalLocomotionProfile(raw)
  raw.clips.walk.motions[0][0][1] = -99
  assert.deepEqual(p.clips.walk.motions[0][0], [0, -6])
  assert.equal(Object.isFrozen(p.clips.walk.motions[0][0]), true)
  for (const corrupt of [
    p => {
      delete p.semantics
    },
    p => {
      p.semantics = 'assumed'
    },
    p => {
      p.bodyType = 5
    },
    p => {
      p.speed = 0
    },
    p => {
      p.speed = -1
    },
    p => {
      p.speed = 101
    },
    p => {
      p.speed = 1.5
    },
    p => {
      p.clips.walk.rawFps = 0
    },
    p => {
      p.clips.run.motions.pop()
    },
    p => {
      p.clips.run.motions[1].pop()
    },
    p => {
      p.clips.walk.motions[2][0][0] = NaN
    },
    p => {
      p.spellFlags = 0
    },
  ]) {
    const value = rawProfile()
    corrupt(value)
    assert.throws(() => api.validateOriginalLocomotionProfile(value), /original locomotion/)
  }
})

test('native ordinary speed cadence uses the reviewed source table and integer millisecond clamps', () => {
  const p = rawProfile()
  assert.equal(api.originalLocomotionFrameDurationMs(p, 'walk'), 47)
  assert.equal(api.originalLocomotionFrameDurationMs(p, 'run'), 43)
  p.speed = 8
  assert.equal(api.originalLocomotionFrameDurationMs(p, 'walk'), 58)
  assert.equal(api.originalLocomotionFrameDurationMs(p, 'run'), 50)
  // Direct table arithmetic boundary; effective ordinary profiles clamp to1.
  p.speed = 0
  assert.equal(api.originalLocomotionFrameDurationMs(p, 'walk'), 166)
  assert.equal(api.originalLocomotionFrameDurationMs(p, 'run'), 125)
  p.speed = 30
  assert.equal(api.originalLocomotionFrameDurationMs(p, 'walk'), 33)
  p.speed = 100
  assert.equal(api.originalLocomotionFrameDurationMs(p, 'run'), 33)
  p.speed = 10
  p.bodyType = 1
  assert.equal(api.originalLocomotionFrameDurationMs(p, 'walk'), 40)
  assert.equal(api.originalLocomotionFrameDurationMs(p, 'run'), 37)
})

test('begin schedules immediate frame0 to1 motion and each later deadline uses integer source cadence in game time', () => {
  const p = profile(),
    state = begin('walk', 0, p, 1000),
    before = structuredClone(state)
  assert.equal(state.dueGameMs, 1000)
  assert.equal(state.frame, 0)
  const first = api.advanceOriginalLocomotionFrame(state, tile, 1000, p)
  assert.equal(first.advanced, true)
  assert.equal(first.state.frame, 1)
  assert.deepEqual(first.state.screenOffset, [0, -12])
  assert.equal(first.state.dueGameMs, 1376)
  assert.deepEqual(state, before)
  assert.equal(api.advanceOriginalLocomotionFrame(first.state, tile, 1375, p).advanced, false)
  const second = api.advanceOriginalLocomotionFrame(first.state, tile, 1376, p)
  assert.equal(second.state.frame, 2)
  assert.equal(second.state.dueGameMs, 1752)
})

test('logical crossing precedes center, preserves native remainder and normalizes only while the crossed flag is clear', () => {
  const p = profile()
  let state = begin(),
    location = [...tile],
    crossed = false,
    complete = false,
    count = 0
  for (; count < 10 && !complete; count++) {
    const result = next(state, location, p)
    state = result.state
    location = [...result.location]
    if (result.transitions.length) {
      assert.equal(crossed, false)
      crossed = true
      assert.equal(result.segmentCompleted, false)
      assert.deepEqual(location, [9, 9])
      assert.deepEqual(state.screenOffset, [0, 16])
      assert.equal(state.awaitingCenter, true)
    }
    if (result.segmentCompleted) {
      complete = true
      assert.equal(crossed, true)
      assert.deepEqual(state.screenOffset, [0, -2])
      assert.equal(state.awaitingCenter, false)
      assert.equal(state.segmentTarget, null)
    }
  }
  assert.equal(crossed, true)
  assert.equal(complete, true)
  assert.equal(count, 5)
  assert.deepEqual(location, [9, 9])
  const continued = api.startOriginalLocomotion(state, 'walk', 0, state.dueGameMs, p, [8, 8])
  assert.equal(continued.frame, state.frame)
  assert.equal(continued.dueGameMs, state.dueGameMs)
  assert.deepEqual(continued.screenOffset, [0, -2])
  const turned = api.startOriginalLocomotion(state, 'walk', 2, state.dueGameMs, p, [10, 8])
  assert.deepEqual(turned.screenOffset, [0, 0])
  assert.equal(turned.frame, state.frame)
})

test('all eight directions cross their original packed neighbor and wait for the exact directional center predicate', () => {
  for (let direction = 0; direction < 8; direction++) {
    const p = profile()
    let state = begin('walk', direction, p),
      location = [...tile],
      edges = 0,
      complete = false
    for (let n = 0; n < 20 && !complete; n++) {
      const r = next(state, location, p)
      state = r.state
      location = [...r.location]
      edges += r.transitions.length
      complete = r.segmentCompleted
    }
    assert.deepEqual(location, target(direction), String(direction))
    assert.equal(edges, 1, String(direction))
    assert.equal(complete, true, String(direction))
  }
})

test('negative odd screenX uses arithmetic floor before normalization and an awaiting center never normalizes again', () => {
  const p = profile(),
    state = begin('walk', 7, p)
  const own = { ...state, screenOffset: [-19, -10] },
    result = next(own, tile, p)
  assert.deepEqual(result.location, [9, 10])
  assert.equal(result.state.awaitingCenter, true)
  const awaiting = { ...state, screenOffset: [0, -50], awaitingCenter: true, segmentTarget: [9, 9] },
    noNormalize = next(awaiting, [9, 9], p)
  assert.equal(noNormalize.transitions.length, 0)
  assert.deepEqual(noNormalize.location, [9, 9])
})

test('a partial diagonal crossing clears the center flag and keeps the expected full tile for the next normalization', () => {
  const p = profile(),
    state = { ...begin('walk', 0, p), screenOffset: [20, 0], awaitingCenter: true, segmentTarget: [9, 9] }
  const partial = next(state, [9, 10], p)
  assert.equal(partial.segmentCompleted, false)
  assert.equal(partial.state.awaitingCenter, false)
  assert.deepEqual(partial.state.segmentTarget, [9, 9])
  assert.deepEqual(partial.state.screenOffset, [20, -12])
  assert.deepEqual(partial.transitions, [])
  const crossing = next(partial.state, partial.location, p)
  assert.deepEqual(crossing.location, [9, 9])
  assert.equal(crossing.transitions.length, 1)
  assert.equal(crossing.state.awaitingCenter, true)
  const completed = next(crossing.state, crossing.location, p)
  assert.equal(completed.segmentCompleted, true)
  assert.equal(completed.state.segmentTarget, null)
})

test('checkpoint state retains frame, exact due time, crossed phase and target without sharing mutable buffers', () => {
  const p = profile()
  let state = begin(),
    location = [...tile]
  for (let n = 0; n < 3; n++) {
    const r = next(state, location, p)
    state = r.state
    location = [...r.location]
  }
  const saved = structuredClone(state),
    restored = api.validateOriginalLocomotionState(saved, state.dueGameMs, p)
  assert.equal(restored.awaitingCenter, true)
  assert.deepEqual(restored.segmentTarget, [9, 9])
  assert.deepEqual(next(restored, location, p), next(state, location, p))
  saved.screenOffset[0] = 100
  assert.notEqual(restored.screenOffset[0], 100)
  for (const corrupt of [
    s => {
      s.version = 2
    },
    s => {
      s.frame = 3
    },
    s => {
      s.dueGameMs = null
    },
    s => {
      s.dueGameMs += 100000
    },
    s => {
      s.segmentTarget = null
    },
    s => {
      s.screenOffset = [0.5, 0]
    },
    s => {
      s.direction = 8
    },
  ]) {
    const bad = structuredClone(state)
    corrupt(bad)
    assert.throws(() => api.validateOriginalLocomotionState(bad, state.dueGameMs, p), /locomotion/)
  }
})

test('announced phase uses server game time, pause changes nothing, and stop versus normal finish keep distinct source offsets', () => {
  const p = profile(),
    first = next(begin(), tile, p),
    state = first.state
  const pose = api.originalLocomotionPose(state, 0, p)
  assert.equal(pose.animation.frame, 1)
  assert.equal(pose.animation.frameDurationMs, 47)
  assert.equal(pose.animation.elapsedFrameMs, 0)
  assert.deepEqual(api.originalLocomotionPose(state, 0, p), pose)
  assert.equal(api.originalLocomotionPose(state, 80, p).animation.elapsedFrameMs, 10)
  const stopped = api.stopOriginalLocomotion(state),
    finished = api.finishOriginalLocomotion(state)
  assert.deepEqual(stopped.screenOffset, [0, -12])
  assert.deepEqual(finished.screenOffset, [0, 0])
  assert.equal(stopped.mode, null)
  assert.equal(stopped.dueGameMs, null)
  assert.equal(api.originalLocomotionPose(stopped, 1000, p).animation, null)
})

test('every crossing is an uncommitted candidate; rejected collision can retain the exact prior phase and retry no elapsed motion', () => {
  const p = profile()
  let state = begin(),
    location = [...tile]
  for (let n = 0; n < 2; n++) {
    const r = next(state, location, p)
    state = r.state
    location = [...r.location]
  }
  const before = structuredClone(state),
    candidate = next(state, location, p)
  assert.equal(candidate.transitions.length, 1)
  assert.deepEqual(state, before)
  assert.deepEqual(location, tile)
  const stopped = api.stopOriginalLocomotion(state)
  assert.deepEqual(stopped.screenOffset, before.screenOffset)
  assert.equal(stopped.frame, 0)
  assert.deepEqual(next(state, location, p), candidate)
})
