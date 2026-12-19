// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalFollowerLeaderHost } from '../src/server/authority/OriginalFollowerLeader'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test, before } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let check: typeof import('../src/server/authority/OriginalFollowerLeader')['stageOriginalFollowerLeaderCheck']
before(async () => {
  const { build } = await import('esbuild'),
    Module = require('node:module'),
    root = path.resolve(__dirname, '../../..')
  const output = await build({
    stdin: {
      contents:
        "export {stageOriginalFollowerLeaderCheck} from './@openarcanum/agate/src/server/authority/OriginalFollowerLeader.ts'",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  })
  const loaded = new Module(__filename + '.bundle.cjs', module)
  loaded._compile(output.outputFiles[0]!.text, __filename + '.bundle.cjs')
  check = loaded.exports.stageOriginalFollowerLeaderCheck
})
function fixture(overrides: Partial<OriginalFollowerLeaderHost> = {}) {
  const calls: string[] = [],
    read =
      <T,>(name: string, value: T) =>
      () => {
        calls.push(name)
        return value
      }
  let flags = 0x87000040
  const host: OriginalFollowerLeaderHost = {
    leaderId: 'pc',
    critterFlags2: () => {
      calls.push('flags')
      return flags
    },
    setCritterFlags2(value) {
      calls.push('clear')
      flags = value
    },
    mindControlled: read('mind', false),
    mindControllerId: read('controller', null),
    pcLeaderId: read('ancestor', null),
    persuasionTraining: read('training', 0),
    forcedFollower: read('forced', false),
    packet: read('packet', { reactionThreshold: 15, tooGoodTolerance: 500, tooBadTolerance: 500 }),
    reaction: read('reaction', 50),
    npcAlignment: read('npc', 0),
    leaderAlignment: read('pc', 0),
    ...overrides,
  }
  return { host, calls, flags: () => flags }
}
test('leader check clears all three markers before reads and preserves unrelated unsigned bits', () => {
  const f = fixture()
  assert.equal(check(f.host), 0)
  assert.equal(f.flags(), 0x80000040)
  assert.deepEqual(f.calls, ['flags', 'clear', 'mind', 'training', 'forced', 'packet', 'reaction', 'npc', 'pc'])
})
test('mind-control bypasses retain native short circuits after consuming markers', () => {
  for (const [controller, ancestor, expected] of [
    ['pc', null, ['flags', 'clear', 'mind', 'controller']],
    [null, 'other-pc', ['flags', 'clear', 'mind', 'controller', 'ancestor']],
  ] as const) {
    const f = fixture()
    f.host.mindControlled = () => {
      f.calls.push('mind')
      return true
    }
    f.host.mindControllerId = () => {
      f.calls.push('controller')
      return controller
    }
    f.host.pcLeaderId = () => {
      f.calls.push('ancestor')
      return ancestor
    }
    assert.equal(check(f.host), 0)
    assert.deepEqual(f.calls, expected)
    assert.equal(f.flags(), 0x80000040)
  }
  const f = fixture({
    mindControlled: () => true,
    mindControllerId: () => 'someone-else',
    pcLeaderId: () => assert.fail('resolved different controller must not query ancestor'),
    reaction: () => 0,
  })
  assert.equal(check(f.host), 3)
  assert.equal(
    check(
      fixture({ mindControlled: () => true, mindControllerId: () => null, pcLeaderId: () => null, reaction: () => 0 })
        .host,
    ),
    3,
  )
})
test('Master and forced followers bypass warnings after markers clear without reading packet or reaction', () => {
  const master = fixture({
    persuasionTraining: () => 3,
    forcedFollower: () => assert.fail('Master short circuit'),
    packet: () => assert.fail('Master packet'),
  })
  assert.equal(check(master.host), 0)
  assert.equal(master.flags(), 0x80000040)
  const forced = fixture({ forcedFollower: () => true, packet: () => assert.fail('forced packet') })
  assert.equal(check(forced.host), 0)
  assert.equal(forced.flags(), 0x80000040)
})
test('reaction warning is inclusive at packet threshold plus20 and wins before alignment', () => {
  for (const [reaction, code] of [
    [34, 3],
    [35, 3],
    [36, 0],
  ] as const) {
    const f = fixture({
      reaction: () => reaction,
      npcAlignment: () => {
        if (code) assert.fail('reaction short circuit')
        return 0
      },
    })
    assert.equal(check(f.host), code)
  }
  const f = fixture({ critterFlags2: () => 0x06000000, reaction: () => assert.fail('no reaction marker') })
  assert.equal(check(f.host), 0)
})
test('directional warning uses strict difference and tolerance minus100', () => {
  for (const [alignment, marker, code] of [
    [400, 0x02000000, 0],
    [401, 0x02000000, 1],
    [-400, 0x04000000, 0],
    [-401, 0x04000000, 2],
    [401, 0x04000000, 0],
    [-401, 0x02000000, 0],
  ] as const) {
    assert.equal(check(fixture({ critterFlags2: () => marker, leaderAlignment: () => alignment }).host), code)
  }
  // Equal alignment takes the bad branch, including negative packet tolerances.
  const packet = () => ({ reactionThreshold: 15, tooGoodTolerance: 0, tooBadTolerance: 0 })
  assert.equal(check(fixture({ critterFlags2: () => 0x04000000, packet }).host), 2)
  assert.equal(check(fixture({ critterFlags2: () => 0x02000000, packet }).host), 0)
})
test('warning arithmetic retains original signed32 wrap at threshold and difference boundaries', () => {
  const packet = () => ({ reactionThreshold: 0x7fffffff, tooGoodTolerance: -0x80000000, tooBadTolerance: -0x80000000 })
  assert.equal(check(fixture({ packet, reaction: () => 0 }).host), 0, 'reaction threshold wraps negative')
  assert.equal(
    check(fixture({ packet, critterFlags2: () => 0x02000000, leaderAlignment: () => 1000 }).host),
    0,
    'tolerance subtraction wraps positive',
  )
  assert.equal(
    check(
      fixture({ critterFlags2: () => 0x02000000, npcAlignment: () => -0x80000000, leaderAlignment: () => 0x7fffffff })
        .host,
    ),
    0,
    'positive ordering may have a negative wrapped difference',
  )
})
test('invalid observed values fault while bypassed providers remain lazy', () => {
  for (const flags of [NaN, -1, 1.5, 0x100000000])
    assert.throws(() => check(fixture({ critterFlags2: () => flags }).host), /Invalid original/)
  for (const value of [NaN, Infinity, 1.5, -0x80000001, 0x80000000])
    assert.throws(() => check(fixture({ reaction: () => value }).host), /Invalid original/)
  for (const training of [-1, 1.5, 4, NaN])
    assert.throws(() => check(fixture({ persuasionTraining: () => training }).host), /Invalid original/)
  assert.throws(() => check(fixture({ mindControlled: () => undefined as any }).host), /Invalid original/)
  assert.throws(() => check(fixture({ leaderId: '' }).host), /Invalid original/)
})
