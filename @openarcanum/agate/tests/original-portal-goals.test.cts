// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  OriginalPortalGoalHost,
  OriginalPortalPermissionStage,
} from '../dist-types/server/authority/OriginalPortalGoals'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../dist-types/server/authority/OriginalPortalGoals')
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: "export * from './server/authority/OriginalPortalGoals'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-portal-goals.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

function fixture({
  open = false,
  permission = (_stage: OriginalPortalPermissionStage, _call: number) => true,
  canOpen = true,
  use = () => true,
  canClose = true,
}: {
  open?: boolean
  permission?: (stage: OriginalPortalPermissionStage, call: number) => boolean
  canOpen?: boolean
  use?: () => boolean
  canClose?: boolean
} = {}) {
  const trace: string[] = [],
    state = { available: true, portal: true, closedIdle: !open }
  let calls = 0
  const host: OriginalPortalGoalHost = {
    isPortal() {
      trace.push('portal')
      return state.portal
    },
    isClosedIdle() {
      trace.push('closed')
      return state.closedIdle
    },
    isAvailable() {
      trace.push('available')
      return state.available
    },
    actorCanOpen() {
      trace.push('actor')
      return canOpen
    },
    permission(stage) {
      trace.push(stage)
      return permission(stage, ++calls)
    },
    use() {
      trace.push('use')
      return use()
    },
    canClose() {
      trace.push('can-close')
      return canClose
    },
    queueAnimation(open) {
      trace.push(open ? 'queue-open' : 'queue-close')
    },
  }
  return { host, state, trace, calls: () => calls }
}
const throughAttempt = 'portal|closed|available|outer-probe|portal|closed|actor|attempt-actor'
const throughUse = throughAttempt + '|available|attempt-probe|use'

test('native successful ordinary open preserves three pre-Use Unlock calls and one post-Use check', () => {
  const f = fixture(),
    result = api.runOriginalPortalOpenGoal(f.host)
  // Raw goal tables, not a deduplicated Unlock→Use approximation: the outer
  // probe, attempt actor gate and attempt probe each execute 004AEB70.
  assert.equal(f.trace.join('|'), throughUse + '|available|post-use|queue-open')
  assert.equal(result.outcome, 'queued')
  assert.equal(result.permissionCalls, 4)
  assert.equal(result.useCalls, 1)
})

test('initial denial executes ignored feedback permission even if it changes its answer', () => {
  const f = fixture({ permission: stage => stage !== 'outer-probe' }),
    result = api.runOriginalPortalOpenGoal(f.host)
  // 004287E0 returning false is independent of this second Unlock result.
  assert.equal(f.trace.join('|'), 'portal|closed|available|outer-probe|available|outer-feedback')
  assert.equal(result.stop, 'outer-denied')
  assert.equal(result.permissionCalls, 2)
  assert.equal(result.useCalls, 0)
})

test('actor prelude denial stops before attempt permission and has no feedback', () => {
  const f = fixture({ canOpen: false }),
    result = api.runOriginalPortalOpenGoal(f.host)
  assert.equal(f.trace.join('|'), 'portal|closed|available|outer-probe|portal|closed|actor')
  assert.equal(result.stop, 'actor-denied')
  assert.equal(result.permissionCalls, 1)
})

test('attempt actor permission denial kills state3 directly without the state4 feedback callback', () => {
  const f = fixture({ permission: stage => stage !== 'attempt-actor' }),
    result = api.runOriginalPortalOpenGoal(f.host)
  // Primary state3 false goes straight to 90000000; state4 true is the distinct
  // denial branch that visits 004287E0. Their side effects must differ.
  assert.equal(f.trace.join('|'), throughAttempt)
  assert.equal(result.stop, 'attempt-permission-denied')
  assert.equal(result.permissionCalls, 2)
})

test('attempt inverted-probe denial includes one ignored feedback call and never invokes Use', () => {
  const f = fixture({ permission: stage => stage !== 'attempt-probe' }),
    result = api.runOriginalPortalOpenGoal(f.host)
  assert.equal(f.trace.join('|'), throughAttempt + '|available|attempt-probe|available|attempt-feedback')
  assert.equal(result.stop, 'attempt-probe-denied')
  assert.equal(result.permissionCalls, 4)
  assert.equal(result.useCalls, 0)
})

test('Use veto retains its three preceding permission calls and skips post permission/animation', () => {
  const f = fixture({ use: () => false }),
    result = api.runOriginalPortalOpenGoal(f.host)
  assert.equal(f.trace.join('|'), throughUse)
  assert.equal(result.stop, 'use-veto')
  assert.equal(result.permissionCalls, 3)
  assert.equal(result.useCalls, 1)
})

