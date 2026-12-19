// SPDX-License-Identifier: GPL-3.0-or-later
// Owned scalar model and actual ScriptEngine participant lifecycle only.
// No Source, presentation clock, renderer/font, audience or facing grant.
import type {
  OriginalTextBubbleObject,
  OriginalTextBubblePose,
  OriginalTextBubbleRect,
  OriginalTextBubbleState,
  OriginalTextBubbleView,
} from '../src/shared/scripting/OriginalTextBubble'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/shared/scripting/OriginalTextBubble') & {
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
}
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './shared/scripting/OriginalTextBubble';export {default as Engine} from './shared/scripting/ScriptEngine';",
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const object = (low: number, high = 0): OriginalTextBubbleObject => ({ low, high })
const pose: OriginalTextBubblePose = { location: { low: 0, high: 0 }, offset: [0, 0] }
const content: OriginalTextBubbleRect = { x: 7, y: 9, width: 101, height: 31 }
function view(
  x = 400,
  y = 240,
  bounds: OriginalTextBubbleRect = { x: 0, y: 0, width: 800, height: 600 },
): OriginalTextBubbleView {
  return { projection: 'isometric', origin: [BigInt(x), BigInt(y - 20)], bounds }
}
const poses = () => Array.from({ length: 8 }, () => pose)
function show(state: OriginalTextBubbleState, id: number, now = 100, high = 0) {
  return api.showOriginalTextBubble(state, { object: object(id, high), now, content, pose, replacedPose: pose }, view())
}
function full(timestamps: readonly number[] = Array.from({ length: 8 }, (_, i) => i + 1)) {
  let state = api.createOriginalTextBubbleState()
  for (let index = 7; index >= 0; index--) state = show(state, index + 1, timestamps[index]!).state
  return state
}
const kinds = (result: { effects: readonly { kind: string }[] }) => result.effects.map(effect => effect.kind)
const rectangle = (value: OriginalTextBubbleRect) => [value.x, value.y, value.width, value.height]

test('fresh native pool uses eight slots, highest-free order, exact RGB, and immutable candidate state', () => {
  let state = api.createOriginalTextBubbleState()
  const original = state,
    indices: number[] = []
  assert.equal(state.defaultDurationMs, 6000)
  assert.equal(state.slots.length, 8)
  assert.deepEqual(
    state.slots.map(slot => [slot.flags, slot.object.low, slot.object.high]),
    Array.from({ length: 8 }, () => [0, 0, 0]),
  )
  assert.deepEqual(api.ORIGINAL_TEXT_BUBBLE_RGB, [
    [255, 255, 255],
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 255],
  ])
  for (let id = 1; id <= 8; id++) {
    const next = show(state, id)
    indices.push(next.index!)
    state = next.state
    assert.deepEqual(kinds(next), ['content', 'objectFlag', 'invalidate'])
  }
  assert.deepEqual(indices, [7, 6, 5, 4, 3, 2, 1, 0])
  assert.equal(
    original.slots.every(slot => slot.flags === 0),
    true,
  )
  assert.equal(
    Object.isFrozen(state) &&
      Object.isFrozen(state.slots) &&
      state.slots.every(slot => Object.isFrozen(slot) && Object.isFrozen(slot.content) && Object.isFrozen(slot.object)),
    true,
  )
})

test('same actor takes precedence over free slots, clears before new content, and matches both handle halves', () => {
  const first = show(api.createOriginalTextBubbleState(), 1, 10),
    again = api.showOriginalTextBubble(
      first.state,
      { object: object(1), now: 20, content: { x: 99, y: 88, width: 51, height: 11 }, pose },
      view(),
    )
  assert.equal(again.index, 7)
  assert.deepEqual(kinds(again), ['invalidate', 'objectFlag', 'content', 'objectFlag', 'invalidate'])
  assert.deepEqual(
    again.effects.filter(e => e.kind === 'objectFlag').map(e => [e.object.low, e.object.high, e.set]),
    [
      [1, 0, false],
      [1, 0, true],
    ],
  )
  assert.deepEqual(
    again.effects.filter(e => e.kind === 'invalidate').map(e => rectangle(e.rect)),
    [
      [350, 109, 101, 31],
      [375, 129, 51, 11],
    ],
  )
  assert.deepEqual(
    [again.state.slots[7]!.timestamp, again.state.slots[7]!.durationMs, again.state.slots[7]!.flags],
    [20, 6000, 1],
  )
  assert.equal(show(again.state, 1, 21, 1).index, 6, 'equal low word with different high word is another actor')
  assert.equal(first.state.slots[7]!.timestamp, 10)
})

