// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalDialogueActorsHost } from '../src/server/dialogue/OriginalDialogueActors'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let prepare: typeof import('../src/server/dialogue/OriginalDialogueActors').prepareOriginalDialogueActors
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      entryPoints: [path.resolve(__dirname, '../src/server/dialogue/OriginalDialogueActors.ts')],
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, mod.filename)
  prepare = mod.exports.prepareOriginalDialogueActors
})
function fixture() {
  const calls: string[] = [],
    state = { player: 0 as 0 | 1, speaker: 0 as 0 | 1, interruption: 1 as 0 | 1 }
  const host: OriginalDialogueActorsHost = {
    guard: body => body(),
    interruptPlayer: (p, s, f) => {
      assert.deepEqual([p, s, f], [3, 0, 1])
      calls.push('interrupt')
      return state.interruption
    },
    queuePlayerFacing: () => {
      calls.push('face')
    },
    concealed: role => {
      calls.push('read:' + role)
      return state[role]
    },
    clearGroupConcealment: (role, mode) => {
      assert.equal(mode, 0)
      calls.push('clear:' + role)
      state[role] = 0
    },
  }
  return { host, state, calls, run: () => prepare(host) }
}
test('567460 keeps interruption, queued facing and fresh player/speaker reads in native order', () => {
  const f = fixture()
  f.run()
  assert.deepEqual(f.calls, ['interrupt', 'face', 'read:player', 'read:speaker'])
})
test('the original interruption refusal does not suppress facing or concealment effects', () => {
  const f = fixture()
  f.state.interruption = 0
  f.state.player = f.state.speaker = 1
  f.run()
  assert.deepEqual(f.calls, ['interrupt', 'face', 'read:player', 'clear:player', 'read:speaker', 'clear:speaker'])
})
test('speaker concealment is read after the complete player group change', () => {
  const f = fixture()
  f.state.player = 1
  f.host.clearGroupConcealment = role => {
    f.calls.push('clear:' + role)
    if (role === 'player') f.state.speaker = 1
  }
  f.run()
  assert.deepEqual(f.calls.slice(-3), ['clear:player', 'read:speaker', 'clear:speaker'])
})
test('a reached group fault propagates before later actor reads', () => {
  const f = fixture()
  f.state.player = 1
  f.host.clearGroupConcealment = () => {
    throw Error('actual group owner unavailable')
  }
  assert.throws(f.run, /actual group owner unavailable/)
  assert.equal(f.calls.includes('read:speaker'), false)
})
test('native results and void effects are strict and stop the remaining sequence', () => {
  for (const name of ['interruptPlayer', 'concealed'] as const) {
    const f = fixture()
    ;(f.host as any)[name] = () => 2
    assert.throws(f.run, /native result/)
  }
  for (const name of ['queuePlayerFacing', 'clearGroupConcealment'] as const) {
    const f = fixture()
    f.state.player = 1
    ;(f.host as any)[name] = () => 1
    assert.throws(f.run, /void effect/)
    assert.equal(f.calls.includes('read:speaker'), false)
  }
})
test('asynchronous effects cannot escape the current transaction', async () => {
  for (const name of ['interruptPlayer', 'queuePlayerFacing', 'concealed', 'clearGroupConcealment'] as const) {
    const f = fixture()
    f.state.player = 1
    ;(f.host as any)[name] = () => Promise.reject(Error('async effect'))
    assert.throws(f.run, /synchronous provider/)
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})
test('replayed, skipped and fault-swallowing guards cannot report completion', () => {
  const replay = fixture()
  replay.host.guard = body => {
    body()
    return body()
  }
  assert.throws(replay.run, /guard replay/)
  const skipped = fixture()
  skipped.host.guard = (() => undefined) as any
  assert.throws(skipped.run, /completed synchronous/)
  assert.deepEqual(skipped.calls, [])
  const swallowed = fixture()
  swallowed.host.queuePlayerFacing = () => {
    throw Error('actual facing fault')
  }
  swallowed.host.guard = (body => {
    try {
      return body()
    } catch {
      return undefined
    }
  }) as any
  assert.throws(swallowed.run, /actual facing fault/)
})
