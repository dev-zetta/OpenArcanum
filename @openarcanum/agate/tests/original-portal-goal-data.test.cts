// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: typeof import('../dist-types/server/authority/OriginalActorGoalData') &
  typeof import('../dist-types/server/authority/OriginalAttackGoalRun')
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalActorGoalData';export * from './server/authority/OriginalAttackGoalRun';",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as typeof api }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const actor = { low: 17, high: 2 },
  door = { low: 21, high: 3 },
  nullHandle = { low: 0, high: 0 }
test('Portal4246E0 copies the current frame range and then overwrites artwork and parent only', () => {
  const frame = api.createOriginalAttackRequestFrame(api.initializeOriginalActorGoalData(actor, 4))
  frame.goal = 12
  frame.target = { low: 7, high: 8 }
  frame.block = door
  frame.scratch = { low: 9, high: 10 }
  frame.parent = { low: 50, high: 51 }
  frame.word = 0x80000001
  frame.previousWord = -3
  frame.rangeData = 37
  frame.hitLocation = 8
  frame.soundId = 19
  frame.turnDirection = 6
  frame.targetTile = { low: 90, high: 91 }
  frame.nativeWords = Object.freeze({ ...frame.nativeWords, 17: 0xfedcba98, 43: 0x12345678 })
  const before = structuredClone(frame),
    data = api.initializeOriginalPortalGoalFromFrame(door, 70, frame, 0x32500000),
    w = data.knownWords
  assert.deepEqual(frame, before)
  assert.deepEqual(data.self, door)
  assert.equal(w[0], 70)
  assert.equal(w[2], door.low)
  assert.equal(w[3], door.high)
  assert.deepEqual([w[4], w[5], w[6], w[7], w[8], w[9], w[10], w[11]], [7, 8, 21, 3, 9, 10, 17, 2])
  assert.deepEqual(
    [w[12], w[13], w[16], w[17], w[18], w[20], w[30], w[34], w[36], w[38], w[43]],
    [90, 91, 37, 0xfedcba98, 0x32500000, 0xfffffffd, 6, 8, 0x80000001, 19, 0x12345678],
  )
  assert.equal(Object.hasOwn(w, 19), false, 'unknown native padding is not zero-filled')
  assert.equal(w[42], 0xffffffff, 'initializer sentinel copied from its actual parent')
  const portal = api.createOriginalAttackRequestFrame(data)
  assert.equal(portal.goal, 70)
  assert.equal(portal.animationAid, 0x32500000)
  assert.deepEqual(portal.parent, actor)
})
test('current frame DWORDs survive numeric continuation copies while semantic writes override entry values', () => {
  const frame = api.createOriginalAttackRequestFrame(api.initializeOriginalActorGoalData(actor, 4)),
    initial = api.createOriginalAttackGoalRun('owned:actor', frame, 0, 37)
  const saved = api.readOriginalAttackGoalState(structuredClone(initial)),
    current = structuredClone(saved.frames[0]!)
  current.word = 0x1234
  current.previousWord = -1
  const data = api.initializeOriginalPortalGoalFromFrame(door, 71, current, 0x32500005)
  assert.equal(data.knownWords[36], 0x1234)
  assert.equal(data.knownWords[20], 0xffffffff)
  assert.equal(data.knownWords[18], 0x32500005)
  assert.deepEqual(data.self, door)
  assert.equal(saved.frames[0]!.nativeWords?.[36], 0)
})
test('Portal frame copy refuses missing metadata and unsafe inputs without granting execution or reading suppliers', () => {
  const frame = api.createOriginalAttackRequestFrame(api.initializeOriginalActorGoalData(actor, 4)),
    bare = { ...frame }
  delete bare.nativeWords
  assert.throws(
    () => api.initializeOriginalPortalGoalFromFrame(door, 70, bare, 0x32500000),
    /initialized current-frame DATA/,
  )
  let reads = 0
  const poison = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('foreign supplier')
      },
      getPrototypeOf() {
        reads++
        throw Error('foreign supplier')
      },
    },
  )
  assert.throws(() => api.initializeOriginalPortalGoalFromFrame(door, 70, poison as typeof frame, 0x32500000))
  assert.equal(reads, 0)
  const invalid = { ...frame, nativeWords: { ...frame.nativeWords, 44: 1 } }
  assert.throws(() => api.initializeOriginalPortalGoalFromFrame(door, 70, invalid, 0x32500000), /offset4..43/)
  assert.deepEqual(
    api.initializeOriginalPortalGoalFromFrame(door, 71, { ...frame, target: nullHandle }, 0x32500000).knownWords[4],
    0,
  )
})