test('replacement preserves unsigned timestamps, strict ties, and the native permanent-first-victim asymmetry', () => {
  let state = full([10, 10, 9, 5, 3, 3, 0xfffffff0, 20])
  for (const index of [0, 3]) state = api.setOriginalTextBubbleDuration(state, object(index + 1), -2, NaN).state
  assert.equal(api.selectOriginalTextBubbleSlot(state, object(99)), 4, 'later timestamp tie at5 does not replace4')
  assert.equal(api.selectOriginalTextBubbleSlot(state, object(7)), 6, 'matching actor bypasses replacement')
  state = full([0xfffffff0, 0x80000000, 1, 2, 3, 4, 5, 6])
  assert.equal(
    api.selectOriginalTextBubbleSlot(state, object(99)),
    2,
    'unsigned ordering must not select negative signed word',
  )
  state = full()
  for (let id = 1; id <= 8; id++) state = api.setOriginalTextBubbleDuration(state, object(id), -2, 0).state
  const next = show(state, 99, 99)
  assert.equal(next.index, 0, 'all permanent still evicts first active')
  assert.deepEqual(
    next.effects.filter(e => e.kind === 'objectFlag').map(e => [e.object.low, e.set]),
    [
      [1, false],
      [99, true],
    ],
  )
  assert.equal(next.state.slots[0]!.flags, 1)
  assert.equal(next.state.slots[1]!.flags, 3)
  state = api.setOriginalTextBubbleDuration(full(), object(1), -2, 0).state
  assert.equal(
    api.selectOriginalTextBubbleSlot(state, object(99)),
    0,
    'a permanent initial victim survives comparisons against later newer slots',
  )
})

test('duration -2 pins without resetting time, other negatives restore default, and multiplication wraps signed32', () => {
  const initial = show(api.createOriginalTextBubbleState(), 1, 10).state
  const pinned = api.setOriginalTextBubbleDuration(initial, object(1), -2, NaN)
  assert.deepEqual(
    [pinned.state.slots[7]!.flags, pinned.state.slots[7]!.timestamp, pinned.state.slots[7]!.durationMs],
    [3, 10, 6000],
  )
  assert.deepEqual(api.expireOriginalTextBubbles(pinned.state, 0x80000000, [], view()).effects, [])
  const reset = api.setOriginalTextBubbleDuration(pinned.state, object(1), -3, 20).state
  assert.deepEqual([reset.slots[7]!.flags, reset.slots[7]!.timestamp, reset.slots[7]!.durationMs], [1, 20, 6000])
  const wrapped = api.setOriginalTextBubbleDuration(reset, object(1), 0x7fffffff, 30).state
  assert.equal(wrapped.slots[7]!.durationMs, -1000)
  assert.equal(
    api.expireOriginalTextBubbles(wrapped, 30, poses(), view()).state.slots[7]!.flags,
    0,
    'negative wrapped duration expires even at elapsed0',
  )
  const zero = api.setOriginalTextBubbleDuration(initial, object(1), 0, 40).state
  assert.equal(api.expireOriginalTextBubbles(zero, 40, poses(), view()).state.slots[7]!.flags, 1)
  assert.equal(api.expireOriginalTextBubbles(zero, 41, poses(), view()).state.slots[7]!.flags, 0)
})

test('setting callback retains native thousandfold existing-duration bug without changing timestamps or permanent slots', () => {
  let state = show(show(api.createOriginalTextBubbleState(), 1, 10).state, 2, 20).state
  state = api.setOriginalTextBubbleDuration(state, object(1), -2, 999).state
  const changed = api.configureOriginalTextBubbleDuration(state, 2).state
  assert.equal(changed.defaultDurationMs, 2000)
  assert.deepEqual([changed.slots[6]!.durationMs, changed.slots[6]!.timestamp], [2000000, 20])
  assert.deepEqual([changed.slots[7]!.durationMs, changed.slots[7]!.timestamp, changed.slots[7]!.flags], [6000, 10, 3])
  assert.equal(show(changed, 3, 30).state.slots[5]!.durationMs, 2000)
  const unpinned = api.setOriginalTextBubbleDuration(changed, object(1), -1, 40).state
  assert.deepEqual([unpinned.slots[7]!.durationMs, unpinned.slots[7]!.timestamp], [2000, 40])
  const wrapped = api.configureOriginalTextBubbleDuration(changed, 0x7fffffff).state
  assert.equal(wrapped.defaultDurationMs, -1000)
  assert.equal(wrapped.slots[6]!.durationMs, -1000000)
})

