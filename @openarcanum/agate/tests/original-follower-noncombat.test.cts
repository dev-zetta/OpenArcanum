// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalFollowerNoncombatHost } from '../src/server/authority/OriginalFollowerNoncombat'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test, before } = require('node:test') as typeof import('node:test'),
  path = require('node:path') as typeof import('node:path')
let run: typeof import('../src/server/authority/OriginalFollowerNoncombat')['runOriginalFollowerNoncombat']
before(async () => {
  const { build } = await import('esbuild'),
    Module = require('node:module'),
    root = path.resolve(__dirname, '../../..')
  const output = await build({
    stdin: {
      contents:
        "export {runOriginalFollowerNoncombat} from './@openarcanum/agate/src/server/authority/OriginalFollowerNoncombat.ts'",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  })
  const loaded = new Module(__filename + '.bundle.cjs', module)
  loaded._compile(output.outputFiles[0]!.text, __filename + '.bundle.cjs')
  run = loaded.exports.runOriginalFollowerNoncombat
})
function fixture() {
  const calls: string[] = []
  let flags = 0x10002,
    admission = 0,
    disband = true,
    warning = 3,
    main = false,
    active = true
  const host: { -readonly [K in keyof OriginalFollowerNoncombatHost]: OriginalFollowerNoncombatHost[K] } = {
    guard: body => {
      calls.push('guard')
      return body()
    },
    deactivateCombat() {
      calls.push('combat-off')
    },
    npcFlags() {
      calls.push('flags')
      return flags
    },
    requestFollow() {
      calls.push('follow')
    },
    hasMainGoal() {
      calls.push('main')
      return main
    },
    checkFollowIgnoringCapacity() {
      calls.push('admission')
      return admission
    },
    tryDisband() {
      calls.push('disband')
      return disband
    },
    setNpcFlags(before, after) {
      calls.push('write')
      assert.equal(flags, before)
      flags = after
    },
    checkLeader() {
      calls.push('leader')
      return warning as 0 | 1 | 2 | 3
    },
    presentation: {
      active() {
        calls.push('active')
        return active
      },
      departure(reason) {
        calls.push('departure:' + reason)
      },
      warning(reason) {
        calls.push('warning:' + reason)
      },
    },
  }
  return {
    host,
    calls,
    get flags() {
      return flags
    },
    set flags(v: number) {
      flags = v
    },
    set admission(v: number) {
      admission = v
    },
    set disband(v: boolean) {
      disband = v
    },
    set warning(v: number) {
      warning = v
    },
    set main(v: boolean) {
      main = v
    },
    set active(v: boolean) {
      active = v
    },
  }
}
test('native noncombat wait returns after combat deactivation before Follow and all loyalty reads', () => {
  const f = fixture()
  f.flags |= 8
  assert.deepEqual(run(f.host), { kind: 'waiting' })
  assert.deepEqual(f.calls, ['guard', 'combat-off', 'flags'])
})
test('Follow precedes the main-goal gate and a newly created goal defers every loyalty operation', () => {
  const f = fixture()
  f.host.requestFollow = () => {
    f.calls.push('follow')
    f.main = true
  }
  assert.deepEqual(run(f.host), { kind: 'main-goal' })
  assert.deepEqual(f.calls, ['guard', 'combat-off', 'flags', 'follow', 'main'])
  assert.equal(f.flags, 0x10002)
})
test('native warning clears current CheckLeader before the check and retains original identities', () => {
  const f = fixture()
  f.host.checkLeader = () => {
    f.calls.push('leader')
    assert.equal(f.flags & 0x10000, 0)
    return 3
  }
  assert.deepEqual(run(f.host), { kind: 'following', admission: 0, warning: 3 })
  assert.equal(f.flags, 2)
  assert.deepEqual(f.calls, [
    'guard',
    'combat-off',
    'flags',
    'follow',
    'main',
    'admission',
    'flags',
    'write',
    'leader',
    'active',
    'warning:3',
  ])
})
test('unbuffered refusal and successful disband set Jilted using fresh flags and select departure presentation', () => {
  for (const reason of [1, 2, 3, 4, 5, 6, 7]) {
    const f = fixture()
    f.admission = reason
    f.host.tryDisband = () => {
      f.calls.push('disband')
      f.flags |= 0x400000
      return true
    }
    assert.deepEqual(run(f.host), { kind: 'departed', reason })
    assert.equal(f.flags, 0x410022)
    assert.equal(f.calls.includes('leader'), false)
    assert.equal(f.calls.at(-1), 'departure:' + reason)
  }
})
test('a refused voluntary disband can still consume CheckLeader and warn, without Jilted', () => {
  const f = fixture()
  f.admission = 3
  f.disband = false
  assert.deepEqual(run(f.host), { kind: 'following', admission: 3, warning: 3 })
  assert.equal(f.flags, 2)
  assert.equal(f.calls.includes('departure:3'), false)
  assert.equal(f.calls.indexOf('disband') < f.calls.indexOf('leader'), true)
})
test('CheckLeader uses the flags captured before Follow while its write preserves fresh unrelated bits', () => {
  const added = fixture()
  added.flags = 2
  added.host.requestFollow = () => {
    added.flags |= 0x10000
  }
  assert.deepEqual(run(added.host), { kind: 'following', admission: 0, warning: null })
  assert.equal(added.flags, 0x10002)
  const cleared = fixture()
  cleared.host.requestFollow = () => {
    cleared.flags = 0x400002
  }
  assert.deepEqual(run(cleared.host), { kind: 'following', admission: 0, warning: 3 })
  assert.equal(cleared.flags, 0x400002)
})
test('no float callback skips active and presentation reads but still consumes warning markers', () => {
  for (const leaving of [false, true]) {
    const f = fixture()
    f.host.presentation = null
    if (leaving) f.admission = 3
    run(f.host)
    assert.equal(f.calls.includes('active'), false)
    assert.equal(
      f.calls.some(s => s.startsWith('warning:') || s.startsWith('departure:')),
      false,
    )
  }
})
test('inactive actors suppress departure and warning presentations after state changes', () => {
  for (const leaving of [false, true]) {
    const f = fixture()
    f.active = false
    if (leaving) f.admission = 3
    run(f.host)
    assert.equal(f.calls.at(-1), 'active')
    assert.equal(f.flags & 0x20, leaving ? 0x20 : 0)
  }
  const allowed = fixture()
  allowed.warning = 0
  run(allowed.host)
  assert.equal(allowed.calls.includes('active'), false)
})
test('native port failures stay inside the caller guard and refuse asynchronous void or invalid values', () => {
  for (const invalid of [-1, 8, 1.5, NaN]) {
    const f = fixture()
    f.admission = invalid
    assert.throws(() => run(f.host), /Invalid original/)
  }
  const asyncPort = fixture()
  asyncPort.host.requestFollow = async () => {}
  assert.throws(() => run(asyncPort.host), /Invalid original/)
  const f = fixture()
  f.host.guard = body => {
    const before = f.flags
    try {
      return body()
    } catch (error) {
      f.flags = before
      throw error
    }
  }
  f.host.presentation!.warning = () => {
    throw Error('owned late warning failure')
  }
  assert.throws(() => run(f.host), /owned late warning failure/)
  assert.equal(f.flags, 0x10002)
})