test('post-Use permission denial follows Use and has no feedback or animation', () => {
  const f = fixture({ permission: stage => stage !== 'post-use' }),
    result = api.runOriginalPortalOpenGoal(f.host)
  assert.equal(f.trace.join('|'), throughUse + '|available|post-use')
  assert.equal(result.stop, 'post-denied')
  assert.equal(result.permissionCalls, 4)
  assert.equal(result.useCalls, 1)
})

test('Off set by the second Unlock bypasses the inverted probe but still reaches Use before post callback stops', () => {
  const f = fixture({
    permission: (_stage, call) => {
      if (call === 2) f.state.available = false
      return true
    },
  })
  const result = api.runOriginalPortalOpenGoal(f.host)
  // Native00428750's unavailable result is false (allowed), whereas post
  // 00428550's unavailable result stops. A blanket after-hook Off guard loses Use.
  assert.equal(f.trace.join('|'), throughAttempt + '|available|use|available')
  assert.equal(result.stop, 'post-unavailable')
  assert.equal(result.permissionCalls, 2)
  assert.equal(result.useCalls, 1)
})

test('an initially unavailable portal bypasses guarded probes but not the unguarded attempt permission', () => {
  const f = fixture()
  f.state.available = false
  const result = api.runOriginalPortalOpenGoal(f.host)
  assert.equal(f.trace.join('|'), 'portal|closed|available|portal|closed|actor|attempt-actor|available|use|available')
  assert.equal(result.stop, 'post-unavailable')
  assert.equal(result.permissionCalls, 1)
  assert.equal(result.useCalls, 1)
})

test('denying Unlock that also turns Off suppresses only the guarded feedback invocation', () => {
  const f = fixture({
      permission: () => {
        f.state.available = false
        return false
      },
    }),
    result = api.runOriginalPortalOpenGoal(f.host)
  assert.equal(f.trace.join('|'), 'portal|closed|available|outer-probe|available')
  assert.equal(result.stop, 'outer-denied')
  assert.equal(result.permissionCalls, 1)
})

test('native close queues only closing after its repeated portal/closed checks and never runs Unlock or Use', () => {
  const f = fixture({ open: true }),
    result = api.runOriginalPortalCloseGoal(f.host)
  assert.equal(f.trace.join('|'), 'portal|closed|portal|closed|can-close|queue-close')
  assert.equal(result.goal, 'close')
  assert.equal(result.outcome, 'queued')
  assert.equal(result.permissionCalls, 0)
  assert.equal(result.useCalls, 0)
})

test('native close held/occupancy denial and already-closed state execute no opening hooks', () => {
  const held = fixture({ open: true, canClose: false }),
    denied = api.runOriginalPortalCloseGoal(held.host)
  assert.equal(held.trace.join('|'), 'portal|closed|portal|closed|can-close')
  assert.equal(denied.stop, 'close-denied')
  assert.equal(held.calls(), 0)
  assert.equal(denied.useCalls, 0)
  const closed = fixture(),
    unchanged = api.runOriginalPortalCloseGoal(closed.host)
  assert.equal(closed.trace.join('|'), 'portal|closed')
  assert.equal(unchanged.stop, 'outer-closed')
})

test('goal type and changed closed state gates stop before later callbacks', () => {
  const missing = fixture()
  missing.state.portal = false
  assert.equal(api.runOriginalPortalOpenGoal(missing.host).stop, 'outer-not-portal')
  assert.equal(missing.trace.join('|'), 'portal')
  const changed = fixture({
    permission: stage => {
      if (stage === 'outer-probe') changed.state.closedIdle = false
      return true
    },
  })
  assert.equal(api.runOriginalPortalOpenGoal(changed.host).stop, 'attempt-not-closed')
  assert.equal(changed.trace.join('|'), 'portal|closed|available|outer-probe|portal|closed')
})

test('host faults and asynchronous callbacks escape to the enclosing draft without continuing the native goal', () => {
  const fault = fixture({
    use: () => {
      throw new Error('owned late Use fault')
    },
  })
  assert.throws(() => api.runOriginalPortalOpenGoal(fault.host), /owned late Use fault/)
  assert.equal(fault.trace.join('|'), throughUse)
  const asyncHost = fixture()
  asyncHost.host.permission = (() => Promise.resolve(true)) as unknown as OriginalPortalGoalHost['permission']
  assert.throws(() => api.runOriginalPortalOpenGoal(asyncHost.host), /must finish synchronously/)
  assert.equal(asyncHost.trace.join('|'), 'portal|closed|available')
  const nonBoolean = fixture()
  nonBoolean.host.actorCanOpen = (() => 1) as unknown as OriginalPortalGoalHost['actorCanOpen']
  assert.throws(() => api.runOriginalPortalOpenGoal(nonBoolean.host), /must return a boolean/)
  assert.equal(nonBoolean.trace.join('|'), 'portal|closed|available|outer-probe|portal|closed')
})
