// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Server publication/ACK methods with explicitly OWNED action receipts.
// These are fault-boundary tests, not source allocation, motion, retail Portal,
// network, Source7 startup or native rendering acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  TARGET = 'owned:publication-target'
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {AuthorityServer,PROTOCOL_VERSION} from './server/authority/AuthorityServer'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-source-use-publication.ts',
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
// This receipt owns a scalar permitted effect. Publication can fail after its
// effect has committed; a rollback attempt would be observable and illegal.
function ownedReceipt(
  options: { notification?: string; throwDuringFlush?: boolean; throwBeforeCommit?: boolean } = {},
) {
  let phase = 'prepared',
    effect = 0,
    commits = 0,
    flushes = 0,
    rollbacks = 0
  const errors: { code: 'PUBLICATION_FAILED'; message: string }[] = []
  const transaction = {
    runDefault: false,
    objectWrites: [],
    get publicationErrors() {
      return errors.map(error => Object.freeze({ ...error }))
    },
    commit() {
      assert.equal(phase, 'prepared')
      commits++
      if (options.throwBeforeCommit) throw Error('owned precommit refusal')
      effect++
      phase = 'committed'
    },
    rollback() {
      rollbacks++
      assert.notEqual(phase, 'published', 'published effect cannot be rolled back')
      if (phase === 'committed') effect--
      phase = 'rolled-back'
    },
    flushEffects() {
      assert.equal(phase, 'committed')
      flushes++
      phase = 'published'
      if (options.notification) errors.push({ code: 'PUBLICATION_FAILED', message: options.notification })
      if (options.throwDuringFlush) throw Error('owned flush delivery failed')
    },
  }
  return { transaction, read: () => ({ phase, effect, commits, flushes, rollbacks }) }
}
function fixture(receipt: ReturnType<typeof ownedReceipt>, source = true) {
  const host: any = new api.AuthorityServer({
      dataPath: path.join(root, 'local-tmp/owned-publication-no-world'),
      ...(source ? { pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' } } : {}),
    }),
    observed = { stops: 0, ai: 0, invalidations: 0, actions: 0 },
    pending = { targetId: TARGET, entity: { id: TARGET, sourcePath: TARGET }, location: [2, 3] }
  Object.assign(host, {
    player: { id: '0' },
    scripts: {
      engine: { failure: null, peekBinding: () => ({ scriptId: 'owned:unlock' }) },
      prepareUse: () => receipt.transaction,
    },
    scriptedUse: { validate: () => true },
    doors: { states: new Map([[TARGET, { open: true }]]) },
    originalPortals: {
      supports: () => true,
      prepare: () => ({ transaction: receipt.transaction, result: { outcome: 'queued' } }),
      preparePermission: () => ({ transaction: receipt.transaction, result: 0 }),
    },
    syncAi() {
      observed.ai++
    },
    invalidateConversations() {
      observed.invalidations++
    },
    stop() {
      observed.stops++
      host.stopped = true
      return Promise.resolve()
    },
  })
  return { host, observed, pending, receipt }
}
function committedFault(f: ReturnType<typeof fixture>, action: () => unknown) {
  assert.throws(action, (error: any) => {
    assert.equal(error.code, 'USE_COMMITTED')
    assert.match(error.message, /Source Use committed, but publication failed/)
    return true
  })
  assert.deepEqual(f.receipt.read(), { phase: 'published', effect: 1, commits: 1, flushes: 1, rollbacks: 0 })
  assert.equal(f.host.worldFault?.code, 'USE_COMMITTED')
  assert.equal(f.host.stopped, true)
  assert.equal(f.observed.stops > 0, true)
  assert.equal(f.observed.ai, 0, 'failed delivery cannot continue as a successful AI publication')
}
test('source Scenery publicationErrors and thrown delivery preserve committed effects without rollback or success', () => {
  for (const options of [{ notification: 'owned Scenery notification failed' }, { throwDuringFlush: true }]) {
    const f = fixture(ownedReceipt(options))
    committedFault(f, () => f.host.applyUse(f.host.scriptedUse, f.pending))
  }
})
test('source Portal publicationErrors halt after commit without rolling back or returning an open result', () => {
  const f = fixture(ownedReceipt({ notification: 'owned Portal notification failed' }))
  committedFault(f, () => f.host.applyUse(f.host.doors, f.pending))
})
test('source Near Unlock publicationErrors halt without rolling back or returning permission to continue', () => {
  const f = fixture(ownedReceipt({ notification: 'owned Unlock notification failed' }))
  committedFault(f, () => f.host.originalNearPortalPermission(f.host.player, f.pending.entity, 0))
  assert.equal(f.observed.invalidations, 0)
})
test('an ordinary source action preparation failure remains reversible and is not mislabeled committed', () => {
  const f = fixture(ownedReceipt({ throwBeforeCommit: true })),
    outcome = f.host.applyUse(f.host.scriptedUse, f.pending)
  assert.equal(outcome.code, 'SCRIPT_FAULT')
  assert.match(outcome.message, /owned precommit refusal/)
  assert.deepEqual(f.receipt.read(), { phase: 'rolled-back', effect: 0, commits: 1, flushes: 0, rollbacks: 1 })
  assert.equal(f.host.worldFault, null)
  assert.equal(f.host.stopped, false)
  assert.equal(f.observed.stops, 0)
})
test('source synchronous ACK stamping refuses a committed sticky fault even if an owned handler retained a success result', () => {
  const f = fixture(ownedReceipt({ notification: 'owned private handler notification failed' })),
    success = { ok: true, status: 'completed' }
  // Deliberately model a private service retaining its already-committed page.
  // This overrides dispatch only; it does not assert RPC/schema authorization.
  f.host.dispatchCommand = () => {
    try {
      f.host.applyUse(f.host.scriptedUse, f.pending)
    } catch (error: any) {
      assert.equal(error.code, 'USE_COMMITTED')
    }
    return success
  }
  const ack = f.host.command(
    { data: { joined: true, role: 'owner' } },
    { version: api.PROTOCOL_VERSION, id: 11, actorId: '0', type: 'use', targetId: TARGET },
  )
  assert.equal(ack.ok, false)
  assert.equal(ack.code, 'USE_COMMITTED')
  assert.equal(ack.id, 11)
  assert.equal(ack === success, false)
  assert.equal(f.receipt.read().effect, 1)
  assert.equal(f.receipt.read().rollbacks, 0)
  assert.equal(f.observed.stops > 0, true)
})
test('source resolved asynchronous ACK stamping reviews a fault that appeared after dispatch', async () => {
  const f = fixture(ownedReceipt()),
    success = { ok: true, status: 'completed' },
    input = { version: api.PROTOCOL_VERSION, id: 12, actorId: '0', type: 'inventory' }
  let resolve: ((value: typeof success) => void) | undefined
  f.host.dispatchCommand = () =>
    new Promise<typeof success>(done => {
      resolve = done
    })
  const result = f.host.command({ data: { joined: true, role: 'owner' } }, input)
  assert.equal(f.observed.stops, 0)
  assert.equal(typeof resolve, 'function')
  f.host.scripts.engine.failure = Error('owned delayed common failure')
  resolve!(success)
  const ack = await result
  assert.equal(ack.ok, false)
  assert.equal(ack.code, 'WORLD_FAILED')
  assert.equal(ack.id, 12)
  assert.match(ack.message, /owned delayed common failure/)
  assert.equal(f.host.stopped, true)
  assert.equal(f.observed.stops > 0, true)
})
test('legacy action notification policy and ACK stamp remain unchanged by the source-only fences', async () => {
  const f = fixture(ownedReceipt({ notification: 'owned legacy notification failed' }), false),
    outcome = f.host.applyUse(f.host.scriptedUse, f.pending)
  assert.deepEqual(outcome, { result: { kind: 'script', targetId: TARGET, defaultAction: 'skip' } })
  assert.deepEqual(f.receipt.read(), { phase: 'published', effect: 1, commits: 1, flushes: 1, rollbacks: 0 })
  assert.equal(f.observed.ai, 1)
  assert.equal(f.host.worldFault, null)
  assert.equal(f.observed.stops, 0)
  // An owned dispatcher isolates the newly added ACK fence from the existing
  // default dispatcher's own pre-action health validation.
  const success = { ok: true, status: 'completed' }
  f.host.worldFault = Error('owned legacy stamp sentinel')
  f.host.dispatchCommand = () => success
  assert.equal(f.host.command({ data: {} }, { id: 13 }) === success, true)
  f.host.dispatchCommand = () => Promise.resolve(success)
  assert.equal((await f.host.command({ data: {} }, { id: 14 })) === success, true)
  assert.equal(f.observed.stops, 0)
})
test('native completion with missing command metadata fails closed before invoking a retained action', () => {
  const f = fixture(ownedReceipt())
  f.host.lastCommand = null
  f.host.ground = {
    apply() {
      f.observed.actions++
      return { result: { kind: 'ground', targetId: TARGET } }
    },
  }
  const route = { native: true, commandId: 15, pendingUse: f.pending, pendingUseKind: 'ground' }
  assert.throws(
    () => f.host.completePendingUse(route),
    (error: any) => {
      assert.equal(error.code, 'PC_MOTION_PUBLICATION_FAILED')
      assert.match(error.message, /superseded before its action/)
      return true
    },
  )
  assert.equal(f.observed.actions, 0)
  assert.equal(f.host.stopped, true)
  assert.equal(f.observed.stops, 1)
  assert.equal(f.receipt.read().commits, 0)
})
export type {}
