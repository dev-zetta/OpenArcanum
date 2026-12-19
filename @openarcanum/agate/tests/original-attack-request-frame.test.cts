// SPDX-License-Identifier: GPL-3.0-or-later
// Owned initialization DATA only, without Source or physical-slot authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalActorGoalData'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const actor = { low: 17, high: 23 },
  target = { low: 41, high: 42 }
test('movement7 and Attack18 inherit native zero frame90 and minus-one frame50 and frame40', () => {
  for (const goal of [7, 18]) {
    const data = api.initializeOriginalActorGoalData(actor, goal),
      frame = api.createOriginalAttackRequestFrame(data)
    const { nativeWords, ...semantic } = frame
    assert.deepEqual(semantic, {
      goal,
      self: actor,
      target: { low: 0, high: 0 },
      block: null,
      scratch: null,
      parent: null,
      word: 0,
      previousWord: -1,
      rangeData: -1,
      hitLocation: 0,
      soundId: 0,
    })
    assert.equal(nativeWords[0x12], 0xffffffff)
    assert.equal(nativeWords[0x1c], 0)
    assert.equal(Object.hasOwn(nativeWords, 39), false, 'uninitialized stack words remain absent')
    assert.equal(Object.isFrozen(nativeWords), true)
    assert.equal(data.knownWords[0x24], 0)
    assert.equal(data.knownWords[0x14], 0xffffffff)
    assert.equal(data.knownWords[0x10], 0xffffffff)
    assert.equal(Object.hasOwn(frame, 'animationAid'), false)
    assert.equal(Object.hasOwn(frame, 'targetTile'), false)
    assert.equal(Object.hasOwn(frame, 'turnDirection'), false)
  }
})
test('frame projection preserves written target and signed sound while leaving unknown native words absent', () => {
  const data = api.patchOriginalAttackGoalSound(
      api.patchOriginalAttackGoalTarget(api.initializeOriginalActorGoalData(actor, 18), target),
      -1,
    ),
    frame = api.createOriginalAttackRequestFrame(data)
  assert.deepEqual(frame.target, target)
  assert.equal(frame.soundId, -1)
  assert.equal(frame.word, 0)
  assert.equal(Object.hasOwn(data.knownWords, 1), false)
  assert.equal(Object.hasOwn(data.knownWords, 39), false)
})
test('request frame rejects cloned DATA, proxies and unadmitted constructors while preserving real turn DATA', () => {
  const data = api.initializeOriginalActorGoalData(actor, 18)
  assert.throws(() => api.createOriginalAttackRequestFrame({ ...data }), /actual initialized/)
  assert.throws(() => api.createOriginalAttackRequestFrame(new Proxy(data, {})), /actual initialized/)
  assert.throws(
    () => api.createOriginalAttackRequestFrame(api.initializeOriginalActorGoalData(actor, 19)),
    /DATA required/,
  )
  const turn = api.createOriginalAttackRequestFrame(api.initializeOriginalActorGoalData(actor, 53))
  assert.equal(turn.goal, 53)
  assert.equal(turn.turnDirection, 0)
  assert.deepEqual(turn.self, actor)
})
test('mutable semantic frames do not change their immutable initialization DATA or other requests', () => {
  const data = api.initializeOriginalActorGoalData(actor, 18),
    first = api.createOriginalAttackRequestFrame(data),
    second = api.createOriginalAttackRequestFrame(data)
  first.word = 9
  first.target = { ...target }
  first.soundId = -1
  assert.equal(second.word, 0)
  assert.deepEqual(second.target, { low: 0, high: 0 })
  assert.equal(second.soundId, 0)
  assert.equal(data.knownWords[0x24], 0)
  assert.equal(data.knownWords[4], 0)
  assert.equal(data.knownWords[38], 0)
  assert.equal(Object.isFrozen(first.self), true)
  assert.equal(Object.isFrozen(first.target), false)
})
test('knockdown62 projects actual initialized null-target frame DATA without inventing ART or an attack victim', () => {
  const data = api.initializeOriginalActorGoalData(actor, 62),
    first = api.createOriginalAttackRequestFrame(data),
    second = api.createOriginalAttackRequestFrame(data)
  assert.equal(first.goal, 62)
  assert.deepEqual(first.self, actor)
  assert.deepEqual(first.target, { low: 0, high: 0 })
  assert.equal(first.block, null)
  assert.equal(first.word, 0)
  assert.equal(first.previousWord, -1)
  assert.equal(first.rangeData, -1)
  assert.equal(first.hitLocation, 0)
  assert.equal(Object.hasOwn(first, 'animationAid'), false)
  assert.equal(Object.hasOwn(first.nativeWords, 39), false)
  first.animationAid = 0x280001c0
  first.goal = 63
  assert.equal(data.goalType, 62)
  assert.equal(second.goal, 62)
  assert.equal(Object.hasOwn(second, 'animationAid'), false)
  assert.throws(() => api.createOriginalAttackRequestFrame({ ...data }), /actual initialized/)
})
test('Walk7 writes only its requested native LOCATION and signed frame40 operand', () => {
  const before = api.initializeOriginalActorGoalData(actor, 7),
    location = { low: 90219, high: 84163 },
    patched = api.patchOriginalMovementGoalRequest(before, location, -23),
    frame = api.createOriginalAttackRequestFrame(patched)
  assert.deepEqual(frame.targetTile, location)
  assert.equal(frame.rangeData, -23)
  assert.deepEqual(frame.target, { low: 0, high: 0 })
  assert.deepEqual(
    Object.keys(patched.knownWords)
      .filter(key => patched.knownWords[key] !== before.knownWords[key])
      .map(Number),
    [12, 13, 16],
  )
  assert.equal(before.knownWords[12], 0)
  assert.equal(before.knownWords[13], 0)
  assert.equal(before.knownWords[16], 0xffffffff)
  assert.equal(Object.hasOwn(frame, 'animationAid'), false)
  assert.equal(Object.hasOwn(frame, 'turnDirection'), false)
  assert.equal(Object.hasOwn(frame.nativeWords, 39), false)
  assert.equal(Object.isFrozen(patched.knownWords), true)
  assert.equal(Object.isFrozen(frame.targetTile), true)
})
test('Run4 writes its destination while preserving initialized minus-one frame40 and unknown words', () => {
  const before = api.initializeOriginalActorGoalData(actor, 4),
    location = { low: 18, high: 27 },
    patched = api.patchOriginalMovementGoalRequest(before, location),
    frame = api.createOriginalAttackRequestFrame(patched)
  assert.deepEqual(frame.targetTile, location)
  assert.equal(frame.rangeData, -1)
  assert.deepEqual(
    Object.keys(patched.knownWords)
      .filter(key => patched.knownWords[key] !== before.knownWords[key])
      .map(Number),
    [12, 13],
  )
  assert.equal(
    Object.hasOwn(api.createOriginalAttackRequestFrame(before), 'targetTile'),
    false,
    'initialization alone does not claim a requested LOCATION',
  )
  assert.equal(Object.hasOwn(frame.nativeWords, 39), false)
  assert.equal(Object.hasOwn(patched.knownWords, 1), false)
})
test('movement request DATA keeps full DWORD locations and signed32 values without converting handles into targets', () => {
  for (const value of [-0x80000000, 0, 0x7fffffff]) {
    const frame = api.createOriginalAttackRequestFrame(
      api.patchOriginalMovementGoalRequest(
        api.initializeOriginalActorGoalData(actor, 7),
        { low: 0xffffffff, high: 0x80000000 },
        value,
      ),
    )
    assert.equal(frame.rangeData, value)
    assert.deepEqual(frame.targetTile, { low: 0xffffffff, high: 0x80000000 })
    assert.deepEqual(frame.target, { low: 0, high: 0 })
    assert.equal(frame.block, null)
  }
})
test('movement DATA refuses forged constructors, malformed LOCATION records and wrong per-goal operands without running accessors', () => {
  const walk = api.initializeOriginalActorGoalData(actor, 7),
    run = api.initializeOriginalActorGoalData(actor, 4),
    location = { low: 18, high: 27 }
  for (const data of [{ ...walk }, new Proxy(walk, {}), api.initializeOriginalActorGoalData(actor, 18)])
    assert.throws(() => api.patchOriginalMovementGoalRequest(data, location, 0), /actual initialized/)
  for (const value of [undefined, null, NaN, Infinity, 1.5, 0x80000000, -0x80000001, {}])
    assert.throws(() => api.patchOriginalMovementGoalRequest(walk, location, value), /signed frame40/)
  for (const value of [0, -1, null, {}])
    assert.throws(() => api.patchOriginalMovementGoalRequest(run, location, value), /untouched Run4/)
  let reads = 0
  const getter = {
      get low() {
        reads++
        return 18
      },
      high: 27,
    },
    proxy = new Proxy(location, {
      get() {
        reads++
        throw Error('unexpected location provider')
      },
    })
  for (const to of [
    getter,
    proxy,
    { low: -1, high: 27 },
    { low: 18, high: 0x100000000 },
    { low: 1.5, high: 27 },
    { low: 18, high: 27, extra: 0 },
  ])
    assert.throws(() => api.patchOriginalMovementGoalRequest(walk, to, 0), /own numeric|handle DATA|native DWORD/)
  assert.equal(reads, 0)
})
test('editing a projected movement frame cannot retarget another request or mutate retained initialized DATA', () => {
  const data = api.patchOriginalMovementGoalRequest(
      api.initializeOriginalActorGoalData(actor, 7),
      { low: 18, high: 27 },
      0,
    ),
    first = api.createOriginalAttackRequestFrame(data),
    second = api.createOriginalAttackRequestFrame(data)
  first.targetTile = { low: 99, high: 88 }
  first.rangeData = 5
  assert.deepEqual(second.targetTile, { low: 18, high: 27 })
  assert.equal(second.rangeData, 0)
  assert.equal(data.knownWords[12], 18)
  assert.equal(data.knownWords[13], 27)
  const changed = api.patchOriginalMovementGoalRequest(data, { low: 19, high: 28 }, -1)
  assert.deepEqual(api.createOriginalAttackRequestFrame(changed).targetTile, { low: 19, high: 28 })
  assert.deepEqual(api.createOriginalAttackRequestFrame(data).targetTile, { low: 18, high: 27 })
})