test('strict expiry uses saturating wrapped elapsed, ascending slots, duplicate invalidations and stale cleared cells', () => {
  for (const [prior, now, elapsed] of [
    [10, 10, 0],
    [10, 11, 1],
    [0xffffffff, 0, 1],
    [0xfffffff0, 0x10, 32],
    [0, 0x80000000, 0x7fffffff],
    [100, 99, 0x7fffffff],
  ])
    assert.equal(api.originalTextBubbleElapsed(prior!, now!), elapsed)
  let state = show(show(api.createOriginalTextBubbleState(), 1, 100).state, 2, 100).state
  for (const id of [1, 2]) state = api.setOriginalTextBubbleDuration(state, object(id), 1, 100).state
  assert.deepEqual(api.expireOriginalTextBubbles(state, 1100, poses(), view()).effects, [])
  const expired = api.expireOriginalTextBubbles(state, 1101, poses(), view())
  assert.deepEqual(kinds(expired), ['invalidate', 'invalidate', 'objectFlag', 'invalidate', 'invalidate', 'objectFlag'])
  assert.deepEqual(
    expired.effects.filter(e => e.kind === 'objectFlag').map(e => [e.object.low, e.set]),
    [
      [2, false],
      [1, false],
    ],
  )
  for (const index of [6, 7])
    assert.deepEqual(
      [
        expired.state.slots[index]!.flags,
        expired.state.slots[index]!.object.low,
        expired.state.slots[index]!.timestamp,
        expired.state.slots[index]!.durationMs,
        expired.state.slots[index]!.position,
      ],
      [0, 0, 100, 1000, 0],
    )
  assert.deepEqual(rectangle(expired.state.slots[7]!.content), [7, 9, 101, 31])
  assert.deepEqual(
    expired.effects.filter(e => e.kind === 'invalidate').map(e => rectangle(e.rect)),
    Array.from({ length: 4 }, () => [350, 109, 101, 31]),
  )
})

test('all eight offsets use measured dimensions with truncation toward zero and signed32 placement wrap', () => {
  const expected = [
    [350, 109],
    [440, 170],
    [480, 225],
    [440, 275],
    [350, 250],
    [259, 275],
    [219, 225],
    [259, 170],
  ]
  for (let position = 0; position < 8; position++)
    assert.deepEqual(rectangle(api.originalTextBubblePlacement(content, position, pose, view()).rect), [
      ...expected[position]!,
      101,
      31,
    ])
  const negative = { x: 0, y: 0, width: -5, height: -3 }
  assert.deepEqual(rectangle(api.originalTextBubblePlacement(negative, 0, pose, view()).rect), [402, 143, -5, -3])
  assert.deepEqual(rectangle(api.originalTextBubblePlacement(negative, 1, pose, view()).rect), [440, 186, -5, -3])
  assert.deepEqual(
    rectangle(api.originalTextBubblePlacement(content, 2, pose, view(0x7fffffff, 240)).rect),
    [-2147483569, 225, 101, 31],
  )
})

