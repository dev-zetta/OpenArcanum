// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric goal boundaries only. These tests do not grant PC actor, body,
// Reference, allocator or Source movement authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalPcActionStack';export * from './server/authority/OriginalActorGoalData';export * from './server/authority/OriginalAttackGoalRun'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', built.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const frames = (goals: readonly number[]) => goals.map(goal => ({ goal }))
test('PC movement accepts its root, turn, physical movement, Portal, Vault and nested failure boundaries', () => {
  for (const root of [4, 7])
    for (const goals of [
      [root],
      [root, 53],
      [root, 5],
      [root, 6],
      [root, 5, 6],
      [root, 5, 11],
      [root, 5, 12],
      [root, 5, 14],
      [root, 5, 14, 11],
      [root, 5, 14, 12],
    ])
      assert.equal(api.isOriginalPcActionStack('pc-move', frames(goals)), true, goals.join('/'))
})
test('PC movement rejects orphan failures, foreign roots, spliced movement and unowned child families', () => {
  for (const goals of [
    [],
    [6],
    [5],
    [53],
    [18],
    [40],
    [7, 61],
    [7, 11],
    [7, 14],
    [7, 53, 5],
    [7, 5, 53],
    [7, 5, 6, 6],
    [7, 5, 14, 53],
    [7, 5, 14, 11, 12],
    [7, 5, 11, 14],
    [4, 63],
    [7, 54],
  ])
    assert.equal(api.isOriginalPcActionStack('pc-move', frames(goals)), false, goals.join('/'))
})
test('movement admission does not enroll numeric movement frames in another PC action family', () => {
  for (const kind of ['attack', 'item-use', 'knockdown', 'pc-turn'])
    for (const goals of [[4], [7], [7, 5], [4, 53], [7, 6]])
      assert.equal(api.isOriginalPcActionStack(kind, frames(goals)), false, kind + ':' + goals.join('/'))
})
function failedPath(root: 4 | 7, physical: boolean) {
  const frame = api.createOriginalAttackRequestFrame(
      api.patchOriginalMovementGoalRequest(
        api.initializeOriginalActorGoalData({ low: 1, high: 2 }, root),
        { low: 18, high: 27 },
        root === 7 ? 0 : undefined,
      ),
    ),
    added: number[] = [],
    host: any = {
      guard: (body: () => unknown) => body(),
      validateActor() {},
      validate() {},
      recover: () => 1,
      enableRunning: () => 1,
      atTargetLocation: () => 0,
      needsGetUp: () => 0,
      concealed: () => 0,
      pathPause: () => 1,
      planLocation: () => 0,
      planRunningLocation: () => 0,
      readPathFlags: (c: any) => (physical && c.frame.goal !== 5 ? 0 : 1),
      goalAdded: (c: any) => {
        added.push(c.frame.goal)
        assert.equal(
          api.isOriginalPcActionStack('pc-move', c.state.frames),
          true,
          'actual native child push must remain representable',
        )
      },
    }
  let state = api.createOriginalAttackGoalRun('numeric-pc', frame, 0, 80)
  for (let n = 0; n < 50 && state.frames.at(-1).goal !== 6; n++)
    state = api.stepOriginalAttackGoalRun(state, 5, 'current', host).state
  return { state, added }
}
test('original Walk7 and Run4 failed-plan controls retain their root when pushing failure6', () => {
  for (const root of [4, 7] as const) {
    const f = failedPath(root, false)
    assert.deepEqual(
      f.state.frames.map((frame: any) => frame.goal),
      [root, 6],
    )
    assert.deepEqual(f.added, [6])
  }
})
test('original physical goal5 failure retains the location root and movement parent', () => {
  for (const root of [4, 7] as const) {
    const f = failedPath(root, true)
    assert.deepEqual(
      f.state.frames.map((frame: any) => frame.goal),
      [root, 5, 6],
    )
    assert.deepEqual(f.added, [5, 6])
  }
})
