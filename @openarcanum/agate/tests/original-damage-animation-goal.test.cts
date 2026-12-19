// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: typeof import('../dist-types/server/authority/OriginalDamageAnimationGoal')
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/authority/OriginalDamageAnimationGoal'",
        resolveDir: path.resolve(__dirname, '../../..'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports as typeof api
})
const EMPTY = 0xffffffff,
  AID = 0xe0080016
function fixture() {
  const fore = Array<number>(7).fill(EMPTY),
    calls: any[] = [],
    meta = { number: 1, kind: 'fore' as const, fps: 13, frameCount: 5, actionFrame: 4 }
  let state: any = api.createOriginalDamageAnimationGoal('owned-pc', { low: 123, high: 7 }, 0, AID, 0, -1, 100, 999),
    header: any = meta,
    loading = 0,
    mode = 0
  const host = {
    guard: <T,>(body: () => T): T => body(),
    validateActor(id: string) {
      assert.equal(id, 'owned-pc')
    },
    validate(c: any) {
      assert.equal(c.data === c.state.data, true)
    },
    recover(_c: any, row: any) {
      calls.push(['recover', row.callback, row.argument])
      return 1
    },
    firstEmptyFore() {
      calls.push('reselect')
      return fore.indexOf(EMPTY)
    },
    foreWord(_c: any, index: number) {
      return fore[index]!
    },
    setForeWord(_c: any, index: number, word: number) {
      calls.push(['word', index, word])
      fore[index] = word
    },
    artMetadata() {
      return header
    },
    setFrameInterval(_c: any, ms: number) {
      calls.push(['interval', ms])
    },
    startSound(_c: any, id: number, once: number) {
      calls.push(['sound', id, once])
      return -1
    },
    stopSound() {
      calls.push('stop-sound')
    },
    gameLoading() {
      calls.push('loading')
      return loading
    },
    resetPathOnPop() {
      calls.push('pop-path')
    },
    terminatePath() {
      calls.push('terminate-path')
    },
    goalRemoved() {
      calls.push('remove-goal')
    },
    rawInterruptMode() {
      return mode
    },
    cancelAnimationEvents() {
      calls.push('cancel')
    },
    freeSlot() {
      calls.push('free')
    },
    afterInterrupt() {
      calls.push('after')
    },
    budgetInterrupt() {
      calls.push('budget')
    },
  }
  const q = {
    fore,
    calls,
    host,
    meta,
    state: () => state,
    setState(s: any) {
      state = s
    },
    metadata(value: any) {
      header = value
    },
    loading(value: number) {
      loading = value
    },
    mode(value: number) {
      mode = value
    },
    event(clock = state.dueNative, base: 'current' | 'previous-event' = 'current') {
      let count = 0,
        result: any
      do {
        assert.ok(++count < 32, 'one event must reach a schedule or end within the native callback budget')
        result = api.stepOriginalDamageAnimationGoal(state, clock, base, host)
        state = result.state
      } while (state.process)
      return result
    },
  }
  return q
}
test('goal45 complete table preserves four active states and the distinct431B20 cleanup row14', () => {
  const table = api.ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE
  assert.deepEqual(table.header, [4, 5, 1, 1, 0, -1, -1, -1])
  assert.equal(table.rows.length, 15)
  assert.deepEqual(
    table.rows.slice(0, 4).map(r => [r.callback, r.falseState, r.trueState, r.trueDelay]),
    [
      [0x431320, 2, 3, 0],
      [0x431340, 4, 0x10000000, -2],
      [0x4315b0, 0x90000000, 0x10000000, -2],
      [0x431a40, 3, 0x30000000, 0],
    ],
  )
  assert.equal(table.rows[14]!.callback, 0x431b20)
  assert.deepEqual(table.rows[14]!.params, [0, -1])
  assert.equal(table.rows[14]!.argument, 1)
  assert.equal(
    table.rows.slice(4, 14).every(r =>
      Object.values(r)
        .flat()
        .every(v => v === 0),
    ),
    true,
  )
})
test('native damage starts at frame0 and follows13fps deadlines action-frame flag and last-frame cleanup', () => {
  const f = fixture()
  assert.equal(f.state().dueNative, 105)
  assert.equal(f.event(104).status, 'not-due')
  assert.deepEqual(f.calls, [])
  f.event()
  assert.equal(f.fore[0], AID)
  assert.equal(f.state().frameIntervalMs, 76)
  assert.equal(f.state().dueNative, 105 + 608)
  for (let frame = 1; frame <= 4; frame++) {
    f.event()
    assert.equal((f.fore[0]! >>> 12) & 127, frame)
    assert.equal(Boolean(f.state().flags & 4), frame === 4)
  }
  const before = f.state().dueNative
  assert.equal(f.event().status, 'ended')
  assert.equal(f.fore[0], EMPTY)
  assert.equal(f.state().active, false)
  assert.equal(f.state().dueNative, before)
  assert.deepEqual(
    f.calls.filter(c => typeof c === 'string' && ['pop-path', 'remove-goal', 'cancel', 'free', 'after'].includes(c)),
    ['pop-path', 'remove-goal', 'cancel', 'free', 'after'],
  )
  assert.equal(
    f.calls.filter(c => Array.isArray(c) && c[0] === 'word' && c[2] === EMPTY).length,
    2,
    'ordinary end and root cleanup both execute native setters',
  )
})
test('begin reselects a genuinely empty slot and does not evict the earlier candidate occupant', () => {
  const f = fixture(),
    other = 0xe0100016
  f.fore[0] = other
  f.event()
  assert.equal(f.state().data.foreIndex, 1)
  assert.deepEqual(f.fore.slice(0, 3), [other, AID, EMPTY])
  assert.equal(f.calls.filter(c => c === 'reselect').length, 1)
  f.event()
  assert.equal(f.calls.filter(c => c === 'reselect').length, 1, 'later updates retain the reselected native index')
})
test('a full foreground bank takes begin failure forward cleanup and reverse cleanup without evicting words', () => {
  const f = fixture()
  f.fore.fill(0xe0100016)
  assert.equal(f.event().status, 'ended')
  assert.equal(
    f.fore.every(w => w === 0xe0100016),
    true,
  )
  assert.equal(f.calls.filter(c => Array.isArray(c) && c[0] === 'recover' && c[1] === 0x431b20).length, 2)
  assert.deepEqual(
    f.calls.filter(c => typeof c === 'string' && ['terminate-path', 'cancel', 'free', 'after'].includes(c)),
    ['terminate-path', 'cancel', 'free', 'after'],
  )
  assert.equal(
    f.calls.some(c => Array.isArray(c) && c[0] === 'word'),
    false,
  )
})
test('updates use the current aliased word header while retaining the original callback interval', () => {
  const f = fixture()
  f.event()
  f.fore[0] = 0xe0100016
  f.metadata({ number: 2, kind: 'fore', fps: 8, frameCount: 2, actionFrame: 1 })
  f.event()
  assert.equal((f.fore[0]! >>> 12) & 127, 1)
  assert.equal(f.state().frameIntervalMs, 76)
  assert.equal(f.state().flags & 4, 4)
  f.event()
  assert.equal(f.fore[0], EMPTY)
  assert.equal(f.state().active, false)
})
test('metadata failure differs between begin and update and rejected metadata accessors are never called', () => {
  const begin = fixture()
  begin.metadata(null)
  assert.equal(begin.event().status, 'ended')
  assert.equal(begin.state().frameIntervalMs, 100)
  const update = fixture()
  update.event()
  const word = update.fore[0]
  update.metadata(null)
  assert.equal(update.event().status, 'scheduled')
  assert.equal(update.fore[0], word)
  let calls = 0
  update.metadata(
    Object.defineProperty({ ...update.meta }, 'fps', {
      get() {
        calls++
        throw Error('metadata getter')
      },
    }),
  )
  assert.throws(() => update.event(), /own-DATA/)
  assert.equal(calls, 0)
})
test('external root cleanup honors native loading mode slot8000 and ordinary cancellation ordering', () => {
  for (const policy of ['ordinary', 'loading', 'preserved', 'raw-mode']) {
    const f = fixture()
    f.event()
    if (policy === 'loading') f.loading(1)
    if (policy === 'preserved') f.setState({ ...f.state(), flags: f.state().flags | 0x8000 })
    if (policy === 'raw-mode') f.mode(1)
    f.setState(api.interruptOriginalDamageAnimationGoal(f.state(), 1000))
    assert.equal(f.event(1000).status, 'ended')
    assert.equal(f.fore[0] === EMPTY, policy === 'ordinary')
    assert.equal(
      f.calls.filter(c => c === 'after').length,
      0,
      'external cleanup does not execute the normal event tail',
    )
    assert.equal(f.calls.filter(c => c === 'free').length, 1)
  }
})
test('native sound failure clears the sound ID and late event scheduling preserves the selected event base', () => {
  const f = fixture(),
    s = f.state()
  f.setState(api.createOriginalDamageAnimationGoal(s.actorId, s.data.self, 2, AID, 0, 24105, 100, 999))
  f.event(200, 'previous-event')
  assert.equal(f.state().dueNative, 105 + 608)
  assert.equal(f.state().data.soundId, -1)
  assert.deepEqual(
    f.calls.find(c => Array.isArray(c) && c[0] === 'sound'),
    ['sound', 24105, 1],
  )
  f.event()
  assert.equal(f.calls.filter(c => Array.isArray(c) && c[0] === 'sound').length, 1)
})
export type {}

test('signed ART no-action-frame sentinel advances without setting the action flag', () => {
  const f = fixture()
  f.metadata({ ...f.meta, actionFrame: -1 })
  f.event()
  for (let i = 0; i < 4; i++) {
    f.event()
    assert.equal(f.state().flags & 4, 0)
  }
  assert.equal(f.event().status, 'ended')
})