test('fixed nine-cell priorities, alternative fit, fallback top and persistent positions ignore later viewport changes', () => {
  const expected = [
    [0, 7, 6, 5, 4, 1, 2, 3],
    [0, 1, 7, 2, 6, 3, 5, 4],
    [0, 1, 2, 3, 4, 7, 6, 5],
    [7, 6, 5, 0, 4, 1, 3, 2],
    [0, 1, 2, 3, 4, 5, 6, 7],
    [1, 2, 3, 0, 4, 7, 5, 6],
    [7, 6, 5, 4, 3, 2, 1, 0],
    [4, 3, 5, 2, 6, 1, 7, 0],
    [1, 2, 3, 4, 5, 6, 7, 0],
  ]
  assert.deepEqual(api.ORIGINAL_TEXT_BUBBLE_PLACEMENT, expected)
  const wide = { x: -10000, y: -10000, width: 20000, height: 20000 }
  for (const [y, row] of [
    [189, 0],
    [190, 1],
    [289, 1],
    [290, 2],
  ] as const)
    for (const [x, column] of [
      [379, 0],
      [380, 1],
      [419, 1],
      [420, 2],
    ] as const)
      assert.equal(
        api.originalTextBubblePlacement(content, -1, pose, view(x, y, wide)).position,
        expected[row * 3 + column]![0],
      )
  const edge = api.originalTextBubblePlacement(content, -1, pose, view(20, 20))
  assert.equal(edge.position, 2)
  assert.deepEqual(rectangle(edge.rect), [100, 5, 101, 31])
  const noFit = api.originalTextBubblePlacement(content, -1, pose, view(20, 20, { x: 0, y: 0, width: 1, height: 1 }))
  assert.equal(noFit.position, 0)
  assert.deepEqual(rectangle(noFit.rect), [-30, -111, 101, 31])
  const persisted = api.originalTextBubblePlacement(
    content,
    edge.position,
    pose,
    view(400, 240, { x: 0, y: 0, width: 1, height: 1 }),
  )
  assert.equal(persisted.position, 2)
  assert.deepEqual(rectangle(persisted.rect), [480, 225, 101, 31])
})

test('anchor reads only tile plus scalar offset, wraps offset before sign extension and clips full64 coordinates', () => {
  const actual: OriginalTextBubblePose = { location: { low: 5, high: 7 }, offset: [3, -4] }
  assert.deepEqual(
    api.originalTextBubbleAnchor(actual, { projection: 'isometric', origin: [100n, 200n], bounds: view().bounds }),
    [183, 456],
  )
  const wrapped: OriginalTextBubblePose = { location: { low: 0, high: 0 }, offset: [0x7fffffff, 0x7fffffff] }
  assert.deepEqual(
    api.originalTextBubbleAnchor(wrapped, { projection: 'isometric', origin: [40n, 0n], bounds: view().bounds }),
    [-2147483609, -2147483629],
  )
  assert.deepEqual(api.originalTextBubbleAnchor(pose, view(0x7fffffff, 0x7fffffff)), [0x7fffffff, 0x7fffffff])
  assert.equal(api.originalTextBubbleAnchor(pose, view(0x80000000, 240)), null)
  const outside = { ...view(), origin: [0x100000000n, 220n] as const },
    clipped = api.originalTextBubblePlacement(content, -1, pose, outside)
  assert.equal(clipped.position, -1)
  assert.deepEqual(rectangle(clipped.rect), [0, 0, 0, 0])
  assert.equal(api.originalTextBubblePlacement(content, 6, pose, outside).position, 6)
  assert.throws(
    () => api.originalTextBubbleAnchor(pose, { ...view(), projection: 'scaled' } as unknown as OriginalTextBubbleView),
    { code: 'UNSUPPORTED_ORIGINAL_TEXT_BUBBLE' },
  )
})

test('movement invalidates the old/new native rectangles once as a union intent without moving the actor or rerolling placement', () => {
  const state = show(api.createOriginalTextBubbleState(), 1).state,
    future: OriginalTextBubblePose = { location: { low: 0, high: 0 }, offset: [40, 20] },
    moved = api.moveOriginalTextBubble(state, object(1), pose, future, view())
  assert.deepEqual(kinds(moved), ['invalidateUnion'])
  const effect = moved.effects[0]!
  assert.equal(effect.kind, 'invalidateUnion')
  if (effect.kind === 'invalidateUnion') {
    assert.deepEqual(rectangle(effect.before), [350, 109, 101, 31])
    assert.deepEqual(rectangle(effect.after), [390, 129, 101, 31])
  }
  assert.equal(moved.state.slots[7]!.position, 0)
  assert.equal(state.slots[7]!.position, 0)
  assert.deepEqual(pose.offset, [0, 0])
  assert.deepEqual(future.offset, [40, 20])
  assert.deepEqual(api.moveOriginalTextBubble(state, object(99), pose, future, view()).effects, [])
  const clipped = api.moveOriginalTextBubble(state, object(1), pose, future, {
    ...view(),
    origin: [0x100000000n, 220n],
  })
  assert.equal(clipped.state.slots[7]!.position, 0)
})

