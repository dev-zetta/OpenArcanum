// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: typeof import('../src/server/authority/OriginalActorAnimationPose')
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      entryPoints: [path.resolve(__dirname, '../src/server/authority/OriginalActorAnimationPose.ts')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const word = () => ({ actorId: 'source/npc.json', contentIdentity: 'content', currentAid: 0xd0300001, revision: 3 })
const shared = (actors: unknown[]) => ({ version: 1, profile: 'original-actor-animation-shared-v1', actors, cells: [] })
test('actor pose checkpoints distinguish Source enrollment offsets from explicit saved zero and preserve signed coordinates', () => {
  const initial = api.readOriginalActorAnimationWord(word())
  assert.equal(Object.hasOwn(initial, 'screenOffset'), false)
  const offset = [-0x80000000, 0x7fffffff],
    saved = api.readOriginalActorAnimationWord({ ...word(), screenOffset: offset })
  offset[0] = 0
  assert.deepEqual(saved.screenOffset, [-0x80000000, 0x7fffffff])
  assert.equal(Object.isFrozen(saved.screenOffset), true)
  assert.deepEqual(
    api.readOriginalActorAnimationCheckpointWords(shared([{ ...word(), screenOffset: [0, 0] }]))[0]!.screenOffset,
    [0, 0],
  )
  const standalone = {
    version: 1,
    profile: 'original-actor-animation-v1',
    clockNative: 0,
    pumpRemainder: 0,
    nextSlot: 0,
    nextSerial: 0,
    actors: [saved],
    slots: [],
  }
  assert.deepEqual(api.readOriginalActorAnimationCheckpointWords(standalone), [saved])
})
test('actor pose checkpoint reads refuse accessors proxies sparse offsets and out of range values without invoking suppliers', () => {
  let touched = 0
  const getter = { ...word() }
  Object.defineProperty(getter, 'screenOffset', {
    enumerable: true,
    get() {
      touched++
      return [0, 0]
    },
  })
  assert.throws(() => api.readOriginalActorAnimationWord(getter), /saved pose DATA/)
  assert.throws(
    () =>
      api.readOriginalActorAnimationWord(
        new Proxy(word(), {
          ownKeys() {
            touched++
            return []
          },
        }),
      ),
    /saved pose DATA/,
  )
  const accessor = [0, 0]
  Object.defineProperty(accessor, '1', {
    get() {
      touched++
      return 0
    },
  })
  for (const screenOffset of [
    [0],
    new Array(2),
    [0, 0, 0],
    [0, 0x80000000],
    [-0x80000001, 0],
    [0, NaN],
    [0, 0.5],
    accessor,
  ])
    assert.throws(() => api.readOriginalActorAnimationWord({ ...word(), screenOffset }), /saved pose DATA/)
  assert.equal(touched, 0)
})
test('actor pose checkpoint placements reject duplicate actors foreign fields and malformed identity before restore', () => {
  assert.throws(() => api.readOriginalActorAnimationCheckpointWords(shared([word(), word()])), /saved pose DATA/)
  for (const row of [
    { ...word(), revision: -1 },
    { ...word(), currentAid: 0x100000000 },
    { ...word(), actorId: '' },
    { ...word(), foreign: true },
  ])
    assert.throws(() => api.readOriginalActorAnimationCheckpointWords(shared([row])), /saved pose DATA/)
  let touched = 0
  const actors: any[] = []
  Object.defineProperty(actors, '0', {
    get() {
      touched++
      return word()
    },
  })
  assert.throws(() => api.readOriginalActorAnimationCheckpointWords(shared(actors)), /saved pose DATA/)
  assert.equal(touched, 0)
})
function turnCell(active = true, process: unknown = null) {
  return {
    slot: 0,
    generation: 1,
    allocationSerial: 1,
    localGeneration: 1,
    pump: {},
    state: {
      actorId: 'source/npc.json',
      active,
      flags: 1,
      currentState: 0,
      frames: [],
      path: {},
      extraTarget: null,
      frameIntervalMs: 0,
      dueAnimationMs: 5,
      process,
    },
  }
}
test('cross-owner checkpoint observations include live and unfinished turn subjects but omit dormant caches', () => {
  const image = { ...shared([word()]), cells: [turnCell()] }
  assert.deepEqual([...api.readOriginalActorAnimationCheckpointActiveSubjects(image)], ['source/npc.json'])
  assert.deepEqual(
    [...api.readOriginalActorAnimationCheckpointActiveSubjects({ ...image, cells: [turnCell(false)] })],
    [],
  )
  assert.deepEqual(
    [
      ...api.readOriginalActorAnimationCheckpointActiveSubjects({
        ...image,
        cells: [turnCell(false, { phase: 'finish' })],
      }),
    ],
    ['source/npc.json'],
  )
  const legacy = {
    version: 1,
    profile: 'original-actor-animation-v1',
    clockNative: 0,
    pumpRemainder: 0,
    nextSlot: 1,
    nextSerial: 2,
    actors: [word()],
    slots: [{ slot: 0, generation: 1, serial: 1, state: turnCell().state, pump: {} }],
  }
  assert.deepEqual([...api.readOriginalActorAnimationCheckpointActiveSubjects(legacy)], ['source/npc.json'])
})
test('active turn subject reads refuse getters, sparse cells and counterfeit state before supplier execution', () => {
  let touched = 0
  const image = { ...shared([word()]), cells: [turnCell()] },
    accessor = turnCell()
  Object.defineProperty(accessor.state, 'active', {
    enumerable: true,
    get() {
      touched++
      return true
    },
  })
  for (const cells of [
    [accessor],
    new Array(1),
    [
      new Proxy(turnCell(), {
        ownKeys() {
          touched++
          return []
        },
      }),
    ],
    Object.assign([turnCell()], { extra: 1 }),
    [{ ...turnCell(), state: { ...turnCell().state, active: 1 } }],
  ]) {
    assert.throws(() => api.readOriginalActorAnimationCheckpointActiveSubjects({ ...image, cells }), /saved pose DATA/)
  }
  assert.equal(touched, 0)
})
export type {}