test('clear-without-slot still clears Base13 bit8, replacement requires actual old pose, and inputs do not become writes', () => {
  const state = show(api.createOriginalTextBubbleState(), 1).state,
    cleared = api.clearOriginalTextBubble(state, object(99), null, view())
  assert.equal(cleared.state === state, true)
  assert.deepEqual(cleared.effects, [{ kind: 'objectFlag', object: { low: 99, high: 0 }, mask: 8, set: false }])
  const crowded = full()
  assert.throws(
    () => api.showOriginalTextBubble(crowded, { object: object(99), now: 100, content, pose }, view()),
    /replaced actor current pose/,
  )
  assert.equal(
    crowded.slots.every(slot => slot.flags === 1),
    true,
  )
  const clearedActive = api.clearOriginalTextBubble(state, object(1), pose, view())
  assert.deepEqual(kinds(clearedActive), ['invalidate', 'objectFlag'])
  assert.equal(state.slots[7]!.flags, 1)
})

test('native speech callback composes clear then show then duration, so highest-free can differ from direct same-actor replacement', () => {
  let state = show(show(api.createOriginalTextBubbleState(), 1, 10).state, 2, 20).state
  state = api.clearOriginalTextBubble(state, object(1), pose, view()).state
  assert.equal(api.selectOriginalTextBubbleSlot(state, object(2)), 6, 'direct show would reuse the matching actor')
  const clear = api.clearOriginalTextBubble(state, object(2), pose, view()),
    create = show(clear.state, 2, 30),
    duration = api.setOriginalTextBubbleDuration(create.state, object(2), 2, 31)
  assert.equal(clear.index, 6)
  assert.equal(create.index, 7)
  assert.equal(duration.index, 7)
  assert.deepEqual(
    [...kinds(clear), ...kinds(create), ...kinds(duration)],
    ['invalidate', 'objectFlag', 'content', 'objectFlag', 'invalidate'],
  )
  assert.deepEqual([duration.state.slots[7]!.timestamp, duration.state.slots[7]!.durationMs], [31, 2000])
  const absent = api.clearOriginalTextBubble(api.createOriginalTextBubbleState(), object(9), null, view()),
    fresh = show(absent.state, 9, 40)
  assert.deepEqual([...kinds(absent), ...kinds(fresh)], ['objectFlag', 'content', 'objectFlag', 'invalidate'])
  assert.equal(fresh.index, 7, 'native clear emits bit clear even before the first bubble')
})

test('owned actual ScriptEngine staging keeps bubble intents private, rewinds late failure, and publishes an exact retry once', () => {
  const engine = new api.Engine({
    seed: 1,
    resolver: {
      contentIdentity: 'owned-bubble-model-v1',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject() {
        return null
      },
      isOff() {
        return false
      },
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
    },
  })
  let committed = api.createOriginalTextBubbleState()
  const initial = committed,
    published: string[] = []
  function prepare(fail: boolean) {
    return engine.prepareDraft(draft => {
      const before = committed,
        next = draft.guard(() => show(before, 1, 100))
      let applied = false
      draft.enlist({
        apply() {
          assert.equal(committed === before, true)
          committed = next.state
          applied = true
        },
        rollback() {
          if (applied) {
            committed = before
            applied = false
          }
        },
        publish() {
          published.push(...kinds(next))
        },
      })
      if (fail)
        draft.enlist({
          apply() {
            throw Error('owned late bubble failure')
          },
          rollback() {},
        })
    })
  }
  const failed = prepare(true)
  assert.equal(committed === initial, true)
  assert.deepEqual(published, [])
  assert.throws(() => failed.commit(), /owned late bubble failure/)
  assert.equal(committed === initial, true)
  assert.deepEqual(published, [])
  assert.equal(engine.failure, null)
  const retry = prepare(false)
  assert.equal(committed === initial, true)
  retry.commit()
  assert.equal(committed.slots[7]!.flags, 1)
  assert.deepEqual(published, [])
  retry.flushEffects()
  retry.flushEffects()
  assert.deepEqual(published, ['content', 'objectFlag', 'invalidate'])
  engine.dispose()
})
export type {}
