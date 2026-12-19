// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager allocations and minted provenance. Saved handles alone are data,
// never a replacement for the current allocation/activation capabilities.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const native =
  require('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
const historyFixtureSource =
  require('./fixtures/original-source-history.cts') as import('./fixtures/original-source-history.cts').OwnedOriginalSourceHistoryFixtures
const TYPE_NAMES = [
  'Wall',
  'Portal',
  'Container',
  'Scenery',
  'Projectile',
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
  'Pc',
  'Npc',
  'Trap',
]
const CONTENT = 'a'.repeat(64)
let api: any
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as References} from './server/authority/AuthorityRuntimeReferences'; export * from './server/authority/AuthorityRuntimeReferences';
    export {OriginalObjectPool} from '@openarcanum/original-formats/maps/OriginalObjectPool';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalRuntimeReferences'; export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalGroundReferences';
    export * from './server/authority/OriginalGroundSources'; export {default as Manager,isManagerEntityAllocationLeaseCallbackFree} from './shared/entity/Manager'; export {getFixedAllocationStructure,isFixedAllocationStructureIdentityCallbackFree} from './server/authority/AuthorityFixedAllocationStructure'; export {default as GameMap} from './shared/map/GameMap';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export * from './server/authority/OriginalPositionNotifications'; export * from './server/authority/AuthorityWorldCommit';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-live-runtime-references.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (v: Uint8Array) => createHash('sha256').update(v).digest('hex')
const sameHandle = (a: any, b: any) => a?.low === b?.low && a?.high === b?.high
const captureImageHash = (value: unknown) => hash(Buffer.from(JSON.stringify(value)))

test('existing critter notifications validate without mutating IDs while another lane owns a capture commit', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const pc = f.references.handleFor(f.player),
    other = f.references.handleFor(f.entities.find((e: any) => e.base.type === 'Scenery'))
  const notification = f.references.captureGoalNotification(pc),
    before = captureImageHash(f.references.snapshot()),
    batch = f.references.prepareCaptures([{ handle: other, previousSaved: Buffer.alloc(40, 0x5a) }]),
    tx = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch)
  assert.throws(() => f.references.captureGoalNotification(pc), /reserves/)
  assert.deepEqual(f.references.peekCritterGoalNotification(pc), notification)
  assert.equal(captureImageHash(f.references.snapshot()), before)
  tx.preflightApply()
  tx.apply()
  const installed = captureImageHash(f.references.snapshot())
  assert.notEqual(installed, before)
  for (let i = 0; i < 3; i++) assert.deepEqual(f.references.peekCritterGoalNotification(pc), notification)
  assert.equal(captureImageHash(f.references.snapshot()), installed)
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.equal(captureImageHash(f.references.snapshot()), before)
  assert.throws(() => f.references.peekCritterGoalNotification(other), /critter/)
  const empty = f.references.peekCritterGoalNotification({ low: 0, high: 0 })
  assert.equal(Object.keys(empty.knownBytes).length, 14)
})

test('capture-only commits preserve the genuine allocation table and Source bindings while lazy IDs cache and dirty fields rewind', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actor = f.entities.find((e: any) => e.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = f.references.snapshot(),
    allocation = f.references.allocationRevision(),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40, 0x5a) }]),
    tx = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch),
    joined = (phase: string) => api.assertAuthorityRuntimeReferenceCapturesCommitJoined(f.references, tx, batch, phase)
  joined('before')
  assert.equal(captureImageHash(f.references.snapshot()), captureImageHash(before))
  const calls = f.nativeMap.calls
  f.nativeMap.failAt = calls + 1
  try {
    joined('before')
    assert.equal(f.nativeMap.calls, calls, 'accepted join executes no Source map provider')
  } finally {
    f.nativeMap.failAt = 0
  }
  tx.preflightApply()
  tx.apply()
  joined('installed')
  assert.equal(f.references.allocationRevision() === allocation, true, 'lazy IDs never remint the allocation table')
  assert.equal(sameHandle(f.references.handleFor(actor), h), true)
  assert.equal(f.references.resolve(h).entity === actor, true)
  assert.equal(f.references.objectState(h).currentObjectId, batch.references[0].saved.rawObjectId)
  assert.equal(f.references.objectState(h).modified, 1)
  assert.equal(f.references.snapshot().cacheInsertions.length, before.cacheInsertions.length + 1)
  assert.equal(captureImageHash(f.references.snapshot().pool), captureImageHash(before.pool))
  assert.throws(() => f.references.assertCaptures(batch), /superseded/)
  tx.preflightRollback()
  tx.rollback()
  joined('rollback-complete')
  assert.equal(f.references.allocationRevision() === allocation, true)
  assert.equal(captureImageHash(f.references.snapshot()), captureImageHash(before))
  tx.discard()
  assert.throws(() => joined('rollback-complete'), /expired|superseded/)
})

test('passive Destroyed reads coexist with a capture receipt while actual ID mutation stays reserved', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actor = f.entities.find((e: any) => e.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = captureImageHash(f.references.snapshot()),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    tx = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch)
  assert.equal(f.references.peekDestroyed(h), false)
  assert.equal(captureImageHash(f.references.snapshot()), before)
  assert.throws(() => f.references.currentObjectId(h), /reserves/)
  assert.throws(() => f.references.isDestroyed(h), /reserves/)
  tx.preflightApply()
  tx.apply()
  const installed = captureImageHash(f.references.snapshot())
  assert.equal(f.references.peekDestroyed(h), false)
  assert.equal(captureImageHash(f.references.snapshot()), installed)
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.equal(f.references.peekDestroyed(h), false)
  assert.equal(captureImageHash(f.references.snapshot()), before)
  assert.throws(() => f.references.peekDestroyed({ low: 0, high: 0 }), /inactive|stale/)
  let calls = 0
  const poison = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('foreign operand')
      },
    },
  )
  assert.throws(() => Object.getPrototypeOf(f.references).peekDestroyed.call({}, poison), TypeError)
  assert.equal(calls, 0)
})
test('capture-only joins reject copied foreign stale and wrong-phase proofs and reserve actual metadata mutation until publication', async t => {
  const f = await sourceHistoryFixture(),
    other = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => other.close())
  const h = f.references.handleFor(f.entities.find((e: any) => e.base.type === 'Scenery')),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    tx = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch),
    join = (owner: any, receipt: any, b: any, phase = 'before') =>
      api.assertAuthorityRuntimeReferenceCapturesCommitJoined(owner, receipt, b, phase)
  assert.throws(() => join(other.references, tx, batch), /foreign/)
  assert.throws(() => join(f.references, { ...tx }, batch), /unminted/)
  assert.throws(() => join(f.references, tx, { ...batch }), /foreign/)
  assert.throws(() => join(f.references, tx, batch, 'installed'), /phase/)
  assert.throws(() => tx.apply(), /preflight/)
  assert.throws(() => f.references.currentObjectId(h), /reserves/)
  assert.throws(() => f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]), /reserves/)
  const universe = f.mint()
  try {
    assert.throws(() => f.references.prepareUniverse(f.manager.entities, universe), /reserves/)
  } finally {
    universe.dispose()
  }
  f.references.discardCaptures(batch)
  assert.throws(() => f.references.assertCaptures(batch), /discarded/)
  join(f.references, tx, batch)
  tx.preflightApply()
  tx.apply()
  join(f.references, tx, batch, 'installed')
  assert.throws(() => tx.discard(), /rollback|publication/)
  tx.publish()
  tx.discard()
  assert.throws(() => join(f.references, tx, batch, 'installed'), /expired/)
  assert.equal(f.references.objectState(h).modified, 1)
  const retry = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    abandoned = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, retry)
  abandoned.discard()
  f.references.assertCaptures(retry)
  const future = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, retry)
  f.references.dispose()
  assert.throws(() => join(f.references, future, retry), /expired|superseded/)
  future.discard()
})

test('capture-only preparation and preflight freshly reject changed real Source facts without leaking lazy writes and allow retry', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actor = f.entities.find((e: any) => e.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = captureImageHash(f.references.snapshot()),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    x = actor.base.location.x
  actor.base.location.x = x + 1
  assert.throws(() => api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch), /input changed/)
  actor.base.location.x = x
  const tx = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch)
  actor.base.location.x = x + 1
  assert.throws(() => tx.preflightApply(), /input changed/)
  actor.base.location.x = x
  assert.equal(captureImageHash(f.references.snapshot()), before)
  tx.preflightApply()
  tx.apply()
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.equal(captureImageHash(f.references.snapshot()), before)
})

test('capture-only metadata and a genuine notification queue undo together after an actual ScriptEngine late fault then retry', async t => {
  const f = await sourceHistoryFixture(),
    actor = f.entities.find((e: any) => e.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = captureImageHash(f.references.snapshot()),
    allocation = f.references.allocationRevision(),
    queue = new api.OriginalPositionNotifications({ gameTime: { days: 0, milliseconds: 0 } }),
    queuedBefore = captureImageHash(queue.checkpoint())
  let fail = true,
    seen = false,
    receipt: any,
    prefix: any
  const engine = new api.ScriptEngine({
    seed: 123,
    resolver: { contentIdentity: 'owned-capture-only-rollback', resolve: () => undefined },
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      prepareFinalizedWorld() {
        prefix = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40, 0x4b) }])
        receipt = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, prefix)
        const event = queue.prepareBatch([{ reference: prefix.references[0], forceMain: true }], {
          gameTime: { days: 0, milliseconds: 0 },
          clearForMapClose32: false,
        })
        const queuedImage = captureImageHash(queue.checkpoint()),
          eventParticipant = {
            preflightApply() {
              assert.equal(captureImageHash(queue.checkpoint()), queuedImage)
            },
            apply() {
              event.apply()
            },
            preflightRollback() {
              event.preflightRollback()
            },
            rollback() {
              event.rollback()
            },
            publish() {
              event.discard()
            },
            discard() {
              event.discard()
            },
          }
        return api.prepareAuthorityWorldCommit([
          receipt,
          eventParticipant,
          {
            preflightApply() {},
            apply() {
              api.assertAuthorityRuntimeReferenceCapturesCommitJoined(f.references, receipt, prefix, 'installed')
              seen = true
              assert.equal(f.references.objectState(h).modified, 1)
              assert.equal(queue.checkpoint().main.length, 1)
              if (fail) throw Error('owned capture-only late fault')
            },
            preflightRollback() {},
            rollback() {},
            publish() {},
            discard() {},
          },
        ])
      },
    },
  })
  t.after(() => {
    engine.dispose()
    queue.dispose()
    f.close()
  })
  assert.throws(() => engine.prepareDraft(() => {}).commit(), /owned capture-only late fault/)
  assert.equal(seen, true)
  assert.equal(captureImageHash(f.references.snapshot()), before)
  assert.equal(captureImageHash(queue.checkpoint()), queuedBefore)
  assert.equal(f.references.allocationRevision() === allocation, true)
  fail = false
  engine.prepareDraft(() => {}).commit()
  assert.equal(f.references.objectState(h).modified, 1)
  assert.equal(queue.checkpoint().main.length, 1)
  assert.equal(f.references.allocationRevision() === allocation, true)
})

test('capture-only native joins reject an escaped real Scope Manager accessor and Proxy before either can dispatch', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  let scope: any = null,
    getters = 0,
    traps = 0
  f.nativeMap.onRead = (receiver: unknown) => {
    scope = receiver
  }
  const h = f.references.handleFor(f.entities.find((e: any) => e.base.type === 'Scenery')),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }])
  assert.ok(scope)
  f.nativeMap.onRead = null
  const descriptor = Object.getOwnPropertyDescriptor(scope, 'manager')!
  assert.equal(descriptor.value === f.manager, true, 'the genuine current-map method observed its actual receiver')
  Object.defineProperty(scope, 'manager', {
    configurable: true,
    get() {
      getters++
      return f.manager
    },
  })
  try {
    assert.throws(() => api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch), /Scope Manager/)
    assert.equal(getters, 0)
  } finally {
    Object.defineProperty(scope, 'manager', descriptor)
  }
  const tx = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch),
    join = (phase: string) => api.assertAuthorityRuntimeReferenceCapturesCommitJoined(f.references, tx, batch, phase)
  Object.defineProperty(scope, 'manager', {
    configurable: true,
    get() {
      getters++
      return f.manager
    },
  })
  try {
    assert.throws(() => join('before'), /Scope Manager/)
    assert.equal(getters, 0)
  } finally {
    Object.defineProperty(scope, 'manager', descriptor)
  }
  tx.preflightApply()
  tx.apply()
  const proxy = new Proxy(f.manager, {
    getOwnPropertyDescriptor() {
      traps++
      throw Error('unexpected Manager descriptor trap')
    },
    get() {
      traps++
      throw Error('unexpected Manager getter trap')
    },
  })
  Object.defineProperty(scope, 'manager', { ...descriptor, value: proxy })
  try {
    assert.throws(() => join('installed'), /Scope Manager/)
    assert.equal(traps, 0)
  } finally {
    Object.defineProperty(scope, 'manager', descriptor)
  }
  join('installed')
  tx.preflightRollback()
  tx.rollback()
  join('rollback-complete')
  tx.discard()
})

test('capture-only existing GUID captures preserve genuine planning images through no-op apply undo and publication', async t => {
  const f = await fixture(['Food', 'Pc'], '8'.repeat(32), true, true, true)
  t.after(() => f.close())
  const h = f.references.handleFor(f.player),
    population = f.references.capturePlanningPopulation(),
    before = captureImageHash(f.references.snapshot()),
    allocation = f.references.allocationRevision()
  try {
    for (const publish of [false, true]) {
      const batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
        tx = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch)
      f.references.assertPlanningPopulation(population)
      tx.preflightApply()
      tx.apply()
      f.references.assertPlanningPopulation(population)
      assert.equal(f.references.allocationRevision() === allocation, true)
      assert.equal(captureImageHash(f.references.snapshot()), before)
      if (publish) tx.publish()
      else {
        tx.preflightRollback()
        tx.rollback()
        api.assertAuthorityRuntimeReferenceCapturesCommitJoined(f.references, tx, batch, 'rollback-complete')
      }
      tx.discard()
      f.references.discardCaptures(batch)
      f.references.assertPlanningPopulation(population)
      assert.equal(captureImageHash(f.references.snapshot()), before)
    }
  } finally {
    f.references.disposePlanningPopulation(population)
  }
})

// The actual native operand remains a genuine encoded Source item. These
// observers read only its reached scalar fields and never call References.
function sourceCaptureOperand(f: any) {
  const entity = f.entities.find((value: any) => value.item)
  assert.ok(entity)
  return entity
}
function sourceCaptureFence(item: any) {
  const parent = item.item.parent,
    location = item.item.invLocation
  let depth = 0
  const close = () => {
    assert.equal(item.item.parent, parent, 'owned capture parent operand changed')
    assert.equal(item.item.invLocation, location, 'owned capture inventory operand changed')
  }
  const review = <T,>(body: () => T): T => {
    close()
    depth++
    let value: T | undefined,
      failed = false,
      fault: unknown
    try {
      value = body()
    } catch (error) {
      failed = true
      fault = error
    } finally {
      depth--
    }
    try {
      close()
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'owned actual supplier and native operand close failed')
      throw error
    }
    if (failed) throw fault
    return value as T
  }
  return {
    review,
    get depth() {
      return depth
    },
    parent,
    location,
    close,
  }
}
function withSourceCaptureGet(f: any, body: (key: unknown) => void): () => void {
  const object = f.manager.entities,
    descriptor = Object.getOwnPropertyDescriptor(object, 'get'),
    get = Map.prototype.get
  Object.defineProperty(object, 'get', {
    configurable: true,
    writable: true,
    value: function (key: unknown) {
      body(key)
      return Reflect.apply(get, this, [key])
    },
  })
  return () => {
    if (descriptor) Object.defineProperty(object, 'get', descriptor)
    else Reflect.deleteProperty(object, 'get')
  }
}

test('genuine Source reference capture closes each actual member or lease supplier before a later current-map repair', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    h = f.references.handleFor(item),
    witness = sourceCaptureFence(item),
    before = captureImageHash(f.references.snapshot())
  let mutations = 0,
    repairs = 0
  const restore = withSourceCaptureGet(f, () => {
    if (witness.depth > 0 && mutations === 0) {
      mutations++
      item.item.parent = witness.parent === null ? 'owned changed parent' : null
    }
  })
  f.nativeMap.onRead = () => {
    if (mutations) {
      repairs++
      item.item.parent = witness.parent
    }
  }
  try {
    assert.throws(
      () => f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }], undefined, witness.review),
      /owned capture parent operand changed/,
    )
  } finally {
    restore()
    f.nativeMap.onRead = null
    item.item.parent = witness.parent
  }
  assert.equal(mutations, 1, 'an actual genuine Source member/allocation supplier ran')
  assert.equal(repairs, 0, 'later current-map supplier cannot repair the earlier fault')
  assert.equal(captureImageHash(f.references.snapshot()), before)
  const batch = f.references.prepareCaptures(
    [{ handle: h, previousSaved: Buffer.alloc(40) }],
    undefined,
    witness.review,
  )
  f.references.assertCaptures(batch, witness.review)
  const tx = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch, witness.review)
  tx.preflightApply(witness.review)
  tx.apply()
  tx.publish()
  tx.discard()
  assert.equal(
    captureImageHash(f.references.snapshot()),
    before,
    'existing Source GUID capture is an honest metadata no-op',
  )
})

test('genuine Source reference capture closes the actual current-map return before a later member repairs inventory state', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    h = f.references.handleFor(item),
    witness = sourceCaptureFence(item),
    before = captureImageHash(f.references.snapshot())
  let mutations = 0,
    repairs = 0,
    receiver: any
  f.nativeMap.onRead = (value: unknown) => {
    receiver = value
    if (!mutations) {
      mutations++
      item.item.invLocation = witness.location + 1
    }
  }
  const restore = withSourceCaptureGet(f, () => {
    if (mutations) {
      repairs++
      item.item.invLocation = witness.location
    }
  })
  try {
    assert.throws(
      () => f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }], undefined, witness.review),
      /owned capture inventory operand changed/,
    )
  } finally {
    restore()
    f.nativeMap.onRead = null
    item.item.invLocation = witness.location
  }
  assert.equal(mutations, 1)
  assert.equal(repairs, 0)
  assert.equal(
    Object.getOwnPropertyDescriptor(receiver, 'manager')?.value === f.manager,
    true,
    'actual current-map receiver is preserved',
  )
  assert.equal(captureImageHash(f.references.snapshot()), before)
  const retry = f.references.prepareCaptures(
    [{ handle: h, previousSaved: Buffer.alloc(40) }],
    undefined,
    witness.review,
  )
  f.references.assertCaptures(retry, witness.review)
})

test('genuine Source capture validation preparation and complete receipt preflight each use a fresh per-supplier fence', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    h = f.references.handleFor(item),
    witness = sourceCaptureFence(item),
    before = captureImageHash(f.references.snapshot())
  for (const operation of ['assert', 'prepare', 'preflight'] as const) {
    const batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
      tx = operation === 'preflight' ? api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch) : null
    let mutations = 0,
      repairs = 0
    const restore = withSourceCaptureGet(f, () => {
      if (witness.depth > 0 && !mutations) {
        mutations++
        item.item.parent = witness.parent === null ? 'owned changed parent' : null
      }
    })
    f.nativeMap.onRead = () => {
      if (mutations) {
        repairs++
        item.item.parent = witness.parent
      }
    }
    try {
      assert.throws(() => {
        if (operation === 'assert') f.references.assertCaptures(batch, witness.review)
        else if (operation === 'prepare')
          api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch, witness.review)
        else tx.preflightApply(witness.review)
      }, /owned capture parent operand changed/)
    } finally {
      restore()
      f.nativeMap.onRead = null
      item.item.parent = witness.parent
      if (tx) tx.discard()
    }
    assert.equal(mutations, 1, operation)
    assert.equal(repairs, 0, operation)
    assert.equal(captureImageHash(f.references.snapshot()), before)
    const honest = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch, witness.review)
    honest.preflightApply(witness.review)
    honest.apply()
    honest.rollback()
    honest.discard()
  }
})

test('genuine Source capture review cannot replace actual provider returns skip duplicate or retain supplier execution', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    h = f.references.handleFor(item),
    request = [{ handle: h, previousSaved: Buffer.alloc(40) }]
  const replaced = <T,>(body: () => T): T => {
      body()
      return { mapId: 'forged', nativeMapId: 999 } as T
    },
    actual = f.references.prepareCaptures(request, undefined, replaced)
  assert.equal(actual.references[0].saved.mapId, 1, 'review return cannot replace actual current-map provider result')
  const calls = f.nativeMap.calls
  let late: (() => unknown) | undefined
  assert.throws(
    () =>
      f.references.prepareCaptures(request, undefined, (body: () => unknown) => {
        late = body
        return undefined
      }),
    /exactly once synchronously/,
  )
  assert.ok(late)
  assert.throws(() => late!(), /exactly once synchronously/)
  assert.equal(f.nativeMap.calls, calls, 'escaped callback is revoked before it can call the supplier')
  const twice = <T,>(body: () => T): T => {
    const value = body()
    try {
      body()
    } catch {}
    return value
  }
  assert.throws(() => f.references.prepareCaptures(request, undefined, twice), /exactly once synchronously/)
  const retry = f.references.prepareCaptures(request, undefined, <T,>(body: () => T): T => body())
  f.references.assertCaptures(retry)
})

test('genuine Source capture retains thrown undefined even when a reviewer swallows it and supports an honest retry', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    h = f.references.handleFor(item),
    before = captureImageHash(f.references.snapshot())
  let calls = 0,
    threw = false,
    error: unknown
  f.nativeMap.onRead = () => {
    calls++
    throw undefined
  }
  const swallow = <T,>(body: () => T): T => {
    try {
      return body()
    } catch {
      return { forged: true } as T
    }
  }
  try {
    f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }], undefined, swallow)
  } catch (fault) {
    threw = true
    error = fault
  } finally {
    f.nativeMap.onRead = null
  }
  assert.equal(threw, true)
  assert.equal(error, undefined)
  assert.equal(calls, 1)
  assert.equal(captureImageHash(f.references.snapshot()), before)
  const independent = sourceCaptureFence(item)
  let combined: unknown
  f.nativeMap.onRead = () => {
    item.item.parent = independent.parent === null ? 'owned changed parent' : null
    throw undefined
  }
  try {
    f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }], undefined, independent.review)
  } catch (fault) {
    combined = fault
  } finally {
    f.nativeMap.onRead = null
    item.item.parent = independent.parent
  }
  assert.equal(combined instanceof AggregateError, true)
  assert.equal(
    (combined as AggregateError).errors.includes(undefined),
    true,
    'actual undefined remains alongside its independent scalar closing fault',
  )
  assert.equal(
    (combined as AggregateError).errors.some(
      value => value instanceof Error && value.message.includes('owned capture parent operand changed'),
    ),
    true,
  )
  assert.equal(captureImageHash(f.references.snapshot()), before)
  const witness = sourceCaptureFence(item),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }], undefined, witness.review)
  f.references.assertCaptures(batch, witness.review)
})

test('absent Source capture fence preserves legacy results source order and current-map callback count', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    h = f.references.handleFor(item),
    requests = [
      { handle: h, previousSaved: Buffer.alloc(40, 0x31) },
      { handle: f.references.handleFor(f.player), previousSaved: Buffer.alloc(40, 0x52) },
    ],
    start = f.nativeMap.calls,
    first = f.references.prepareCaptures(requests),
    count = f.nativeMap.calls - start,
    second = f.references.prepareCaptures(requests, undefined, undefined)
  assert.equal(captureImageHash(first.references), captureImageHash(second.references))
  assert.equal(f.nativeMap.calls - start, count * 2)
  f.references.assertCaptures(first)
  f.references.assertCaptures(second)
  assert.deepEqual(
    first.references.map((row: any) => [row.currentHandle.low, row.currentHandle.high]),
    requests.map(row => [row.handle.low, row.handle.high]),
  )
})

test('fenced Source lineage JSON copies complete hash inputs in native enumerable and index order without exposing authority', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    declaration = {
      id: item.sourcePath,
      sequence: 1,
      location: [item.base.location.x, item.base.location.y],
      terrainIdentity: null,
    },
    input = [declaration, 'owned template', 'owned source'],
    expected = JSON.stringify(input),
    copy = api.captureAuthorityReferenceSupplierJson(input)
  assert.equal(JSON.stringify(copy), expected)
  assert.equal(Object.getPrototypeOf(copy), null)
  assert.equal(Object.getPrototypeOf(copy[0]), null)
  assert.equal(Object.getPrototypeOf(copy[0].location), null)
  assert.deepEqual(Object.keys(copy[0]), Object.keys(declaration))
  assert.equal(copy[0] === declaration, false, 'copy contains DATA only and grants no Source member')
  const shared = { id: 'owned shared DATA' },
    aliases = api.captureAuthorityReferenceSupplierJson([shared, shared])
  assert.equal(JSON.stringify(aliases), JSON.stringify([shared, shared]))
})

test('fenced Source lineage DATA rejects Proxy accessors and nested or root inherited JSON callbacks before dispatch', () => {
  let calls = 0
  const accessor = Object.defineProperty({}, 'id', {
      enumerable: true,
      get() {
        calls++
        return 'changed'
      },
    }),
    proxy = new Proxy(
      { id: 'owned' },
      {
        get() {
          calls++
          return 'changed'
        },
        getPrototypeOf() {
          calls++
          return Object.prototype
        },
        ownKeys() {
          calls++
          return ['id']
        },
        getOwnPropertyDescriptor() {
          calls++
          return { value: 'changed', enumerable: true, configurable: true }
        },
      },
    ),
    ownCallback = {
      id: 'owned',
      toJSON() {
        calls++
        return { changed: true }
      },
    },
    ownAccessor = Object.defineProperty({ id: 'owned' }, 'toJSON', {
      get() {
        calls++
        return () => ({ changed: true })
      },
    })
  for (const value of [accessor, proxy, ownCallback, ownAccessor, [ownCallback], { nested: [ownAccessor] }])
    assert.throws(() => api.captureAuthorityReferenceSupplierJson(value), /reference supplier JSON/)
  const cyclic: any = {}
  cyclic.self = cyclic
  assert.throws(() => api.captureAuthorityReferenceSupplierJson(cyclic), /cyclic/)
  const descriptor = Object.getOwnPropertyDescriptor(Array.prototype, 'toJSON')
  Object.defineProperty(Array.prototype, 'toJSON', {
    configurable: true,
    get() {
      calls++
      return () => ({ changed: true })
    },
  })
  try {
    assert.throws(
      () => api.captureAuthorityReferenceSupplierJson([{ id: 'owned' }, 'template', 'source']),
      /JSON callbacks/,
    )
  } finally {
    if (descriptor) Object.defineProperty(Array.prototype, 'toJSON', descriptor)
    else Reflect.deleteProperty(Array.prototype, 'toJSON')
  }
  assert.equal(calls, 0, 'no output getter Proxy trap or JSON callback is used as an observation boundary')
})

test('genuine changed Source capture images cannot escape through an inherited index setter installed by a supplier review', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actor = f.entities.find((value: any) => value.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = captureImageHash(f.references.snapshot()),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    descriptor = Object.getOwnPropertyDescriptor(Array.prototype, '0'),
    define = Object.defineProperty,
    length = Object.getOwnPropertyDescriptor(Array.prototype, 'length')!,
    isProxy = (require('node:util').types as typeof import('node:util').types).isProxy
  let installed = false,
    imageLeaks = 0,
    tx: any
  const review = <T,>(body: () => T): T => {
    if (!installed) {
      installed = true
      define(Array.prototype, '0', {
        configurable: true,
        set(value: unknown) {
          if (
            value &&
            typeof value === 'object' &&
            !isProxy(value) &&
            Object.hasOwn(value, 'entry') &&
            Object.hasOwn(value, 'current')
          )
            imageLeaks++
          define(this, '0', { value, writable: true, enumerable: true, configurable: true })
        },
      })
    }
    return body()
  }
  try {
    tx = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch, review)
  } finally {
    if (descriptor) define(Array.prototype, '0', descriptor)
    else Reflect.deleteProperty(Array.prototype, '0')
    // Deleting an array index leaves its length changed.
    define(Array.prototype, 'length', length)
  }
  assert.equal(installed, true, 'a genuine Source supplier review ran')
  assert.equal(imageLeaks, 0, 'private Entry/current image rows never pass through a prototype setter')
  assert.ok(tx)
  tx.preflightApply()
  tx.apply()
  assert.equal(
    f.references.objectState(h).modified,
    1,
    'real Source NULL ID initialization created changed current images',
  )
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.equal(captureImageHash(f.references.snapshot()), before)
})

// New tests below retain full registration proofs; this helper prepares a real
// exact empty registration so selected readers can exercise both Map modes.
function selectedCandidate(f: any, unchanged = true) {
  const registration = unchanged ? f.manager.prepareUnchangedEntityRegistration() : f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    universe = api.captureAuthorityReferenceUniverse({ initial: f.initial, registration }),
    candidate = f.references.prepareUniverse(registry, universe, registration)
  return {
    registration,
    registry,
    candidate,
    read: (actor = f.player, phase = 'before', expected = registration) =>
      api.readAuthorityRuntimeReferenceCandidateSelectedMember(
        candidate.allocations,
        f.references,
        f.manager,
        registry,
        actor,
        phase,
        expected,
      ),
  }
}
async function fixture(
  names = TYPE_NAMES,
  worldNamespace = '1'.repeat(32),
  numericMap = true,
  realMaps = false,
  fixedInitialStructure = false,
  fixedExcludedPrototypes?: readonly number[],
  observeReferenceScope?: (scope: unknown) => void,
) {
  const documents = new Map(
    names.map((type, index) => [
      String(1000 + index),
      { Base: { type, prototype: 1000 + index, location: [10 + index, 20 + index], offset: [0, 0], flags: [] } },
    ]),
  )
  if (!names.includes('Pc'))
    documents.set('16086', { Base: { type: 'Pc', prototype: 16086, location: [5, 6], offset: [0, 0], flags: [] } })
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents.get(id))
        },
      },
    })
  for (const id of documents.keys()) await manager.loadPrototype(id, id)
  const world = realMaps ? { events, entityManager: manager, gameEngine: manager.gameEngine } : { events },
    a: any = realMaps ? new api.GameMap(world, 'A') : { id: 'A', entityManager: manager, world, engine: { events } },
    b: any = realMaps ? new api.GameMap(world, 'B') : { id: 'B', entityManager: manager, world, engine: { events } },
    maps = new Map([
      ['A', a],
      ['B', b],
    ])
  const scope = api.bindAuthorityWorld(maps, a),
    entities: any[] = []
  for (const [index, [id, document]] of [...documents].entries()) {
    const entity = await manager.newEntity(document.Base.type === 'Pc' ? '0' : `owned:${index}`, {
      Base: { prototype: Number(id) },
    })
    entity.sourcePath = `owned/${document.Base.type}/${id}.json`
    entity.map = index % 2 ? a : b
    entities.push(entity)
  }
  const player = entities.find(e => e.base.type === 'Pc'),
    initial = api.captureAuthorityReferenceInitialWorld({
      manager,
      maps,
      player,
      modernInitial: entities.filter(e => e !== player),
      contentIdentity: CONTENT,
      fixedInitialStructure,
      ...(fixedExcludedPrototypes ? { fixedStructureExcludedPrototypes: fixedExcludedPrototypes } : {}),
    })
  const mint = () => api.captureAuthorityReferenceUniverse({ initial }),
    universe = mint(),
    references = new api.References({
      manager,
      maps,
      universe,
      namespace: worldNamespace,
      contentIdentity: CONTENT,
      ...(numericMap
        ? {
            currentMap: observeReferenceScope
              ? function (this: unknown) {
                  observeReferenceScope(this)
                  return { mapId: scope.activeMap.id, nativeMapId: scope.activeMap === a ? 1 : 2 }
                }
              : () => ({ mapId: scope.activeMap.id, nativeMapId: scope.activeMap === a ? 1 : 2 }),
          }
        : {}),
    })
  return {
    documents,
    manager,
    a,
    b,
    maps,
    scope,
    entities,
    player,
    initial,
    mint,
    universe,
    references,
    byType: (type: string) => entities.find(e => e.base.type === type),
    close() {
      references.dispose()
      initial.dispose()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    },
  }
}
function rowFor(f: any, e: any) {
  const h = f.references.handleFor(e)
  assert.ok(h)
  return f.references.snapshot().rows.find((row: any) => sameHandle(row.handle, h))
}

test('protected initial references retain fresh name, map, registry and private lifetime checks', async t => {
  const f = await fixture(['Pc', 'Scenery'], 'c'.repeat(32), true, true, true)
  t.after(() => f.close())
  const actor = f.byType('Scenery'),
    h = f.references.handleFor(actor),
    snapshot = f.references.snapshot(),
    recipe = f.references.createPopulationReview(
      f.entities.map((entity: any) => {
        const handle = f.references.handleFor(entity),
          row = snapshot.rows.find((value: any) => sameHandle(value.handle, handle))
        return { actor: entity, key: row.key, incarnation: row.incarnation }
      }),
    )
  actor.base.flags.add('Off')
  actor.base.location.x++
  f.references.assertPopulationReview(recipe)
  assert.equal(f.references.allocationRow(h).actor === actor, true)
  const token = actor.components[0],
    name = Object.getOwnPropertyDescriptor(token, 'componentName')!
  try {
    Object.defineProperty(token, 'componentName', { ...name, value: 'ChangedBase' })
    assert.equal(f.references.handleFor(actor), null)
    assert.throws(() => f.references.assertPopulationReview(recipe), /component token name changed/)
  } finally {
    Object.defineProperty(token, 'componentName', name)
  }
  const map = actor.map
  actor.map = { id: map.id, entityManager: f.manager }
  assert.throws(() => f.references.assertPopulationReview(recipe), /binding changed|map changed|foreign current map/)
  actor.map = map
  f.references.assertPopulationReview(recipe)
  const validHandle = api.OriginalObjectPool.prototype.isValidHandle
  let mapReads = 0
  api.OriginalObjectPool.prototype.isValidHandle = function (value: any) {
    if (sameHandle(value, h))
      actor.map = {
        get id() {
          mapReads++
          return map.id
        },
        entityManager: f.manager,
      }
    return Reflect.apply(validHandle, this, [value])
  }
  try {
    assert.throws(() => f.references.assertPopulationReview(recipe), /population current map changed/)
  } finally {
    api.OriginalObjectPool.prototype.isValidHandle = validHandle
    actor.map = map
  }
  assert.equal(mapReads, 1, 'the fallback rereads a map supplied during cache validation')
  f.references.assertPopulationReview(recipe)
  f.manager.entities.set('alias', actor)
  assert.throws(() => f.references.assertPopulationReview(recipe), /membership changed/)
  f.manager.entities.delete('alias')
  f.manager.removeEntity(actor)
  f.manager.entities.set(actor.id, actor)
  assert.equal(f.references.handleFor(actor), null)
  assert.throws(() => f.references.assertPopulationReview(recipe), /expired allocation/)
  f.manager.entities.delete(actor.id)
})

test('capture prefixes initialize genuine NULL IDs off-world and commit dirty bytes/cache only with the final universe', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actor = f.entities.find((e: any) => e.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = f.references.snapshot(),
    slot = Buffer.alloc(40, 0x6b)
  const prefix = f.references.prepareCaptures([{ handle: h, previousSaved: slot }])
  assert.equal(prefix.references[0].saved.rawObjectId.slice(0, 4), '0300')
  assert.equal(prefix.references[0].saved.reservedTail, '6b6b6b6b')
  slot.fill(0)
  assert.deepEqual(f.references.snapshot(), before, 'preparation leaves current IDs and cache unchanged')
  const tx = f.references.prepareUniverse(f.manager.entities, f.mint(), undefined, prefix)
  tx.preflightApply()
  tx.apply()
  assert.equal(f.references.objectState(h).currentObjectId, prefix.references[0].saved.rawObjectId)
  assert.equal(f.references.objectState(h).modified, 1)
  assert.equal(f.references.snapshot().cacheInsertions.length, before.cacheInsertions.length + 1)
  assert.throws(() => f.references.assertCaptures(prefix), /superseded/)
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.deepEqual(f.references.snapshot(), before, 'rollback removes the entire lazy-ID capture prefix')
})
test('capture prefixes append in source order without reinitializing an earlier object and join a single commit', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actors = f.entities.filter((e: any) => e.base.type === 'Scenery').slice(0, 2),
    a = f.references.handleFor(actors[0]),
    b = f.references.handleFor(actors[1]),
    before = f.references.snapshot()
  const first = f.references.prepareCaptures([{ handle: a, previousSaved: Buffer.alloc(40, 0x41) }])
  const second = f.references.prepareCaptures(
    [
      { handle: b, previousSaved: Buffer.alloc(40, 0x42) },
      { handle: a, previousSaved: Buffer.alloc(40, 0x43) },
    ],
    first,
  )
  assert.equal(second.references.length, 3)
  assert.equal(second.references[0].saved.rawObjectId, second.references[2].saved.rawObjectId)
  assert.deepEqual(
    second.references.map((r: any) => r.saved.reservedTail),
    ['41414141', '42424242', '43434343'],
  )
  assert.deepEqual(f.references.snapshot(), before)
  const tx = f.references.prepareUniverse(f.manager.entities, f.mint(), undefined, second)
  f.references.discardCaptures(first)
  f.references.discardCaptures(second)
  assert.throws(() => f.references.assertCaptures(second), /discarded/)
  tx.preflightApply()
  tx.apply()
  tx.publish()
  tx.discard()
  assert.equal(
    f.references.snapshot().cacheInsertions.length,
    before.cacheInsertions.length + 2,
    'same object appends no duplicate getter insertion',
  )
})
test('a late capture-prefix fault never leaks completed ObjectID/cache writes or destroys the earlier token', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actor = f.entities.find((e: any) => e.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = f.references.snapshot()
  f.nativeMap.failAt = f.nativeMap.calls + 2
  assert.throws(
    () => f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    /owned candidate map fault/,
  )
  assert.deepEqual(f.references.snapshot(), before)
  f.nativeMap.failAt = 0
  const first = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }])
  assert.throws(
    () => f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(39) }], first),
    /saved reference/,
  )
  f.references.assertCaptures(first)
  assert.equal(first.references.length, 1)
  assert.deepEqual(f.references.snapshot(), before)
})
test('capturing a held Food before destruction retains its reference while the final physical outcome is Destroyed', async t => {
  const f = await fixture(['Food', 'Pc'])
  t.after(() => f.close())
  const food = f.byType('Food'),
    h = f.references.handleFor(food),
    prefix = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }])
  const tx = f.references.prepareUniverse(f.manager.entities, f.mint(), undefined, prefix)
  tx.preflightApply()
  food.base.flags.add('Destroyed')
  tx.apply()
  assert.equal(prefix.references[0].saved.rawObjectId, rowFor(f, food).rawObjectId)
  assert.notEqual(
    prefix.references[0].saved.rawObjectId.slice(16, 24),
    'efbeefbe',
    'capture was not postponed until destruction',
  )
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  food.base.flags.remove('Destroyed')
})
test('capture-prefix current field facts reject changed poses/maps and copied or foreign proof objects', async t => {
  const f = await sourceHistoryFixture(),
    other = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => other.close())
  const actor = f.entities.find((e: any) => e.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    prefix = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }])
  assert.throws(() => f.references.assertCaptures({ ...prefix }), /foreign/)
  assert.throws(() => other.references.assertCaptures(prefix), /foreign/)
  const x = actor.base.location.x,
    y = actor.base.location.y
  actor.base.location.set(x + 1, y)
  assert.throws(() => f.references.assertCaptures(prefix), /input changed/)
  actor.base.location.set(x, y)
  f.references.assertCaptures(prefix)
  f.references.dispose()
  assert.throws(() => f.references.assertCaptures(prefix), /foreign|discarded|disposed/)
})
test('capture-prefix admission rejects getters and proxy inputs before their behavior runs', async t => {
  const f = await fixture(['Pc'])
  t.after(() => f.close())
  const h = f.references.handleFor(f.player)
  let calls = 0
  const requests: any[] = []
  Object.defineProperty(requests, '0', {
    get() {
      calls++
      throw Error('getter')
    },
    configurable: true,
  })
  requests.length = 1
  assert.throws(() => f.references.prepareCaptures(requests), /own data/)
  const proxy = new Proxy([{ handle: h, previousSaved: Buffer.alloc(40) }], {
    getPrototypeOf() {
      calls++
      throw Error('trap')
    },
  })
  assert.throws(() => f.references.prepareCaptures(proxy), /requests/)
  assert.throws(
    () =>
      f.references.prepareCaptures([
        {
          handle: h,
          previousSaved: new Proxy(Buffer.alloc(40), {
            get() {
              calls++
              throw Error('trap')
            },
          }),
        },
      ]),
    /saved reference/,
  )
  assert.equal(calls, 0)
})
test('capture joins authenticate the exact prepared participant and batch through installation but expire on publication', async t => {
  const f = await fixture(['Food', 'Pc'])
  t.after(() => f.close())
  const prefix = f.references.prepareCaptures([
      { handle: f.references.handleFor(f.player), previousSaved: Buffer.alloc(40) },
    ]),
    other = f.references.prepareCaptures([
      { handle: f.references.handleFor(f.byType('Food')), previousSaved: Buffer.alloc(40) },
    ]),
    tx = f.references.prepareUniverse(f.manager.entities, f.mint(), undefined, prefix),
    check = (prepared: any, batch: any) => api.assertAuthorityRuntimeReferenceCapturesJoined(prepared, batch)
  check(tx, prefix)
  assert.throws(() => check(tx, { ...prefix }), /foreign/)
  assert.throws(() => check(tx, other), /foreign/)
  let reads = 0
  assert.throws(
    () =>
      check(
        new Proxy(tx, {
          get() {
            reads++
            throw Error('trap')
          },
        }),
        prefix,
      ),
    /unminted/,
  )
  assert.throws(() => check({ ...tx }, prefix), /unminted/)
  assert.equal(reads, 0)
  const without = f.references.prepareUniverse(f.manager.entities, f.mint())
  assert.throws(() => check(without, prefix), /foreign/)
  without.discard()
  f.references.discardCaptures(prefix)
  assert.throws(() => f.references.assertCaptures(prefix), /discarded/)
  check(tx, prefix)
  tx.preflightApply()
  tx.apply()
  check(tx, prefix)
  tx.publish()
  assert.throws(() => check(tx, prefix), /expired/)
  tx.discard()
})
test('capture joins expire on rollback or discarded preparation and cannot authorize a competing reference epoch', async t => {
  const f = await fixture(['Pc'])
  t.after(() => f.close())
  const prefix = f.references.prepareCaptures([
      { handle: f.references.handleFor(f.player), previousSaved: Buffer.alloc(40) },
    ]),
    tx = f.references.prepareUniverse(f.manager.entities, f.mint(), undefined, prefix)
  tx.preflightApply()
  tx.apply()
  tx.preflightRollback()
  tx.rollback()
  assert.throws(() => api.assertAuthorityRuntimeReferenceCapturesJoined(tx, prefix), /expired/)
  tx.discard()
  const next = f.references.prepareCaptures([
      { handle: f.references.handleFor(f.player), previousSaved: Buffer.alloc(40) },
    ]),
    abandoned = f.references.prepareUniverse(f.manager.entities, f.mint(), undefined, next)
  abandoned.discard()
  assert.throws(() => api.assertAuthorityRuntimeReferenceCapturesJoined(abandoned, next), /expired/)
  const pending = f.references.prepareUniverse(f.manager.entities, f.mint(), undefined, next),
    winner = f.references.prepareUniverse(f.manager.entities, f.mint())
  winner.preflightApply()
  winner.apply()
  winner.publish()
  winner.discard()
  assert.throws(() => api.assertAuthorityRuntimeReferenceCapturesJoined(pending, next), /expired|superseded/)
  pending.discard()
})

test('a genuine candidate member reader reviews only its exact allocation and expires with the candidate phase', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const registry = f.manager.entities,
    tx = f.references.prepareUniverse(registry, f.mint()),
    read = (actor: any, phase = 'before') =>
      api.readAuthorityRuntimeReferenceCandidateMember(tx.allocations, f.references, f.manager, registry, actor, phase),
    original = f.manager.prototypes.get.bind(f.manager.prototypes),
    seen: string[] = []
  f.manager.prototypes.get = (key: string) => {
    seen.push(key)
    return original(key)
  }
  const member = read(f.player)
  assert.equal(member.actor === f.player, true)
  assert.equal(member.row.typeId, 15)
  assert.deepEqual(
    [...new Set(seen)],
    [String(f.player.base.prototype)],
    'per-owner seed review must not walk unrelated prototypes',
  )
  f.manager.prototypes.get = original
  assert.equal(read({ ...f.player }) === null, true, 'a structural actor copy grants no candidate allocation')
  assert.throws(
    () =>
      api.readAuthorityRuntimeReferenceCandidateMember(
        { ...tx.allocations },
        f.references,
        f.manager,
        registry,
        f.player,
      ),
    /unminted/,
  )
  assert.throws(
    () =>
      api.readAuthorityRuntimeReferenceCandidateMember(
        tx.allocations,
        f.references,
        f.manager,
        new Map(registry),
        f.player,
      ),
    /foreign|unminted/,
  )
  assert.throws(() => read(f.player, 'installed'), /not installed/)
  tx.preflight()
  tx.apply()
  assert.equal(read(f.player, 'installed').actor === f.player, true)
  assert.throws(() => read(f.player), /superseded/)
  tx.publish()
  tx.discard()
  assert.throws(() => read(f.player, 'installed'), /expired|unminted/)
})

test('one namespace covers all eighteen exact native types across maps without granting raw IDs execution', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const handles = new Set<string>()
  for (const entity of f.entities) {
    const handle = f.references.handleFor(entity),
      row = rowFor(f, entity),
      resolved = f.references.resolve(handle)
    assert.equal(resolved.entity === entity, true, 'resolved allocation')
    assert.equal(resolved.typeId, TYPE_NAMES.indexOf(entity.base.type))
    handles.add(`${handle.low}:${handle.high}`)
    assert.equal(f.references.lookupCurrent(Buffer.from(row.rawObjectId, 'hex'), entity.map.id).executable, true)
    assert.equal(f.references.lookupCurrent(Buffer.from(row.rawObjectId, 'hex'), entity.map === f.a ? 'B' : 'A'), null)
  }
  assert.equal(handles.size, 18)
  assert.equal(f.references.snapshot().pool.liveCount, 18)
  assert.equal(f.references.resolve({ low: 0, high: 0 }), null)
  assert.equal(f.references.isValidHandle({ low: 0, high: 0 }), true)
  assert.throws(
    () => new api.References({ manager: f.manager, maps: f.maps, universe: { ...f.universe } }),
    /unminted|disposed/,
  )
  assert.throws(() => f.references.lookupCurrent(new Proxy(Buffer.alloc(24), {}), 'A'), /byte array/)
  assert.throws(() => f.references.lookupCurrent(new Uint16Array(12), 'A'), /byte array/)
})

test('a Manager-minted unchanged registration preserves collections and rejects copied authority staged claims and allocation ABA', async t => {
  const f = await fixture(['Pc', 'Generic'])
  t.after(() => f.close())
  const registry = f.manager.entities,
    registration = f.manager.prepareUnchangedEntityRegistration(),
    allocation = f.manager.stageEntity('pending', { Base: { prototype: f.player.base.prototype } })
  assert.equal(registration.entities.length, 0)
  assert.equal(registration.entityRegistry === registry, true)
  assert.throws(() => f.manager.assertStagedEntityRegistration(allocation.entity, registration), /genuine/)
  allocation.dispose()
  let invoked = 0
  assert.throws(
    () =>
      f.manager.assertStagedRegistration({
        ...registration,
        preflight() {
          invoked++
        },
      }),
    /genuine/,
  )
  assert.equal(invoked, 0)
  f.manager.assertStagedRegistration(registration)
  registration.apply()
  assert.equal(f.manager.entities === registry, true)
  registration.rollback()
  assert.equal(f.manager.entities === registry, true)
  assert.throws(() => registration.preflight(), /finished/)
  const stale = f.manager.prepareUnchangedEntityRegistration(),
    entity = f.byType('Generic'),
    id = entity.id,
    sourcePath = entity.sourcePath,
    prototype = entity.base.prototype,
    map = entity.map
  f.manager.removeEntity(entity)
  const replacement = await f.manager.newEntity(id, { Base: { prototype } })
  replacement.sourcePath = sourcePath
  replacement.map = map
  assert.equal(replacement === entity, true, 'real pooled Entity reuse preserves apparent row identity')
  assert.equal(f.manager.entities === registry, true)
  assert.throws(() => f.manager.assertStagedRegistration(stale), /superseded/)
})

test('the existing Keyring spelling preserves its exact type while using native type twelve', async t => {
  const f = await fixture(['Keyring', 'Pc'])
  t.after(() => f.close())
  const entity = f.byType('Keyring'),
    row = rowFor(f, entity)
  assert.equal(row.type, 'Keyring')
  assert.equal(row.typeId, 12)
  const saved = f.references.snapshot(),
    next = f.references.prepareRestore(saved, f.manager.entities, f.mint())
  next.preflight()
  next.apply()
  next.publish()
  next.discard()
  assert.equal(f.references.resolve(f.references.handleFor(entity)).typeId, 12)
})

test('allocation revisions are opaque world-owned witnesses and rollback restores the prior witness', async t => {
  const f = await fixture(['Pc']),
    other = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => other.close())
  const before = f.references.allocationRevision()
  assert.equal(Object.isFrozen(before), true)
  assert.deepEqual(Reflect.ownKeys(before), [])
  assert.equal(f.references.allocationRevision() === before, true)
  assert.equal(other.references.allocationRevision() === before, false)
  f.references.currentObjectId(f.references.handleFor(f.player))
  assert.equal(
    f.references.allocationRevision() === before,
    true,
    'reading current identity is not an allocation-table replacement',
  )
  const pending = f.references.prepareUniverse(f.manager.entities, f.mint())
  pending.preflightApply()
  assert.equal(f.references.allocationRevision() === before, true, 'a prepared table is not live')
  pending.apply()
  const after = f.references.allocationRevision()
  assert.equal(after === before, false)
  assert.deepEqual(Reflect.ownKeys(after), [])
  pending.preflightRollback()
  pending.rollback()
  pending.discard()
  assert.equal(f.references.allocationRevision() === before, true)
  const restore = f.references.prepareRestore(f.references.snapshot(), f.manager.entities, f.mint())
  restore.preflightApply()
  restore.apply()
  restore.publish()
  restore.discard()
  assert.equal(f.references.allocationRevision() === before, false, 'restore requires readers to review the new table')
})

test('capture uses the exact native static predicate, preserves unwritten bytes, and keeps Off distinct from Destroyed', async t => {
  const f = await fixture()
  t.after(() => f.close())
  for (const entity of f.entities) {
    f.scope.activeMap = entity.map
    const h = f.references.handleFor(entity),
      saved = f.references.capture(h, Buffer.alloc(40, 0x6d)),
      type = TYPE_NAMES.indexOf(entity.base.type)
    const isStatic = [0, 1, 3, 17].includes(type)
    assert.deepEqual(
      saved.saved.location,
      isStatic ? { low: entity.base.location.y, high: entity.base.location.x } : { low: 0, high: 0 },
    )
    assert.equal(saved.saved.mapId, entity.map === f.a ? 1 : 2)
    assert.equal(saved.saved.reservedTail, '6d6d6d6d')
    assert.equal(saved.saved.rawObjectId, rowFor(f, entity).rawObjectId)
    entity.base.flags.add('Dynamic')
    assert.deepEqual(f.references.recapture(saved).saved.location, { low: 0, high: 0 })
    entity.base.flags.remove('Dynamic')
    entity.base.flags.add('Off')
    assert.equal(f.references.isValidHandle(h), true)
    assert.equal(f.references.capture(h, Buffer.alloc(40)).saved.rawObjectId, rowFor(f, entity).rawObjectId)
    entity.base.flags.add('Destroyed')
    const dead = f.references.capture(h, Buffer.alloc(40, 0x6d))
    assert.equal(f.references.isValidHandle(h), true)
    assert.equal(f.references.resolve(h).entity === entity, true, 'Destroyed remains an allocation')
    assert.equal(dead.saved.rawObjectId.slice(0, 4), '0000')
    assert.equal(dead.saved.rawObjectId.slice(16, 24), 'efbeefbe')
    assert.deepEqual(dead.saved.location, { low: 0, high: 0 })
    assert.equal(dead.saved.mapId, 0)
    assert.equal(dead.saved.reservedTail, '6d6d6d6d')
    entity.base.flags.clear()
  }
  const empty = f.references.capture({ low: 0, high: 0 }, Buffer.alloc(40, 0x35))
  assert.equal(empty.saved.rawObjectId.slice(0, 4), '0000')
  assert.equal(empty.saved.rawObjectId.slice(4), '35'.repeat(22))
})

test('missing numeric map bindings allow construction and saving but fail only the reached ordinary capture path', async t => {
  const f = await fixture(['Pc'], undefined, false)
  t.after(() => f.close())
  assert.equal(f.references.snapshot().rows.length, 1)
  const h = f.references.handleFor(f.player)
  assert.throws(() => f.references.capture(h, Buffer.alloc(40)), /current-map binding/)
  f.player.base.flags.add('Destroyed')
  assert.equal(f.references.capture(h, Buffer.alloc(40)).saved.mapId, 0)
  assert.equal(f.references.capture({ low: 0, high: 0 }, Buffer.alloc(40)).saved.mapId, 0)
})

test('a physical map move retains its handle and moves cache membership only with the final installed world', async t => {
  const f = await fixture(['Pc', 'Generic'])
  t.after(() => f.close())
  const e = f.player,
    h = f.references.handleFor(e),
    before = rowFor(f, e),
    source = e.map,
    target = source === f.a ? f.b : f.a
  const next = f.references.prepareUniverse(f.manager.entities, f.mint())
  next.preflight()
  e.map = target
  e.base.location.set(31, 32)
  next.apply()
  assert.equal(sameHandle(f.references.handleFor(e), h), true)
  assert.equal(rowFor(f, e).mapId, target.id)
  assert.equal(f.references.lookupCurrent(Buffer.from(before.rawObjectId, 'hex'), source.id), null)
  assert.equal(f.references.lookupCurrent(Buffer.from(before.rawObjectId, 'hex'), target.id).executable, true)
  next.preflightRollback()
  next.rollback()
  e.map = source
  assert.equal(sameHandle(f.references.handleFor(e), h), true)
  assert.equal(rowFor(f, e).mapId, source.id)
  next.discard()
})

test('publication retires callback reservations and superseding applied worlds cannot roll back through newer epochs', async t => {
  const f = await fixture(['Pc'])
  t.after(() => f.close())
  const firstUniverse = f.mint(),
    first = f.references.prepareUniverse(f.manager.entities, firstUniverse)
  first.preflight()
  first.apply()
  const secondUniverse = f.mint(),
    second = f.references.prepareUniverse(f.manager.entities, secondUniverse)
  second.preflight()
  second.apply()
  assert.throws(() => first.rollback(), /expired|superseded/)
  first.discard()
  first.discard()
  assert.throws(
    () => api.readAuthorityReferenceUniverse(f.universe, f.manager, f.manager.entities),
    /unminted|disposed/,
  )
  assert.equal(
    api.readAuthorityReferenceUniverse(firstUniverse, f.manager, f.manager.entities).length,
    1,
    'new rollback baseline remains live',
  )
  second.publish()
  second.discard()
  second.discard()
  assert.throws(() => second.rollback(), /expired|published/)
  assert.throws(
    () => api.readAuthorityReferenceUniverse(firstUniverse, f.manager, f.manager.entities),
    /unminted|disposed/,
  )
  assert.equal(
    api.readAuthorityReferenceUniverse(secondUniverse, f.manager, f.manager.entities).length,
    1,
    'published current universe remains live',
  )
  assert.equal(
    f.references.resolve(f.references.handleFor(f.player)).entity === f.player,
    true,
    'publication keeps allocation',
  )
})

test('prepared candidates require preflight and rollback epochs prevent stale candidate ABA', async t => {
  const f = await fixture(['Pc'])
  t.after(() => f.close())
  const a = f.references.prepareUniverse(f.manager.entities, f.mint()),
    b = f.references.prepareUniverse(f.manager.entities, f.mint())
  assert.throws(() => a.apply(), /prior preflight/)
  a.preflight()
  b.preflight()
  a.apply()
  a.rollback()
  assert.throws(() => b.apply(), /expired|superseded/)
  a.discard()
  b.discard()
  assert.equal(f.references.handleFor(f.player) !== null, true)
})

test('fresh restore adopts the saved namespace and pool while remapping handles to exact fresh allocations', async t => {
  const old = await fixture(['Pc', 'Generic']),
    fresh = await fixture(['Pc', 'Generic'], '2'.repeat(32))
  t.after(() => old.close())
  t.after(() => fresh.close())
  const saved = old.references.snapshot(),
    before = fresh.references.snapshot(),
    prepare = fresh.references.prepareRestore(saved, fresh.manager.entities, fresh.mint())
  assert.equal(fresh.references.snapshot().namespace, '2'.repeat(32))
  prepare.preflight()
  prepare.apply()
  assert.equal(fresh.references.snapshot().namespace, saved.namespace)
  assert.equal(fresh.references.identity, old.references.identity)
  for (const row of saved.rows) {
    const e = fresh.entities.find(e => e.base.type === row.type)
    assert.equal(fresh.references.resolve(row.handle).entity === e, true, 'fresh exact allocation')
    assert.equal(rowFor(fresh, e).rawObjectId, row.rawObjectId)
  }
  prepare.rollback()
  assert.equal(fresh.references.snapshot().namespace, before.namespace)
  prepare.discard()
  const wrong = structuredClone(saved)
  wrong.rows[0].rawObjectId = '02' + '00'.repeat(23)
  assert.throws(
    () => fresh.references.prepareRestore(wrong, fresh.manager.entities, fresh.mint()),
    /codec|lineage|ObjectID/,
  )
  const missing = structuredClone(saved)
  missing.rows.pop()
  assert.throws(() => fresh.references.prepareRestore(missing, fresh.manager.entities, fresh.mint()), /omitted|pool/)
})

test('pooled Entity reuse never rebinds a stale handle, prepared callback, or modern initial lineage', async t => {
  const f = await fixture(['Pc', 'Generic'])
  t.after(() => f.close())
  const e = f.byType('Generic'),
    h = f.references.handleFor(e),
    raw = rowFor(f, e).rawObjectId,
    id = e.id,
    sourcePath = e.sourcePath,
    prototype = e.base.prototype
  const pending = f.references.prepareUniverse(f.manager.entities, f.mint())
  pending.preflight()
  f.manager.removeEntity(e)
  const next = await f.manager.newEntity(id, { Base: { prototype } })
  next.sourcePath = sourcePath
  next.map = f.a
  assert.equal(next === e, true, 'fixture witnesses real pooled Entity reuse')
  assert.equal(f.references.isValidHandle(h), false)
  assert.equal(f.references.resolve(h), null)
  assert.equal(f.references.lookupCurrent(Buffer.from(raw, 'hex'), 'A'), null)
  assert.throws(() => pending.apply(), /lease|allocation|binding/)
  pending.discard()
  assert.throws(() => f.mint(), /allocation|lease|binding/)
  f.references.dispose()
  assert.throws(() => f.references.snapshot(), /disposed/)
  assert.throws(() => pending.preflight(), /disposed/)
})

async function sourceFixture(worldNamespace = '3'.repeat(32), fixedInitialStructure = false, ownedRegistry = false) {
  const source = native.createOriginalNativeGroundCensusFixture(),
    files = new Map<string, Buffer>(),
    events = new EventEmitter()
  for (const [name, bytes] of source.output.files) files.set(name, Buffer.from(bytes))
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sources = [
    ...source.bundle.sectorSources,
    source.bundle.aggregateSource,
    ...source.bundle.prototypeSources,
  ].map((row, index) => ({ ...put(`OriginalGround/${index}.bin`, row.bytes), sourceEntry: row.sourceEntry }))
  const document = {
    format: 'openarcanum-original-ground-sources',
    version: 2,
    maps: [{ mapId: native.MAP, census: put(`${native.MAP}/OriginalGroundCensus.json`, source.census), sources }],
  }
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(name: string) {
        const bytes = files.get(name)
        return bytes ? JSON.parse(bytes.toString()) : null
      },
    },
  })
  for (const row of source.output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  const map: any = { id: native.MAP, entityManager: manager, world: { events }, engine: { events } },
    entries: any[] = []
  for (const [index, row] of source.output.entities.entities.entries()) {
    const entity = await manager.newEntity('source:' + index, JSON.parse(files.get(row.relativePath)!.toString()))
    entity.sourcePath = row.relativePath
    entity.map = map
    entries.push({ entity, role: 'source' })
  }
  const content = await api.loadOriginalGroundSources(document, {
    world: () => entries,
    region: () => source.census.loadedSectorRegion,
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      const bytes = files.get(name)
      return bytes ? JSON.parse(bytes.toString()) : undefined
    },
    async listFiles() {
      return []
    },
  })
  const baseline = api.captureOriginalGroundReferences(
      content,
      manager,
      entries.map(row => row.entity),
    ),
    initialRuntime = api.captureOriginalRuntimeReferences(
      content,
      baseline,
      manager,
      entries.map(row => row.entity),
    ),
    initialRows = api.captureOriginalRuntimeInitialRows(initialRuntime)
  const pc = { Base: { type: 'Pc', prototype: 900001, location: [5, 6], offset: [0, 0], flags: [] } }
  files.set('ownedPc.json', Buffer.from(JSON.stringify(pc)))
  await manager.loadPrototype('900001', 'ownedPc.json')
  const player = await manager.newEntity('0', { Base: { prototype: 900001 } })
  player.sourcePath = 'ownedPc.json'
  player.map = map
  if (ownedRegistry) manager.enableAuthorityRegistry()
  const excluded = entries.filter(row => row.entity.item).map(row => row.entity.base.prototype)
  // The owned-roster case uses the last member as a mutable supplier.
  if (ownedRegistry) excluded.push(player.base.prototype)
  const maps = new Map([[map.id, map]]),
    initial = api.captureAuthorityReferenceInitialWorld({
      manager,
      maps,
      player,
      modernInitial: [],
      contentIdentity: CONTENT,
      sourceRows: initialRows,
      ...(fixedInitialStructure ? { fixedInitialStructure: true, fixedStructureExcludedPrototypes: excluded } : {}),
    }),
    universe = api.captureAuthorityReferenceUniverse({ initial })
  const references = new api.References({
    manager,
    maps,
    universe,
    initialRows,
    contentIdentity: CONTENT,
    namespace: worldNamespace,
    currentMap: () => ({ mapId: map.id, nativeMapId: 1 }),
  })
  const result = {
    source,
    content,
    manager,
    map,
    maps,
    entries,
    baseline,
    initialRuntime,
    initialRows,
    initial,
    references,
    player,
    universe,
    close() {
      references.dispose()
      initial.dispose()
      initialRuntime.dispose()
      baseline.dispose()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      files.clear()
      entries.length = 0
      for (const key of Reflect.ownKeys(result)) Reflect.deleteProperty(result, key)
    },
  }
  return result
}

test('an owned roster rechecks earlier Source maps and mutable IDs after a later member supplier', async t => {
  const f = await sourceFixture('3'.repeat(32), true, true)
  t.after(() => f.close())
  const actor = f.entries.find(row => api.getFixedAllocationStructure(f.manager, row.entity))!.entity
  const mutable = f.entries.find(row => !api.getFixedAllocationStructure(f.manager, row.entity))!.entity
  const recipe = f.references.createPopulationReview(populationExpected(f))
  f.references.assertPopulationReview(recipe)
  assert.equal(api.getFixedAllocationStructure(f.manager, f.player), null)
  const map = f.map,
    original = Object.getOwnPropertyDescriptor(f.player, 'map')!,
    id = mutable.id
  const lateChanges = [
    {
      change: () => {
        actor.map = { ...map, entityManager: null }
      },
      restore: () => {
        actor.map = map
      },
      fault: /initial source row does not approve/,
    },
    {
      change: () => {
        mutable.id = 'changed-by-a-later-member'
      },
      restore: () => {
        mutable.id = id
      },
      fault: /retained roster membership changed/,
    },
  ]
  for (const { change, restore, fault } of lateChanges) {
    Object.defineProperty(f.player, 'map', {
      configurable: true,
      get() {
        change()
        return map
      },
    })
    try {
      assert.throws(() => f.references.assertPopulationReview(recipe), fault)
    } finally {
      restore()
      Object.defineProperty(f.player, 'map', original)
    }
    f.references.assertPopulationReview(recipe)
  }
})

test('the bound late Source review rejects original Source disposal during the roster review', async t => {
  const f = await sourceFixture('3'.repeat(32), true, true)
  t.after(() => f.close())
  const recipe = f.references.createPopulationReview(populationExpected(f))
  f.references.assertPopulationReview(recipe)
  const map = f.map,
    original = Object.getOwnPropertyDescriptor(f.player, 'map')!
  let disposed = false
  Object.defineProperty(f.player, 'map', {
    configurable: true,
    get() {
      if (!disposed) {
        f.initialRuntime.dispose()
        disposed = true
      }
      return map
    },
  })
  try {
    assert.throws(() => f.references.assertPopulationReview(recipe), /disposed initial rows/)
    assert.equal(disposed, true)
  } finally {
    Object.defineProperty(f.player, 'map', original)
  }
})

test('the bound late Source review rechecks the original lease after a later member retires the actor', async t => {
  const f = await sourceFixture('3'.repeat(32), true, true)
  t.after(() => f.close())
  const actor = f.entries.find(row => api.getFixedAllocationStructure(f.manager, row.entity))!.entity
  const recipe = f.references.createPopulationReview(populationExpected(f))
  f.references.assertPopulationReview(recipe)
  const map = f.map,
    original = Object.getOwnPropertyDescriptor(f.player, 'map')!
  let retired = false
  Object.defineProperty(f.player, 'map', {
    configurable: true,
    get() {
      if (!retired) {
        f.manager.removeEntity(actor)
        retired = true
      }
      return map
    },
  })
  try {
    assert.throws(() => f.references.assertPopulationReview(recipe), /initial source row does not approve/)
    assert.equal(retired, true)
  } finally {
    Object.defineProperty(f.player, 'map', original)
  }
})

test('fixed active joins recheck the map and prototype after current-ID cache providers', async t => {
  const f = await sourceFixture('3'.repeat(32), true, true)
  t.after(() => f.close())
  const actor = f.entries.find(row => api.getFixedAllocationStructure(f.manager, row.entity))!.entity
  const recipe = f.references.createPopulationReview(populationExpected(f)),
    playerHandle = f.references.handleFor(f.player)
  f.references.assertPopulationReview(recipe)
  const prototypes = f.manager.prototypes,
    key = String(actor.base.prototype),
    prototype = prototypes.get(key),
    map = actor.map
  const pool = api.OriginalObjectPool.prototype,
    original = Object.getOwnPropertyDescriptor(pool, 'isValidHandle')!
  const changes = [
    {
      change: () => {
        actor.map = { ...map }
      },
      restore: () => {
        actor.map = map
      },
      fault: /population current map changed/,
    },
    {
      change: () => {
        prototypes.delete(key)
      },
      restore: () => {
        prototypes.set(key, prototype)
      },
      fault: /foreign or expired allocation/,
    },
  ]
  for (const { change, restore, fault } of changes) {
    let changed = false
    Object.defineProperty(pool, 'isValidHandle', {
      ...original,
      value(value: unknown) {
        const valid = Reflect.apply(original.value, this, [value])
        if (valid && !changed && sameHandle(value, playerHandle)) {
          changed = true
          change()
        }
        return valid
      },
    })
    try {
      assert.throws(() => f.references.assertPopulationReview(recipe), fault)
      assert.equal(changed, true)
    } finally {
      Object.defineProperty(pool, 'isValidHandle', original)
      restore()
    }
    f.references.assertPopulationReview(recipe)
  }
})

test('minted compact source rows preserve exact IDs and keep source-only and prototype metadata non-executable', async t => {
  const f = await sourceFixture()
  t.after(() => f.close())
  const rows = api.readOriginalRuntimeInitialRows(f.initialRows, f.manager),
    outside = rows.find((row: any) => row.rawObjectId.slice(0, 4) === '0200' && row.sourcePath === null),
    proto = rows.find((row: any) => row.kind === 'prototype')
  assert.ok(outside)
  assert.ok(proto)
  for (const source of [outside, proto]) {
    const found = f.references.lookupCurrent(Buffer.from(source.rawObjectId, 'hex'), f.map.id)
    assert.ok(found)
    assert.equal(found.executable, false)
    assert.equal(f.references.isValidHandle(found.handle), true)
    assert.equal(f.references.resolve(found.handle), null)
    assert.throws(() => f.references.capture(found.handle, Buffer.alloc(40)), /metadata-only/)
  }
  for (const { entity } of f.entries) {
    const row = rowFor(f, entity),
      original = rows.find((r: any) => r.sourcePath === entity.sourcePath)
    assert.equal(row.rawObjectId, original.rawObjectId)
    assert.equal(f.references.resolve(row.handle).entity === entity, true, 'selected exact source allocation')
    entity.base.location.set(15, 16)
    assert.equal(
      f.references.resolve(row.handle).entity === entity,
      true,
      'source lifetime permits gameplay pose change',
    )
  }
  assert.throws(() => api.readOriginalRuntimeInitialRows({ ...f.initialRows }, f.manager), /unminted|expired/)
  assert.throws(
    () => api.reviewOriginalRuntimeInitialRow(f.initialRows, outside.key, f.player),
    /selected|allocation|source/,
  )
  const saved = structuredClone(f.references.snapshot()),
    row = saved.rows.find((r: any) => r.sourceRowKey === outside.key)
  row.rawObjectId = '00'.repeat(24)
  assert.throws(
    () =>
      f.references.prepareRestore(
        saved,
        f.manager.entities,
        api.captureAuthorityReferenceUniverse({ initial: f.initial }),
      ),
    /source bytes|source padding/,
  )
})

test('source-null static IDs require admitted TEMP_ID history rather than becoming saved-null notifications', async t => {
  const f = await sourceHistoryFixture('5'.repeat(32), false, false)
  t.after(() => f.close())
  const entity = f.entities.find((actor: any) => actor.base.type === 'Scenery')
  assert.ok(entity, 'fixture must contain an allocated source-null static object')
  assert.equal(entity.base.flags.has('Dynamic'), false)
  const h = f.references.handleFor(entity),
    before = rowFor(f, entity).rawObjectId
  assert.equal(f.references.isValidHandle(h), true)
  assert.throws(() => f.references.capture(h, Buffer.alloc(40, 0x35)), /lazy ObjectID initialization/)
  assert.equal(rowFor(f, entity).rawObjectId, before, 'source bytes stay immutable')
  assert.equal(f.references.objectState(h).currentObjectId, before)
  assert.equal(f.references.objectState(h).modified, 0)
  assert.equal(f.references.objectState(h).temporaryId, null)
  // Native Destroyed capture bypasses the mutable ObjectID getter entirely.
  entity.base.flags.add('Destroyed')
  const dead = f.references.capture(h, Buffer.alloc(40, 0x35))
  assert.equal(dead.saved.rawObjectId.slice(0, 4), '0000')
  assert.equal(dead.saved.rawObjectId.slice(16, 24), 'efbeefbe')
})
test('a compact initial adapter expires with its source capability and never blesses another Manager', async t => {
  const f = await sourceFixture(),
    other = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => other.close())
  assert.throws(() => api.readOriginalRuntimeInitialRows(f.initialRows, other.manager), /foreign|expired|manager/)
  f.initialRuntime.dispose()
  assert.throws(() => api.readOriginalRuntimeInitialRows(f.initialRows, f.manager), /expired|disposed/)
  assert.throws(() => f.references.snapshot(), /expired|disposed/)
})

async function sourceHistoryFixture(
  worldNamespace = '5'.repeat(32),
  twoMaps = false,
  admitHistory = true,
  admitStaticCounters = false,
  ownedRegistry = false,
) {
  const source = await historyFixtureSource.createOriginalSourceHistoryFixture(api),
    pc = { Base: { type: 'Pc', prototype: 900001, location: [131, 257], offset: [0, 0], flags: [] } }
  source.files.set('ownedPc.json', Buffer.from(JSON.stringify(pc)))
  await source.manager.loadPrototype('900001', 'ownedPc.json')
  const player = await source.manager.newEntity('0', { Base: { prototype: 900001 } })
  player.sourcePath = 'ownedPc.json'
  player.map = source.map
  if (twoMaps)
    source.maps.set('History annex', {
      id: 'History annex',
      entityManager: source.manager,
      world: source.map.world,
      engine: source.map.engine,
    })
  api.bindAuthorityWorld(source.maps, source.map)
  const history = api.captureOriginalSourceHistory(source.sources, source.initialRows, source.manager)
  if (ownedRegistry) source.manager.enableAuthorityRegistry()
  const initial = api.captureAuthorityReferenceInitialWorld({
      manager: source.manager,
      maps: source.maps,
      player,
      modernInitial: [],
      contentIdentity: CONTENT,
      sourceRows: source.initialRows,
    }),
    nativeMap = { map: source.map, calls: 0, failAt: 0, onRead: null as null | ((receiver: unknown) => void) },
    mint = () => api.captureAuthorityReferenceUniverse({ initial }),
    references = new api.References({
      manager: source.manager,
      maps: source.maps,
      universe: mint(),
      initialRows: source.initialRows,
      ...(admitHistory
        ? { sourceHistory: history }
        : admitStaticCounters
          ? { staticTemporaryIds: api.captureOriginalStaticTemporaryIds(source.initialRows, source.manager) }
          : {}),
      contentIdentity: CONTENT,
      namespace: worldNamespace,
      currentMap: function (this: unknown) {
        nativeMap.onRead?.(this)
        nativeMap.calls++
        if (nativeMap.calls === nativeMap.failAt) throw Error('owned candidate map fault')
        return { mapId: nativeMap.map.id, nativeMapId: nativeMap.map === source.map ? 1 : 2 }
      },
    })
  const result = {
    ...source,
    player,
    history,
    authorityInitial: initial,
    mint,
    references,
    nativeMap,
    close() {
      references.dispose()
      initial.dispose()
      history.dispose()
      source.close()
      source.files.clear()
      source.entries.length = 0
      source.entities.length = 0
      for (const key of Reflect.ownKeys(source)) Reflect.deleteProperty(source, key)
      for (const key of Reflect.ownKeys(result)) Reflect.deleteProperty(result, key)
    },
  }
  return result
}

test('complete base SEC counters admit lazy static IDs without granting source cache chronology and survive fresh restore', async t => {
  const old = await sourceHistoryFixture('5'.repeat(32), false, false, true),
    fresh = await sourceHistoryFixture('6'.repeat(32), false, false, true)
  t.after(() => old.close())
  t.after(() => fresh.close())
  const statics = old.entities.filter((entity: any) => entity.base.type === 'Scenery')
  assert.equal(statics.length, 3)
  assert.equal(
    old.references.snapshot().cacheInsertions.some((entry: any) => entry.origin === 'source-commuted'),
    false,
  )
  const first = old.references.handleFor(statics[0]),
    beforeCapture = captureImageHash(old.references.snapshot()),
    batch = old.references.prepareCaptures([{ handle: first, previousSaved: Buffer.alloc(40, 0x37) }]),
    rollback = api.prepareAuthorityRuntimeReferenceCapturesCommit(old.references, batch)
  rollback.preflightApply()
  rollback.apply()
  assert.equal(old.references.objectState(first).modified, 1)
  rollback.preflightRollback()
  rollback.rollback()
  rollback.discard()
  assert.equal(captureImageHash(old.references.snapshot()), beforeCapture)
  for (const [ordinal, actor] of statics.entries()) {
    const h = old.references.handleFor(actor),
      before = old.references.objectState(h),
      saved = old.references.capture(h, Buffer.alloc(40, 0x37)),
      state = old.references.objectState(h)
    assert.equal(before.currentIdOrigin, 'source')
    assert.equal(before.temporaryId, ordinal)
    assert.equal(Buffer.from(saved.saved.rawObjectId, 'hex').readInt32LE(16), ordinal)
    assert.equal(state.currentIdOrigin, 'position')
    assert.equal(state.modified, 1)
  }
  const image = old.references.snapshot(),
    plan = fresh.references.prepareRestore(image, fresh.manager.entities, fresh.mint())
  plan.preflight()
  plan.apply()
  for (const actor of statics) {
    const h = old.references.handleFor(actor)
    assert.equal(captureImageHash(fresh.references.objectState(h)), captureImageHash(old.references.objectState(h)))
  }
  assert.equal(captureImageHash(fresh.references.snapshot().cacheInsertions), captureImageHash(image.cacheInsertions))
  plan.publish()
  plan.discard()
  const bad = structuredClone(image),
    row = bad.rows.find((r: any) => r.currentIdOrigin === 'position')
  row.temporaryId++
  const universe = fresh.mint()
  try {
    assert.throws(() => fresh.references.prepareRestore(bad, fresh.manager.entities, universe), /TEMP_ID|positional/)
  } finally {
    universe.dispose()
  }
  const cap = api.captureOriginalStaticTemporaryIds(old.initialRows, old.manager)
  assert.throws(() => api.readOriginalStaticTemporaryIds({ ...cap }, old.initialRows, old.manager), /foreign|unminted/)
  assert.throws(() => api.readOriginalStaticTemporaryIds(cap, fresh.initialRows, fresh.manager), /foreign|unminted/)
  old.initial.dispose()
  assert.throws(() => api.readOriginalStaticTemporaryIds(cap, old.initialRows, old.manager), /expired|disposed/)
})

test('genuine SEC pass TEMP_ID initializes null static current IDs once and preserves independent immutable source records', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const scenery = f.entities.filter((entity: any) => entity.base.type === 'Scenery')
  assert.equal(scenery.length, 3)
  const seeds = f.references.snapshot().cacheInsertions
  assert.equal(
    seeds.some((entry: any) => entry.origin === 'source-commuted'),
    true,
  )
  for (const insertion of seeds.filter((entry: any) => entry.origin === 'source-commuted')) {
    const row = f.references.snapshot().rows.find((row: any) => row.key === insertion.key),
      original = f.initialRows.rows.find((entry: any) => entry.key === row.sourceRowKey)
    assert.equal(original.kind === 'prototype', false)
    assert.equal(insertion.rawObjectId, original.rawObjectId)
  }
  for (const [ordinal, entity] of scenery.entries()) {
    const h = f.references.handleFor(entity),
      before = rowFor(f, entity)
    if (ordinal === 2) {
      entity.base.flags.add('Destroyed')
      f.references.capture(h, Buffer.alloc(40))
      assert.equal(f.references.objectState(h).modified, 0)
      entity.base.flags.remove('Destroyed')
    }
    if (ordinal === 1) entity.base.flags.add('Off')
    const raw = Buffer.from(f.references.currentObjectId(h)),
      state = f.references.objectState(h)
    if (ordinal === 1) entity.base.flags.remove('Off')
    assert.equal(state.temporaryId, ordinal)
    assert.equal(raw.readInt16LE(), 3)
    assert.equal(raw.readInt32LE(16), ordinal)
    assert.equal(raw.subarray(2, 8).toString('hex'), before.rawObjectId.slice(4, 16))
    assert.equal(raw.readUInt32LE(8), entity.base.location.y)
    assert.equal(raw.readUInt32LE(12), entity.base.location.x)
    assert.equal(raw.readUInt32LE(20), 1)
    assert.equal(state.modified, 1)
    assert.equal(state.currentIdOrigin, 'position')
    assert.equal(rowFor(f, entity).rawObjectId, before.rawObjectId)
    assert.equal(f.references.lookupCurrent(raw, f.map.id).executable, true)
    const snapshot = f.references.snapshot(),
      saved = f.references.capture(h, Buffer.alloc(40, 0x37))
    entity.base.location.set(132, 259)
    const recaptured = f.references.recapture(saved)
    assert.equal(recaptured.saved.rawObjectId, raw.toString('hex'))
    assert.deepEqual(recaptured.saved.location, { low: 259, high: 132 })
    assert.equal(f.references.objectState(h).currentObjectId, raw.toString('hex'))
    assert.equal(f.references.snapshot().cacheInsertions.length, snapshot.cacheInsertions.length)
  }
  f.history.dispose()
  assert.throws(() => f.references.snapshot(), /history|disposed|unminted/)
})

test('retained allocation audits follow a lazy current ID and recheck its live pool slot', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actor = f.entities.find((entity: any) => entity.base.type === 'Scenery'),
    handle = f.references.handleFor(actor)
  const population = f.references.createPopulationReview(populationExpected(f))
  const revision = f.references.allocationRevision()
  assert.equal(Buffer.from(f.references.objectState(handle).currentObjectId, 'hex').readInt16LE(), 0)
  f.references.assertCurrentAllocationPopulation()
  assert.equal(Buffer.from(f.references.currentObjectId(handle)).readInt16LE(), 3)
  assert.equal(f.references.allocationRevision() === revision, true)
  f.references.assertCurrentAllocationPopulation()
  f.references.assertPopulationReview(population)
  const original = api.OriginalObjectPool.prototype.isValidHandle
  let calls = 0
  api.OriginalObjectPool.prototype.isValidHandle = function (value: any) {
    if (sameHandle(value, handle)) {
      calls++
      return false
    }
    return Reflect.apply(original, this, [value])
  }
  try {
    assert.throws(
      () => f.references.assertCurrentAllocationPopulation(),
      /active current ID is missing its exact cache mapping/,
    )
    assert.throws(
      () => f.references.assertPopulationReview(population),
      /active current ID is missing its exact cache mapping/,
    )
  } finally {
    api.OriginalObjectPool.prototype.isValidHandle = original
  }
  assert.equal(calls, 2)
  f.references.assertCurrentAllocationPopulation()
  f.references.assertPopulationReview(population)
})

test('sealed current-ID coverage reopens the cache after capture apply and rollback and sees a released slot', async t => {
  const f = await sourceHistoryFixture('5'.repeat(32), false, true, false, true)
  t.after(() => f.close())
  const pc = f.references.handleFor(f.player),
    actor = f.entities.find((entity: any) => entity.base.type === 'Scenery'),
    handle = f.references.handleFor(actor),
    recipe = f.references.createPopulationReview(populationExpected(f))
  f.references.assertPopulationReview(recipe)
  const before = captureImageHash(f.references.snapshot())
  const batch = f.references.prepareCaptures([{ handle, previousSaved: Buffer.alloc(40, 0x5a) }]),
    tx = api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch)
  const position = Buffer.from(batch.references[0].saved.rawObjectId, 'hex')
  assert.equal(position.readInt16LE(), 3)
  tx.preflightApply()
  tx.apply()
  f.references.assertPopulationReview(recipe)
  assert.equal(sameHandle(f.references.lookupCurrent(position, f.map.id)?.handle, handle), true)
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  f.references.assertPopulationReview(recipe)
  assert.equal(captureImageHash(f.references.snapshot()), before)
  assert.equal(f.references.lookupCurrent(position, f.map.id), null)

  const poolPrototype = api.OriginalObjectPool.prototype,
    original = Object.getOwnPropertyDescriptor(poolPrototype, 'isValidHandle')!
  let pool: { release(value: unknown): void } | undefined,
    nested = false
  Object.defineProperty(poolPrototype, 'isValidHandle', {
    ...original,
    value(value: unknown) {
      if (sameHandle(value, pc)) {
        pool = this
        if (!nested) {
          nested = true
          f.references.assertCurrentAllocationPopulation()
        }
      }
      return Reflect.apply(original.value, this, [value])
    },
  })
  try {
    f.references.assertPopulationReview(recipe)
  } finally {
    Object.defineProperty(poolPrototype, 'isValidHandle', original)
  }
  assert.equal(nested, true)
  assert.ok(pool)
  pool.release(pc)
  assert.throws(
    () => f.references.assertPopulationReview(recipe),
    /active current ID is missing its exact cache mapping/,
  )
})

test('a warmed allocation row still requires live original Source history', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const scenery = f.entities.find((entity: any) => entity.base.type === 'Scenery')
  const handle = f.references.handleFor(scenery)
  assert.equal(f.references.allocationRow(handle)?.actor === scenery, true)
  let scope: any,
    getterCalls = 0
  f.nativeMap.onRead = receiver => {
    scope = receiver
  }
  try {
    f.references.currentNativeMap()
  } finally {
    f.nativeMap.onRead = null
  }
  assert.equal(scope.sourceRows === f.initialRows, true)
  scope.sourceRows = {
    get rows() {
      getterCalls++
      return f.initialRows.rows
    },
  }
  try {
    assert.throws(() => f.references.allocationRow(handle), /foreign or disposed history/)
  } finally {
    scope.sourceRows = f.initialRows
  }
  assert.equal(getterCalls, 0)
  assert.equal(f.references.allocationRow(handle)?.actor === scenery, true)
  f.history.dispose()
  assert.throws(() => f.references.allocationRow(handle), /disposed history/)
})

test('static current ID and TEMP_ID restore through a fresh history capability and reject forged source history', async t => {
  const old = await sourceHistoryFixture(),
    fresh = await sourceHistoryFixture('6'.repeat(32))
  t.after(() => old.close())
  t.after(() => fresh.close())
  const entity = old.entities.find((entity: any) => entity.base.type === 'Scenery'),
    h = old.references.handleFor(entity)
  old.references.currentObjectId(h)
  const saved = old.references.snapshot(),
    before = fresh.references.snapshot(),
    tx = fresh.references.prepareRestore(saved, fresh.manager.entities, fresh.mint())
  tx.preflight()
  tx.apply()
  assert.deepEqual(fresh.references.objectState(h), old.references.objectState(h))
  assert.equal(
    fresh.references.lookupCurrent(Buffer.from(old.references.objectState(h).currentObjectId, 'hex'), fresh.map.id)
      .executable,
    true,
  )
  tx.rollback()
  tx.discard()
  assert.deepEqual(fresh.references.snapshot().rows, before.rows)
  const row = saved.rows.find((row: any) => sameHandle(row.handle, h)),
    bad = structuredClone(saved)
  bad.rows.find((entry: any) => entry.key === row.key).temporaryId = 19
  const badUniverse = fresh.mint()
  try {
    assert.throws(() => fresh.references.prepareRestore(bad, fresh.manager.entities, badUniverse), /TEMP_ID|positional/)
  } finally {
    badUniverse.dispose()
  }
  const missingPosition = structuredClone(saved),
    missingUniverse = fresh.mint()
  missingPosition.cacheInsertions = missingPosition.cacheInsertions.filter((entry: any) => entry.key !== row.key)
  try {
    assert.throws(
      () => fresh.references.prepareRestore(missingPosition, fresh.manager.entities, missingUniverse),
      /missing.*cache mapping/,
    )
  } finally {
    missingUniverse.dispose()
  }
  const forged = structuredClone(saved),
    prototypeKey = fresh.initialRows.rows.find((entry: any) => entry.kind === 'prototype').key,
    prototypeInsertion = forged.cacheInsertions.find((entry: any) => entry.key === `source:${prototypeKey}`),
    forgedUniverse = fresh.mint()
  assert.ok(prototypeInsertion)
  prototypeInsertion.origin = 'source-commuted'
  try {
    assert.throws(() => fresh.references.prepareRestore(forged, fresh.manager.entities, forgedUniverse), /commutation/)
  } finally {
    forgedUniverse.dispose()
  }
  const universe = fresh.mint()
  try {
    assert.throws(
      () =>
        new api.References({
          manager: fresh.manager,
          maps: fresh.maps,
          universe,
          initialRows: fresh.initialRows,
          sourceHistory: { ...fresh.history },
          contentIdentity: CONTENT,
        }),
      /history|unminted/,
    )
  } finally {
    universe.dispose()
  }
})

test('a certified source cache key follows its allocation across maps without acquiring another source history or insertion', async t => {
  const old = await sourceHistoryFixture('5'.repeat(32), true),
    fresh = await sourceHistoryFixture('6'.repeat(32), true)
  t.after(() => old.close())
  t.after(() => fresh.close())
  const entity = old.entities.find((entity: any) => rowFor(old, entity).rawObjectId.slice(0, 4) === '0200'),
    h = old.references.handleFor(entity),
    before = old.references.snapshot(),
    raw = old.references.currentObjectId(h),
    move = old.references.prepareUniverse(old.manager.entities, old.mint())
  move.preflight()
  entity.map = old.maps.get('History annex')
  move.apply()
  move.publish()
  move.discard()
  const saved = old.references.snapshot()
  assert.equal(rowFor(old, entity).mapId, 'History annex')
  assert.equal(old.references.lookupCurrent(raw, old.map.id), null)
  assert.equal(old.references.lookupCurrent(raw, 'History annex').executable, true)
  assert.deepEqual(saved.cacheInsertions, before.cacheInsertions)
  const sourceKey = rowFor(old, entity).key,
    freshEntity = fresh.entities.find((freshActor: any) => rowFor(fresh, freshActor).key === sourceKey),
    restore = fresh.references.prepareRestore(saved, fresh.manager.entities, fresh.mint())
  restore.preflight()
  freshEntity.map = fresh.maps.get('History annex')
  restore.apply()
  assert.equal(
    fresh.references.resolve(h).entity === freshEntity,
    true,
    'fresh source allocation at admitted final physical map',
  )
  assert.equal(fresh.references.lookupCurrent(raw, 'History annex').executable, true)
  assert.deepEqual(fresh.references.snapshot().cacheInsertions, saved.cacheInsertions)
  restore.rollback()
  freshEntity.map = fresh.map
  restore.discard()
})

test('lazy mobile current IDs use the explicit modern codec once without changing source bytes or padding', async t => {
  const f = await sourceFixture()
  t.after(() => f.close())
  const entity = f.entries
    .map((entry: any) => entry.entity)
    .find((actor: any) => rowFor(f, actor).rawObjectId.slice(0, 4) === '0000')
  assert.ok(entity)
  assert.equal(
    [2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].includes(rowFor(f, entity).typeId),
    true,
    'source NULL fixture uses a native mobile family',
  )
  entity.base.flags.add('Dynamic')
  const h = f.references.handleFor(entity),
    source = rowFor(f, entity).rawObjectId,
    sourceRows = f.initialRows.rows.map((row: any) => row.rawObjectId),
    initial = f.references.snapshot(),
    pending = f.references.prepareUniverse(
      f.manager.entities,
      api.captureAuthorityReferenceUniverse({ initial: f.initial }),
    )
  pending.preflight()
  const bytes = f.references.currentObjectId(h),
    raw = Buffer.from(bytes).toString('hex'),
    state = f.references.objectState(h)
  assert.equal(raw.slice(0, 4), '0200')
  assert.equal(raw.slice(4, 16), source.slice(4, 16))
  assert.equal(state.currentIdOrigin, 'modern-object-id-v1')
  assert.equal(state.modified, 1)
  assert.equal(state.temporaryId, null)
  assert.equal(rowFor(f, entity).rawObjectId, source)
  assert.deepEqual(
    f.initialRows.rows.map((row: any) => row.rawObjectId),
    sourceRows,
  )
  assert.equal(f.references.snapshot().cacheInsertions.length, initial.cacheInsertions.length + 1)
  assert.equal(f.references.lookupCurrent(bytes, f.map.id).executable, true)
  assert.throws(() => pending.apply(), /expired|superseded/)
  pending.discard()
  bytes.fill(0)
  entity.base.location.set(17, 18)
  entity.base.flags.remove('Dynamic')
  const captured = f.references.capture(h, Buffer.alloc(40, 0x56))
  assert.equal(captured.saved.rawObjectId, raw)
  assert.deepEqual(
    captured.saved.location,
    { low: 0, high: 0 },
    'mobile families remain nonstatic after Dynamic is cleared',
  )
  assert.equal(Buffer.from(f.references.currentObjectId(h)).toString('hex'), raw)
  assert.equal(
    f.references.snapshot().cacheInsertions.length,
    initial.cacheInsertions.length + 1,
    'existing IDs do not insert or dirty again',
  )
})

test('a source-aware current-ID checkpoint remaps fresh leases and rolls back the entire overlay and cache together', async t => {
  const old = await sourceFixture(),
    fresh = await sourceFixture('4'.repeat(32))
  t.after(() => old.close())
  t.after(() => fresh.close())
  const entity = old.entries
    .map((entry: any) => entry.entity)
    .find((actor: any) => rowFor(old, actor).rawObjectId.slice(0, 4) === '0000')
  entity.base.flags.add('Dynamic')
  const original = rowFor(old, entity),
    bytes = old.references.currentObjectId(original.handle),
    saved = old.references.snapshot(),
    freshEntity = fresh.entries
      .map((entry: any) => entry.entity)
      .find((actor: any) => rowFor(fresh, actor).key === original.key),
    before = fresh.references.snapshot(),
    tx = fresh.references.prepareRestore(
      saved,
      fresh.manager.entities,
      api.captureAuthorityReferenceUniverse({ initial: fresh.initial }),
    )
  assert.equal(saved.version, 2)
  tx.preflight()
  tx.apply()
  assert.equal(
    fresh.references.resolve(original.handle).entity === freshEntity,
    true,
    'current IDs remap only through genuine fresh allocation',
  )
  assert.equal(Buffer.from(fresh.references.currentObjectId(original.handle)).equals(Buffer.from(bytes)), true)
  assert.deepEqual(fresh.references.objectState(original.handle), old.references.objectState(original.handle))
  assert.deepEqual(fresh.references.snapshot().cacheInsertions, saved.cacheInsertions)
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.deepEqual(fresh.references.snapshot().rows, before.rows)
  assert.deepEqual(fresh.references.snapshot().cacheInsertions, before.cacheInsertions)
  for (const mutate of [
    (value: any) => {
      value.rows.find((row: any) => row.key === original.key).temporaryId = 0
    },
    (value: any) => {
      value.rows.find((row: any) => row.key === original.key).currentObjectId = '0200' + 'ff'.repeat(22)
    },
    (value: any) => {
      value.rows.find((row: any) => row.key === original.key).modified = 0
    },
    (value: any) => {
      value.cacheInsertions[value.cacheInsertions.length - 1].handle = value.rows.find(
        (row: any) => row.key !== original.key,
      ).handle
    },
    (value: any) => {
      value.cacheInsertions[value.cacheInsertions.length - 1].origin = 'source-commuted'
    },
  ]) {
    const value = structuredClone(saved),
      universe = api.captureAuthorityReferenceUniverse({ initial: fresh.initial })
    mutate(value)
    try {
      assert.throws(
        () => fresh.references.prepareRestore(value, fresh.manager.entities, universe),
        /TEMP_ID|padding|codec|different live|unadmitted|commutation/,
      )
    } finally {
      universe.dispose()
    }
  }
})

test('stale-handle reverse lookup returns the retained sorted-cache key without granting a reused Entity', async t => {
  const f = await fixture(['Pc', 'Generic'])
  t.after(() => f.close())
  const entity = f.byType('Generic'),
    h = f.references.handleFor(entity),
    source = rowFor(f, entity).rawObjectId,
    id = entity.id,
    prototype = entity.base.prototype
  f.manager.removeEntity(entity)
  const replacement = await f.manager.newEntity(id, { Base: { prototype } })
  replacement.sourcePath = entity.sourcePath
  replacement.map = f.a
  assert.equal(replacement === entity, true, 'genuine pooled object reuse')
  assert.equal(f.references.isValidHandle(h), false)
  assert.equal(Buffer.from(f.references.currentObjectId(h)).toString('hex'), source)
  assert.equal(f.references.resolve(h), null)
  assert.equal(f.references.lookupCurrent(Buffer.from(source, 'hex'), 'A'), null)
  const missing = { low: 0xfffffff2, high: 0x7fffffff },
    previous = Buffer.alloc(24, 0x69)
  assert.throws(() => f.references.currentObjectId(missing), /explicit previously unwritten/)
  const miss = Buffer.from(f.references.currentObjectId(missing, previous))
  assert.equal(miss.readInt16LE(), 0)
  assert.equal(miss.subarray(2).equals(previous.subarray(2)), true)
  assert.equal(
    previous.every((byte: number) => byte === 0x69),
    true,
  )
})

test('checkpoint cache rows require exact current handles and complete active mappings while preserving admitted older aliases', async t => {
  const f = await fixture(['Pc', 'Generic'])
  t.after(() => f.close())
  const saved = f.references.snapshot()
  for (const mutate of [
    (value: any) => {
      value.cacheInsertions[0].handle = { low: 0xfffffff2, high: 0x7fffffff }
    },
    (value: any) => {
      value.cacheInsertions = []
    },
    (value: any) => {
      value.cacheInsertions.splice(0, 1)
    },
  ]) {
    const value = structuredClone(saved),
      universe = f.mint()
    mutate(value)
    try {
      assert.throws(
        () => f.references.prepareRestore(value, f.manager.entities, universe),
        /current cache insertion handle|missing.*cache mapping/,
      )
    } finally {
      universe.dispose()
    }
  }
  const tx = f.references.prepareRestore(saved, f.manager.entities, f.mint())
  tx.preflight()
  tx.apply()
  for (const insertion of saved.cacheInsertions)
    assert.equal(
      f.references.lookupCurrent(
        Buffer.from(insertion.rawObjectId, 'hex'),
        f.references.resolve(insertion.handle).mapId,
      ).executable,
      true,
    )
  tx.rollback()
  tx.discard()
})

test('unchanged live IDs do not mutate the journal and a prepared world cannot roll back over lazy-ID effects', async t => {
  const f = await fixture(['Pc', 'Scenery'])
  t.after(() => f.close())
  const h = f.references.handleFor(f.player),
    before = f.references.snapshot(),
    tx = f.references.prepareUniverse(f.manager.entities, f.mint())
  tx.preflight()
  assert.equal(Buffer.from(f.references.currentObjectId(h)).toString('hex'), rowFor(f, f.player).rawObjectId)
  assert.deepEqual(f.references.snapshot().cacheInsertions, before.cacheInsertions)
  tx.apply()
  tx.rollback()
  tx.discard()
  assert.equal(f.references.objectState(h).modified, 0)
})

test('prepared allocation capabilities authenticate owner manager registry and phase before reading caller fields', async t => {
  const f = await fixture(['Pc', 'Generic']),
    other = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => other.close())
  const registry = f.manager.entities,
    prepared = f.references.prepareUniverse(registry, f.mint()),
    cap = prepared.allocations,
    read = (
      value: any = cap,
      phase: any = 'before',
      owner: any = f.references,
      manager: any = f.manager,
      members: any = registry,
    ) => api.readAuthorityRuntimeReferenceCandidate(value, owner, manager, members, phase)
  assert.equal(Object.isFrozen(cap), true)
  assert.deepEqual(Reflect.ownKeys(cap), ['profile', 'version'])
  const rows = read()
  assert.equal(rows.length, 2)
  assert.equal(
    rows.some((row: any) => row.actor === f.player),
    true,
  )
  assert.equal(
    rows.every((row: any) => Object.isFrozen(row) && Object.isFrozen(row.row)),
    true,
  )
  let getter = 0
  assert.throws(
    () =>
      read({
        get profile() {
          getter++
          return cap.profile
        },
        version: 1,
      }),
    /unminted/,
  )
  assert.equal(getter, 0)
  assert.throws(() => read({ ...cap }), /unminted/)
  assert.throws(() => read(new Proxy(cap, {})), /unminted/)
  assert.throws(() => read(cap, 'before', other.references), /foreign/)
  assert.throws(() => read(cap, 'before', f.references, other.manager), /foreign/)
  assert.throws(() => read(cap, 'before', f.references, f.manager, new Map(registry)), /foreign/)
  assert.throws(() => read(cap, 'installed'), /not installed/)
  prepared.preflight()
  prepared.apply()
  assert.equal(
    read(cap, 'installed').some((row: any) => row.actor === f.player),
    true,
  )
  assert.throws(() => read(), /superseded/)
  prepared.rollback()
  prepared.discard()
  assert.throws(() => read(), /expired/)
})

test('prepared allocation authority revokes on publication supersession disposal and never retains callable world state', async t => {
  const f = await fixture(['Pc', 'Generic'])
  t.after(() => f.close())
  const registry = f.manager.entities,
    first = f.references.prepareUniverse(registry, f.mint()),
    second = f.references.prepareUniverse(registry, f.mint()),
    read = (cap: any, phase: any = 'before') =>
      api.readAuthorityRuntimeReferenceCandidate(cap, f.references, f.manager, registry, phase)
  first.preflight()
  second.preflight()
  second.apply()
  assert.throws(() => read(first.allocations), /expired/)
  const handle = f.references.handleFor(f.player),
    current = f.references.allocationRow(handle)
  assert.equal(current.actor === f.player, true)
  assert.equal(current.row.active, true)
  second.publish()
  assert.throws(() => read(second.allocations, 'installed'), /expired/)
  assert.equal(
    f.references.resolve(handle).entity === f.player,
    true,
    'published capability retirement preserves installed authority',
  )
  const pending = f.references.prepareUniverse(registry, f.mint()),
    cap = pending.allocations
  f.references.dispose()
  assert.throws(() => read(cap), /expired/)
  assert.deepEqual(Reflect.ownKeys(cap), ['profile', 'version'])
  pending.discard()
})

test('candidate-owned capture and recapture retain genuine NULL-static getter writes within one reversible reference epoch', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const scenery = f.entities.filter((entity: any) => entity.base.type === 'Scenery'),
    first = scenery[0],
    second = scenery[1],
    a = f.references.handleFor(first),
    b = f.references.handleFor(second),
    before = f.references.snapshot(),
    tx = f.references.prepareUniverse(f.manager.entities, f.mint()),
    slot = Buffer.alloc(40, 0x67)
  assert.equal(f.references.objectState(a).currentObjectId.slice(0, 4), '0000')
  assert.throws(() => tx.capture(a, slot), /not installed/)
  tx.preflightApply()
  tx.apply()
  const revision = f.references.allocationRevision(),
    captured = tx.capture(a, slot)
  assert.equal(captured.saved.rawObjectId.slice(0, 4), '0300')
  assert.equal(captured.saved.reservedTail, '67676767')
  assert.equal(captured.saved.rawObjectId.slice(4, 16), rowFor(f, first).rawObjectId.slice(4, 16))
  const recaptured = tx.recapture({
    currentHandle: b,
    saved: {
      rawObjectId: rowFor(f, second).rawObjectId,
      location: { low: 0, high: 0 },
      mapId: 0,
      reservedTail: '41424344',
    },
  })
  assert.equal(recaptured.saved.rawObjectId.slice(0, 4), '0300')
  assert.equal(recaptured.saved.reservedTail, '41424344')
  for (const h of [a, b]) {
    const state = f.references.objectState(h)
    assert.equal(state.modified, 1)
    assert.equal(state.currentIdOrigin, 'position')
    assert.equal(f.references.lookupCurrent(Buffer.from(state.currentObjectId, 'hex'), f.map.id).executable, true)
  }
  assert.equal(f.references.snapshot().cacheInsertions.length, before.cacheInsertions.length + 2)
  assert.equal(
    f.references.allocationRevision() === revision,
    true,
    'getter mutations do not replace allocation membership',
  )
  assert.equal(
    api.readAuthorityRuntimeReferenceCandidate(tx.allocations, f.references, f.manager, f.manager.entities, 'installed')
      .length,
    before.rows.length,
  )
  slot.fill(0)
  assert.equal(captured.saved.reservedTail, '67676767', 'captured bytes are detached')
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.deepEqual(
    f.references.snapshot(),
    before,
    'rollback restores source NULL overlays, dirty bytes and exact cache journal',
  )
  assert.equal(
    f.initialRows.rows.find((row: any) => row.key === rowFor(f, first).sourceRowKey).rawObjectId,
    rowFor(f, first).rawObjectId,
  )
})

test('a candidate capture fault after current-ID publication retains its prefixes for the same participant to undo', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actor = f.entities.find((entity: any) => entity.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = f.references.snapshot(),
    tx = f.references.prepareUniverse(f.manager.entities, f.mint())
  tx.preflightApply()
  tx.apply()
  // The getter's first map read precedes its ID/cache/dirty writes. Capture's
  // second map read follows them, so this faults after real completed effects.
  f.nativeMap.failAt = f.nativeMap.calls + 2
  assert.throws(() => tx.capture(h, Buffer.alloc(40, 0x58)), /owned candidate map fault/)
  assert.equal(f.references.objectState(h).currentIdOrigin, 'position')
  assert.equal(f.references.objectState(h).modified, 1)
  assert.equal(f.references.snapshot().cacheInsertions.length, before.cacheInsertions.length + 1)
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.deepEqual(f.references.snapshot(), before)
})

test('candidate captures use installed actual pose and current map while immutable source bytes stay separate', async t => {
  const f = await sourceHistoryFixture('5'.repeat(32), true)
  t.after(() => f.close())
  const actor = f.entities.find((entity: any) => entity.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    source = actor.map,
    original = [actor.base.location.x, actor.base.location.y],
    annex = f.maps.get('History annex'),
    before = f.references.snapshot(),
    tx = f.references.prepareUniverse(f.manager.entities, f.mint())
  tx.preflightApply()
  actor.map = annex
  actor.base.location.set(151, 263)
  f.nativeMap.map = annex
  tx.apply()
  const saved = tx.capture(h, Buffer.alloc(40)),
    raw = Buffer.from(saved.saved.rawObjectId, 'hex')
  assert.deepEqual(saved.saved.location, { low: 263, high: 151 })
  assert.equal(saved.saved.mapId, 2)
  assert.equal(raw.readUInt32LE(8), 263)
  assert.equal(raw.readUInt32LE(12), 151)
  assert.equal(raw.readUInt32LE(20), 2)
  actor.base.location.set(152, 264)
  const next = tx.recapture(saved)
  assert.deepEqual(next.saved.location, { low: 264, high: 152 })
  assert.equal(next.saved.mapId, 2)
  assert.equal(next.saved.rawObjectId, saved.saved.rawObjectId, 'existing current ID is not rebased by recapture')
  tx.preflightRollback()
  tx.rollback()
  actor.map = source
  actor.base.location.set(original)
  f.nativeMap.map = source
  tx.discard()
  assert.deepEqual(f.references.snapshot(), before)
})

test('candidate ownership does not invent TEMP_ID history for an unsupported source-static getter', async t => {
  const f = await sourceHistoryFixture('5'.repeat(32), false, false)
  t.after(() => f.close())
  const actor = f.entities.find((entity: any) => entity.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = f.references.snapshot(),
    tx = f.references.prepareUniverse(f.manager.entities, f.mint())
  tx.preflightApply()
  tx.apply()
  assert.throws(() => tx.capture(h, Buffer.alloc(40)), /lazy ObjectID initialization/)
  assert.equal(f.references.objectState(h).modified, 0)
  assert.equal(f.references.objectState(h).temporaryId, null)
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.deepEqual(f.references.snapshot(), before)
})

test('owned getter epochs revoke competing preparations and terminal candidate captures reject before caller reads', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actor = f.entities.find((entity: any) => entity.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = f.references.snapshot(),
    tx = f.references.prepareUniverse(f.manager.entities, f.mint())
  tx.preflightApply()
  tx.apply()
  const competitor = f.references.prepareUniverse(f.manager.entities, f.mint())
  competitor.preflightApply()
  const saved = tx.capture(h, Buffer.alloc(40))
  assert.throws(() => competitor.apply(), /expired|superseded/)
  competitor.discard()
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.deepEqual(f.references.snapshot(), before)
  let reads = 0
  const hostile = new Proxy(
    { low: 0, high: 0 },
    {
      get() {
        reads++
        throw Error('caller was read')
      },
    },
  )
  assert.throws(() => tx.capture(hostile, Buffer.alloc(40)), /expired/)
  assert.equal(reads, 0)
  assert.throws(() => tx.recapture(saved), /expired/)
  const next = f.references.prepareUniverse(f.manager.entities, f.mint())
  next.preflightApply()
  next.apply()
  next.capture(h, Buffer.alloc(40))
  next.publish()
  next.discard()
  assert.throws(() => next.capture(h, Buffer.alloc(40)), /expired/)
  const external = f.references.prepareUniverse(f.manager.entities, f.mint()),
    other = f.entities.filter((entity: any) => entity.base.type === 'Scenery')[1],
    otherHandle = f.references.handleFor(other)
  external.preflightApply()
  external.apply()
  f.references.capture(otherHandle, Buffer.alloc(40))
  assert.throws(
    () => external.rollback(),
    /expired|superseded/,
    'unowned live getter writes retain their prior supersession policy',
  )
  external.discard()
})

test('a real queue batch and candidate-owned capture roll back before references after a later ScriptEngine participant fails', async t => {
  const f = await sourceHistoryFixture(),
    actor = f.entities.find((entity: any) => entity.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = f.references.snapshot(),
    queue = new api.OriginalPositionNotifications({ gameTime: { days: 0, milliseconds: 0 } }),
    initial = queue.prepareEnqueue(f.references.capture({ low: 0, high: 0 }, Buffer.alloc(40)), { forceMain: true })
  initial.apply()
  initial.discard()
  const queuedBefore = queue.checkpoint(),
    rollbackOrder: string[] = []
  let prepared: any,
    captured: any,
    queuedDuring: any,
    candidateClock = -1
  const engine = new api.ScriptEngine({
    seed: 123,
    resolver: { contentIdentity: 'owned-candidate-capture-rollback', resolve: () => undefined },
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      prepareFinalizedWorld(_draft: any, context: { gameClockMs: number }) {
        candidateClock = context.gameClockMs
        prepared = f.references.prepareUniverse(f.manager.entities, f.mint())
        let batch: any,
          queueApplied = false
        return api.prepareAuthorityWorldCommit([
          {
            ...prepared,
            apply() {
              prepared.apply()
              captured = prepared.capture(h, Buffer.alloc(40, 0x2a))
            },
            rollback() {
              rollbackOrder.push('references')
              prepared.rollback()
            },
          },
          {
            preflightApply() {
              assert.deepEqual(queue.checkpoint(), queuedBefore)
            },
            apply() {
              batch = queue.prepareBatch([{ reference: captured, forceMain: true }], {
                gameTime: { days: 0, milliseconds: context.gameClockMs },
                clearForMapClose32: false,
              })
              batch.apply()
              queueApplied = true
              queuedDuring = queue.checkpoint()
            },
            preflightRollback() {
              if (queueApplied) batch.preflightRollback()
            },
            rollback() {
              rollbackOrder.push('queue')
              if (queueApplied) {
                batch.rollback()
                queueApplied = false
              }
            },
            publish() {},
            discard() {
              batch?.discard()
            },
          },
          {
            preflightApply() {},
            apply() {
              throw Error('owned post-capture failure')
            },
            preflightRollback() {},
            rollback() {
              rollbackOrder.push('late-fault')
            },
            publish() {},
            discard() {},
          },
        ])
      },
    },
  })
  t.after(() => {
    queue.dispose()
    engine.dispose()
    f.close()
  })
  const tx = engine.prepareAdvance(25)
  assert.throws(() => tx.commit(), /owned post-capture failure/)
  assert.equal(captured.saved.rawObjectId.slice(0, 4), '0300', 'capture actually ran before the late fault')
  assert.equal(candidateClock, 200)
  assert.equal(queuedDuring.main.length, 2)
  assert.deepEqual(queuedDuring.main.find((event: any) => event.reference.saved.reservedTail === '2a2a2a2a').due, {
    days: 0,
    milliseconds: 201,
  })
  assert.deepEqual(
    queuedDuring.gameTime,
    { days: 0, milliseconds: 0 },
    'candidate due clock does not advance the last pump',
  )
  assert.deepEqual(rollbackOrder, ['late-fault', 'queue', 'references'])
  assert.deepEqual(queue.checkpoint(), queuedBefore)
  assert.deepEqual(f.references.snapshot(), before)
  assert.equal(engine.snapshot().clockMs, 0)
  assert.throws(() => prepared.recapture(captured), /expired/)
})

export type OwnedRuntimeReferenceTests = never

test('indexed candidate keys preserve historical actor-null rows without granting execution or foreign candidate access', async t => {
  const f = await sourceFixture()
  t.after(() => f.close())
  const registry = f.manager.entities,
    universe = api.captureAuthorityReferenceUniverse({ initial: f.initial }),
    tx = f.references.prepareUniverse(registry, universe),
    roster = api.readAuthorityRuntimeReferenceCandidate(tx.allocations, f.references, f.manager, registry),
    historical = roster.find((row: any) => row.actor === null),
    player = roster.find((row: any) => row.actor === f.player)
  assert.ok(historical)
  assert.ok(player)
  const read = (key: string, phase = 'before') =>
    api.readAuthorityRuntimeReferenceCandidateKey(tx.allocations, f.references, f.manager, registry, key, phase)
  assert.deepEqual(read(historical.row.key).row, historical.row)
  assert.equal(read(historical.row.key).actor === null, true)
  assert.equal(read(player.row.key).actor === f.player, true)
  assert.equal(read('missing-key'), null)
  assert.throws(() => read(historical.row.key, 'installed'), /not installed/)
  assert.throws(
    () =>
      api.readAuthorityRuntimeReferenceCandidateKey(
        { ...tx.allocations },
        f.references,
        f.manager,
        registry,
        historical.row.key,
      ),
    /unminted/,
  )
  assert.throws(
    () =>
      api.readAuthorityRuntimeReferenceCandidateKey(
        tx.allocations,
        f.references,
        f.manager,
        new Map(registry),
        historical.row.key,
      ),
    /foreign|unminted/,
  )
  tx.preflightApply()
  tx.apply()
  assert.equal(read(historical.row.key, 'installed').actor === null, true)
  assert.equal(f.references.resolve(historical.row.handle), null)
  tx.publish()
  tx.discard()
  assert.throws(() => read(historical.row.key, 'installed'), /expired|unminted/)
})

test('selected candidate facts do not call full registration for leased actors while full readers still do', async t => {
  const f = await fixture(['Pc', 'Npc', 'Scenery'])
  t.after(() => f.close())
  const q = selectedCandidate(f, false),
    full = Object.getOwnPropertyDescriptor(f.manager, 'assertStagedRegistration'),
    lifetime = Object.getOwnPropertyDescriptor(f.manager, 'assertStagedRegistrationLifetime'),
    actual = api.Manager.prototype.assertStagedRegistration
  let fullCalls = 0,
    shadowCalls = 0
  f.manager.assertStagedRegistration = function (value: any) {
    fullCalls++
    return actual.call(this, value)
  }
  f.manager.assertStagedRegistrationLifetime = () => {
    shadowCalls++
    throw Error('selected reader used a shadow lifetime')
  }
  try {
    for (const actor of f.entities) assert.equal(q.read(actor).actor === actor, true)
    assert.equal(fullCalls, 0)
    assert.equal(shadowCalls, 0)
    assert.equal(
      api.readAuthorityRuntimeReferenceCandidateMember(
        q.candidate.allocations,
        f.references,
        f.manager,
        q.registry,
        f.player,
      ).actor === f.player,
      true,
    )
    assert.equal(fullCalls > 0, true, 'the old member API retains full registration review')
    fullCalls = 0
    api.readAuthorityRuntimeReferenceCandidate(q.candidate.allocations, f.references, f.manager, q.registry)
    assert.equal(fullCalls > 0, true, 'the full roster API retains full registration review')
  } finally {
    if (full) Object.defineProperty(f.manager, 'assertStagedRegistration', full)
    else delete f.manager.assertStagedRegistration
    if (lifetime) Object.defineProperty(f.manager, 'assertStagedRegistrationLifetime', lifetime)
    else delete f.manager.assertStagedRegistrationLifetime
    q.candidate.discard()
    q.registration.rollback()
  }
})

test('selected candidate facts authenticate exact registrations and unchanged before installed published rollback phases', async t => {
  const f = await fixture(['Pc', 'Npc']),
    foreign = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => foreign.close())
  const q = selectedCandidate(f),
    other = f.manager.prepareUnchangedEntityRegistration()
  let touched = 0
  const fake = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('fake candidate read')
      },
      getPrototypeOf() {
        touched++
        throw Error('fake candidate prototype')
      },
    },
  )
  for (const cap of [{ ...q.candidate.allocations }, fake])
    assert.throws(
      () =>
        api.readAuthorityRuntimeReferenceCandidateSelectedMember(
          cap,
          f.references,
          f.manager,
          q.registry,
          f.player,
          'before',
          q.registration,
        ),
      /unminted|expired/,
    )
  for (const expected of [undefined, other, { ...q.registration }, fake])
    assert.throws(
      () =>
        api.readAuthorityRuntimeReferenceCandidateSelectedMember(
          q.candidate.allocations,
          f.references,
          f.manager,
          q.registry,
          f.player,
          'before',
          expected,
        ),
      /registration differs/,
    )
  assert.throws(
    () =>
      api.readAuthorityRuntimeReferenceCandidateSelectedMember(
        q.candidate.allocations,
        foreign.references,
        f.manager,
        q.registry,
        f.player,
        'before',
        q.registration,
      ),
    /foreign|unminted/,
  )
  assert.throws(
    () =>
      api.readAuthorityRuntimeReferenceCandidateSelectedMember(
        q.candidate.allocations,
        f.references,
        foreign.manager,
        q.registry,
        f.player,
        'before',
        q.registration,
      ),
    /foreign|unminted/,
  )
  assert.throws(
    () =>
      api.readAuthorityRuntimeReferenceCandidateSelectedMember(
        q.candidate.allocations,
        f.references,
        f.manager,
        new Map(q.registry),
        f.player,
        'before',
        q.registration,
      ),
    /foreign|unminted/,
  )
  assert.equal(q.read(fake) === null, true)
  assert.equal(touched, 0)
  assert.throws(() => q.read(f.player, 'unknown-phase'), /invalid phase/)
  assert.throws(() => q.read(f.player, 'installed'), /not installed/)
  q.candidate.preflight()
  q.registration.apply()
  assert.equal(
    q.read().actor === f.player,
    true,
    'unchanged registration may be applied before its References participant',
  )
  q.candidate.apply()
  assert.equal(q.read(f.player, 'installed').actor === f.player, true)
  assert.throws(() => q.read(), /superseded/)
  q.registration.publish()
  assert.throws(() => q.read(f.player, 'installed'), /lifetime.*closed|foreign, closed/)
  q.candidate.publish()
  q.candidate.discard()
  assert.throws(() => q.read(f.player, 'installed'), /expired|unminted/)
  other.rollback()
  const rolled = selectedCandidate(f)
  rolled.registration.rollback()
  assert.throws(() => rolled.read(), /lifetime.*closed|foreign, closed/)
  rolled.candidate.discard()
  const undone = selectedCandidate(f)
  undone.candidate.preflight()
  undone.registration.apply()
  undone.candidate.apply()
  undone.candidate.preflightRollback()
  undone.candidate.rollback()
  undone.registration.rollback()
  undone.candidate.discard()
  assert.throws(() => undone.read(f.player, 'installed'), /expired|unminted/)
  const additive = selectedCandidate(f, false),
    beforeMap = f.manager.entities
  additive.candidate.preflight()
  additive.registration.apply()
  f.manager.entities = beforeMap
  try {
    assert.throws(
      () =>
        api.readAuthorityRuntimeReferenceCandidateMember(
          additive.candidate.allocations,
          f.references,
          f.manager,
          additive.registry,
          f.player,
        ),
      /superseded/,
    )
    assert.throws(
      () => additive.read(),
      /lifetime/,
      'an applied additive registration cannot masquerade as the unchanged before-References transition',
    )
  } finally {
    f.manager.entities = additive.registry
  }
  additive.registration.rollback()
  additive.candidate.discard()
})

test('selected candidate facts still reject selected component prototype allocation and competing epoch changes', async t => {
  const f = await fixture(['Pc', 'Npc'])
  t.after(() => f.close())
  const q = selectedCandidate(f),
    base = f.player.base,
    id = String(base.prototype),
    prototype = f.manager.prototypes.get(id),
    other = f.entities.find((actor: any) => actor !== f.player)
  f.player.base = Object.create(base)
  try {
    assert.throws(() => q.read(), /component identity|allocation/)
  } finally {
    f.player.base = base
  }
  f.manager.prototypes.set(id, f.manager.prototypes.get(String(other.base.prototype)))
  try {
    assert.throws(() => q.read(), /component identity|allocation/)
  } finally {
    f.manager.prototypes.set(id, prototype)
  }
  q.registry.set(f.player.id, other)
  try {
    assert.throws(() => q.read(), /lease|allocation|component/)
  } finally {
    q.registry.set(f.player.id, f.player)
  }
  const winner = f.references.prepareUniverse(f.manager.entities, f.mint())
  winner.preflight()
  winner.apply()
  winner.publish()
  winner.discard()
  assert.throws(() => q.read(), /expired|superseded|unminted/)
  q.candidate.discard()
  q.registration.rollback()
  const aba = selectedCandidate(f),
    old = f.player,
    sourcePath = old.sourcePath,
    map = old.map,
    actorId = old.id,
    prototypeId = old.base.prototype
  f.manager.removeEntity(old)
  const replacement = await f.manager.newEntity(actorId, { Base: { prototype: prototypeId } })
  replacement.sourcePath = sourcePath
  replacement.map = map
  assert.throws(() => aba.read(replacement), /lease|allocation|component/)
  aba.candidate.discard()
  assert.throws(
    () => aba.registration.rollback(),
    /superseded/,
    'a full registration cannot undo through allocation ABA either',
  )
})

test('selected registration lifetime blocks reentrant apply publish and closed failed registration without retaining a graph proof', async t => {
  const f = await fixture(['Pc'])
  t.after(() => f.close())
  const registration = f.manager.prepareUnchangedEntityRegistration(),
    registry = f.manager.entities,
    actual = api.Manager.prototype.assertStagedRegistrationLifetime,
    iterator = Object.getOwnPropertyDescriptor(registry, Symbol.iterator),
    native = Map.prototype[Symbol.iterator]
  let blocked = 0
  Object.defineProperty(registry, Symbol.iterator, {
    configurable: true,
    value: function* (this: Map<any, any>) {
      assert.throws(() => actual.call(f.manager, registration, registry, 'before'), /lifetime/)
      blocked++
      yield* native.call(this)
    },
  })
  try {
    registration.apply()
    registration.publish()
  } finally {
    if (iterator) Object.defineProperty(registry, Symbol.iterator, iterator)
    else delete registry[Symbol.iterator]
  }
  assert.equal(blocked, 2)
  assert.throws(() => actual.call(f.manager, registration, registry, 'installed'), /lifetime/)
  const q = selectedCandidate(f, false),
    saved = [...q.registry],
    first = saved[0]!
  q.registry.set(first[0], {})
  assert.throws(() => q.registration.apply(), /superseded/)
  q.registry.clear()
  for (const [key, value] of saved) q.registry.set(key, value)
  assert.throws(() => q.read(), /lifetime/)
  q.candidate.discard()
})

test('selected registration lifetime preserves repairable full preflight undo and publish validation refusals', async t => {
  const f = await fixture(['Pc', 'Npc'])
  t.after(() => f.close())
  const q = selectedCandidate(f, false),
    saved = [...q.registry],
    first = saved[0]!,
    restore = () => {
      q.registry.clear()
      for (const [key, value] of saved) q.registry.set(key, value)
    },
    reorder = () => {
      q.registry.delete(first[0])
      q.registry.set(first[0], first[1])
    }
  reorder()
  assert.throws(() => q.registration.preflight(), /superseded/)
  restore()
  assert.equal(
    q.read().actor === f.player,
    true,
    'refused full preparation did not close an otherwise repairable receipt',
  )
  q.candidate.preflight()
  q.registration.apply()
  q.candidate.apply()
  reorder()
  assert.throws(() => q.registration.rollback(), /superseded/)
  restore()
  assert.equal(
    q.read(f.player, 'installed').actor === f.player,
    true,
    'failed undo validation wrote no state and restored the open phase',
  )
  reorder()
  assert.throws(() => q.registration.publish(), /superseded/)
  restore()
  assert.equal(
    q.read(f.player, 'installed').actor === f.player,
    true,
    'failed publication validation remains repairable before notifications',
  )
  q.candidate.preflightRollback()
  q.candidate.rollback()
  q.registration.rollback()
  q.candidate.discard()
  assert.throws(() => q.read(), /expired|unminted/)
  const disposed = selectedCandidate(f)
  f.manager.gameEngine.options.headless = false
  try {
    assert.throws(() => disposed.read(), /world map registry|headless/)
  } finally {
    f.manager.gameEngine.options.headless = true
  }
  f.references.dispose()
  assert.throws(() => disposed.read(), /expired|unminted|disposed/)
  disposed.candidate.discard()
  disposed.registration.rollback()
})

test('selected registration lifetime rejects expired weak registries retained only by an unchanged receipt', async t => {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  if (typeof gc !== 'function') {
    t.skip('requires explicit --expose-gc')
    return
  }
  const manager = new api.Manager({ options: { headless: true }, events: new EventEmitter(), assetLoader: {} }),
    registration = manager.prepareUnchangedEntityRegistration(),
    weak = new WeakRef(manager.entities),
    actual = api.Manager.prototype.assertStagedRegistrationLifetime
  assert.throws(() => actual.call(manager, registration, undefined, 'before'), /lifetime/)
  assert.throws(() => actual.call(manager, registration, null, 'installed'), /lifetime/)
  manager.entities = undefined
  try {
    for (let index = 0; index < 4; index++) {
      await new Promise<void>(resolve => setImmediate(resolve))
      gc()
      await new Promise<void>(resolve => setImmediate(resolve))
    }
    assert.equal(
      weak.deref() === undefined,
      true,
      'the unchanged receipt and private lifecycle metadata retain no registry graph',
    )
    assert.throws(
      () => actual.call(manager, registration, undefined, 'before'),
      /lifetime/,
      'expired references are not matching undefined identities',
    )
  } finally {
    manager.entities = new Map()
  }
})

test('void population assertions preserve fresh ordered reviews and reject component or current-cache drift', async t => {
  const f = await fixture(['Pc', 'Generic', 'Npc'])
  t.after(() => f.close())
  const prototypes = f.manager.prototypes,
    get = prototypes.get,
    descriptor = Object.getOwnPropertyDescriptor(prototypes, 'get'),
    seen: string[] = []
  Object.defineProperty(prototypes, 'get', {
    configurable: true,
    writable: true,
    value: function (id: string) {
      seen.push(id)
      return Reflect.apply(get, this, [id])
    },
  })
  try {
    const selected = f.references.handleFor(f.player),
      before = f.references.snapshot().rows.find((row: any) => sameHandle(row.handle, selected))
    seen.length = 0
    f.references.snapshot()
    const snapshotOrder = [...seen]
    assert.ok(snapshotOrder.length > 0)
    seen.length = 0
    assert.equal(f.references.assertCurrentPopulation(), undefined)
    assert.deepEqual(seen, snapshotOrder, 'the void read retains the same ordered genuine allocation reviews')
    seen.length = 0
    f.references.assertCurrentPopulation()
    assert.deepEqual(seen, snapshotOrder, 'a new call repeats all reviews without retaining approval')
    const actor = f.byType('Generic'),
      base = actor.base
    actor.base = { ...base }
    try {
      for (const read of [() => f.references.assertCurrentPopulation(), () => f.references.snapshot()])
        assert.throws(read, /allocation or component binding changed/)
    } finally {
      actor.base = base
    }
    const original = api.OriginalObjectPool.prototype.isValidHandle
    let invalidChecks = 0
    api.OriginalObjectPool.prototype.isValidHandle = function (value: any) {
      if (sameHandle(value, selected)) {
        invalidChecks++
        return false
      }
      return Reflect.apply(original, this, [value])
    }
    try {
      for (const read of [() => f.references.assertCurrentPopulation(), () => f.references.snapshot()])
        assert.throws(read, /active current ID is missing its exact cache mapping/)
    } finally {
      api.OriginalObjectPool.prototype.isValidHandle = original
    }
    assert.equal(invalidChecks, 2, 'both readers still perform current-cache handle coverage after member validation')
    f.references.assertCurrentPopulation()
    const after = f.references.snapshot().rows.find((row: any) => sameHandle(row.handle, selected))
    assert.deepEqual(
      [after.key, after.incarnation, after.currentObjectId],
      [before.key, before.incarnation, before.currentObjectId],
      'read-only validation changes no selected current ID',
    )
  } finally {
    if (descriptor) Object.defineProperty(prototypes, 'get', descriptor)
    else delete prototypes.get
  }
})

function populationExpected(f: any) {
  const rows = f.references.snapshot().rows
  return [...f.manager.entities.values()].map((actor: any) => {
    const handle = f.references.handleFor(actor),
      row = rows.find((value: any) => sameHandle(value.handle, handle))
    assert.ok(row?.active)
    return { actor, key: row.key, incarnation: row.incarnation }
  })
}
test('fresh population recipes use real inherited GameMap ownership and reject forged incomplete foreign or stale rosters', async t => {
  const f = await fixture(['Pc', 'Generic'], '2'.repeat(32), true, true),
    foreign = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => foreign.close())
  assert.equal(Object.getOwnPropertyDescriptor(f.a, 'entityManager'), undefined)
  assert.equal(
    Object.getOwnPropertyDescriptor(api.GameMap.prototype, 'entityManager')?.get?.call(f.a) === f.manager,
    true,
  )
  const expected = populationExpected(f),
    recipe = f.references.createPopulationReview(expected)
  assert.deepEqual([recipe.profile, recipe.version], ['authority-runtime-reference-population-review-v1', 1])
  assert.equal(Object.isFrozen(recipe), true)
  assert.equal(f.references.assertPopulationReview(recipe), undefined)
  f.references.assertPopulationReview(recipe)
  assert.throws(() => f.references.assertPopulationReview({ ...recipe }), /unminted|foreign/)
  assert.throws(() => foreign.references.assertPopulationReview(recipe), /unminted|foreign/)
  assert.throws(() => f.references.createPopulationReview(expected.slice(0, 1)), /complete active executable/)
  assert.throws(() => f.references.createPopulationReview([expected[0], expected[0]]), /duplicate/)
  let reads = 0
  const accessor: any = [...expected]
  Object.defineProperty(accessor, '0', {
    get() {
      reads++
      return expected[0]
    },
    configurable: true,
  })
  assert.throws(() => f.references.createPopulationReview(accessor), /own row data/)
  assert.equal(reads, 0)
  const changed = f.references.prepareUniverse(f.manager.entities, f.mint())
  changed.preflight()
  changed.apply()
  changed.publish()
  changed.discard()
  assert.throws(() => f.references.assertPopulationReview(recipe), /stale/)
  f.references.assertPopulationReview(f.references.createPopulationReview(populationExpected(f)))
})
test('fresh population recipes reject a static Base mutation made after the false binding read by a real prototype Map hook', async t => {
  const f = await fixture(['Pc', 'Generic'])
  t.after(() => f.close())
  const expected = populationExpected(f),
    recipe = f.references.createPopulationReview(expected),
    prototypes = f.manager.prototypes,
    descriptor = Object.getOwnPropertyDescriptor(prototypes, 'get'),
    get = Map.prototype.get,
    base = f.player.base,
    type = Object.getOwnPropertyDescriptor(base, 'type'),
    id = String(base.prototype)
  let selectedCalls = 0
  Object.defineProperty(prototypes, 'get', {
    configurable: true,
    value: function (key: string) {
      const value = get.call(this, key)
      // One full-Universe lookup precedes this allocation's false Ref binding.
      // The second lookup runs after that binding already compared Base.type.
      if (key === id && ++selectedCalls === 2)
        Object.defineProperty(base, 'type', { configurable: true, enumerable: true, writable: true, value: 'Npc' })
      return value
    },
  })
  try {
    assert.throws(() => f.references.assertPopulationReview(recipe), /population base data changed/)
    assert.equal(selectedCalls, 2)
  } finally {
    if (descriptor) Object.defineProperty(prototypes, 'get', descriptor)
    else delete prototypes.get
    if (type) Object.defineProperty(base, 'type', type)
    else delete base.type
  }
  f.references.assertPopulationReview(recipe)
})
test('fresh population recipes repeat ordered registry review and intrinsic tails reject a lying own iterator without trusting method shadows', async t => {
  const f = await fixture(['Pc', 'Generic', 'Npc'])
  t.after(() => f.close())
  const expected = populationExpected(f),
    recipe = f.references.createPopulationReview(expected),
    registry = f.manager.entities,
    rows = [...registry],
    first = rows[0]!,
    iterator = Object.getOwnPropertyDescriptor(registry, Symbol.iterator),
    restore = () => {
      registry.clear()
      for (const [id, actor] of rows) registry.set(id, actor)
    }
  const ownHandle = Object.getOwnPropertyDescriptor(f.references, 'handleFor'),
    ownRow = Object.getOwnPropertyDescriptor(f.references, 'allocationRow')
  Object.defineProperty(f.references, 'handleFor', {
    configurable: true,
    value() {
      throw Error('own handle shadow')
    },
  })
  Object.defineProperty(f.references, 'allocationRow', {
    configurable: true,
    value() {
      throw Error('own row shadow')
    },
  })
  try {
    f.references.assertPopulationReview(recipe)
    registry.delete(first[0])
    registry.set(first[0], first[1])
    assert.throws(() => f.references.assertPopulationReview(recipe), /registry membership/)
    restore()
    let orderedReads = 0
    Object.defineProperty(registry, Symbol.iterator, {
      configurable: true,
      value: function* () {
        orderedReads++
        registry.delete(first[0])
        registry.set(first[0], first[1])
        yield* rows
      },
    })
    assert.throws(() => f.references.assertPopulationReview(recipe), /population registry membership/)
    assert.equal(orderedReads, 1)
  } finally {
    if (iterator) Object.defineProperty(registry, Symbol.iterator, iterator)
    else delete registry[Symbol.iterator]
    restore()
    if (ownHandle) Object.defineProperty(f.references, 'handleFor', ownHandle)
    else delete f.references.handleFor
    if (ownRow) Object.defineProperty(f.references, 'allocationRow', ownRow)
    else delete f.references.allocationRow
  }
  f.references.assertPopulationReview(recipe)
})

test('installed allocation handle lookup still parses copied and mutable caller handles', async t => {
  const f = await fixture(['Pc'])
  t.after(() => f.close())
  const handle = f.references.handleFor(f.player),
    copy = { ...handle }
  const row = f.references.allocationRow(handle)
  assert.equal(row?.actor === f.player, true)
  assert.equal(f.references.allocationRow(copy) === row, true)
  copy.low = (copy.low ^ 8) >>> 0
  assert.equal(f.references.allocationRow(copy), null)
  copy.low = handle.low
  let reads = 0
  const accessor = Object.freeze({
    get low() {
      reads++
      return handle.low
    },
    high: handle.high,
  })
  assert.throws(() => f.references.allocationRow(accessor), /missing own data/)
  assert.equal(reads, 0)
  assert.equal(f.references.allocationRow(copy) === row, true)
})

test('ordinary component review calls a replacement every on the exact component list', async t => {
  const f = await fixture(['Pc'])
  t.after(() => f.close())
  const handle = f.references.handleFor(f.player),
    before = f.references.allocationRow(handle)
  const components = f.player.components,
    every = components.every
  const fault = new Error('component review failed')
  let calls = 0
  Object.defineProperty(components, 'every', {
    configurable: true,
    value(this: unknown, callback: Function) {
      assert.equal(this === components, true)
      if (++calls === 2) throw fault
      return Reflect.apply(every, this, [callback])
    },
  })
  try {
    assert.throws(
      () => f.references.allocationRow(handle),
      error => error === fault,
    )
  } finally {
    Reflect.deleteProperty(components, 'every')
  }
  assert.equal(f.references.allocationRow(handle) === before, true)
})

test('allocationRow projection memo still reviews dynamic names membership and pool validity before reuse', async t => {
  const f = await fixture(['Pc', 'Scenery'], 'd'.repeat(32), true, true, true)
  t.after(() => f.close())
  const actor = f.byType('Scenery'),
    h = f.references.handleFor(actor),
    first = f.references.allocationRow(h),
    before = JSON.stringify(first.row)
  assert.equal(first.actor === actor, true)
  assert.equal(Object.isFrozen(first) && Object.isFrozen(first.row), true)
  assert.equal(f.references.allocationRow(h) === first, true, 'unchanged validated immutable projection may be shared')
  const token = actor.components[0],
    name = Object.getOwnPropertyDescriptor(token, 'componentName'),
    EntityClass = actor.constructor,
    selector = Object.getOwnPropertyDescriptor(EntityClass, 'componentToName')
  assert.ok(name && selector)
  let getterCalls = 0
  try {
    Object.defineProperty(token, 'componentName', {
      configurable: true,
      get() {
        getterCalls++
        return name.value
      },
    })
    assert.throws(() => f.references.allocationRow(h), /component token name changed/)
    assert.equal(getterCalls, 0, 'a warmed DTO cannot authorize a dynamic token getter')
  } finally {
    Object.defineProperty(token, 'componentName', name)
  }
  try {
    Object.defineProperty(EntityClass, 'componentToName', { ...selector, value: () => 'base' })
    assert.throws(() => f.references.allocationRow(h), /component-name selector changed/)
  } finally {
    Object.defineProperty(EntityClass, 'componentToName', selector)
  }
  const map = actor.map,
    registry = f.manager.entities
  actor.map = { id: map.id, entityManager: f.manager }
  try {
    assert.throws(() => f.references.allocationRow(h), /membership, prototype or map changed/)
  } finally {
    actor.map = map
  }
  f.manager.entities = new Map(registry)
  try {
    assert.throws(() => f.references.allocationRow(h), /current registry was superseded/)
  } finally {
    f.manager.entities = registry
  }
  const valid = api.OriginalObjectPool.prototype.isValidHandle
  let selectedChecks = 0
  api.OriginalObjectPool.prototype.isValidHandle = function (this: any, input: any) {
    if (sameHandle(input, h)) {
      selectedChecks++
      return false
    }
    return Reflect.apply(valid, this, [input])
  }
  try {
    assert.equal(f.references.allocationRow(h), null)
  } finally {
    api.OriginalObjectPool.prototype.isValidHandle = valid
  }
  assert.ok(selectedChecks > 0, 'a warmed DTO does not bypass the current pool handle')
  assert.equal(
    f.references.allocationRow(h) === first,
    true,
    'exact repair still requires a fresh review before projection reuse',
  )
  assert.equal(JSON.stringify(first.row), before, 'held immutable metadata did not become a mutable validation receipt')
})

test('allocationRow snapshots refresh current-ID state and survive genuine restore rollback without rewriting held rows', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const actor = f.entities.find((entity: any) => entity.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    saved = f.references.snapshot(),
    first = f.references.allocationRow(h),
    firstJson = JSON.stringify(first.row),
    raw = Buffer.from(f.references.currentObjectId(h)).toString('hex'),
    updated = f.references.allocationRow(h),
    updatedJson = JSON.stringify(updated.row)
  assert.equal(first.row.currentIdOrigin, 'source')
  assert.equal(first.row.modified, 0)
  assert.equal(updated === first, false, 'a changed frozen current record requires a new projection')
  assert.equal(updated.row.currentObjectId, raw)
  assert.equal(updated.row.currentIdOrigin, 'position')
  assert.equal(updated.row.modified, 1)
  assert.equal(updated.row.rawObjectId, first.row.rawObjectId)
  assert.equal(f.references.allocationRow(h) === updated, true)
  assert.equal(
    JSON.stringify(first.row),
    firstJson,
    'lazy current-ID publication leaves an already returned row unchanged',
  )
  const tx = f.references.prepareRestore(saved, f.manager.entities, f.mint())
  let applied = false
  try {
    tx.preflightApply()
    tx.apply()
    applied = true
    const restored = f.references.allocationRow(h),
      restoredJson = JSON.stringify(restored.row)
    assert.equal(restored === updated, false, 'a different installed Entry cannot reuse another state projection')
    assert.equal(restored.actor === actor, true)
    assert.equal(restored.row.currentObjectId, first.row.currentObjectId)
    assert.equal(restored.row.modified, 0)
    assert.equal(restored.row.currentIdOrigin, 'source')
    assert.equal(Object.isFrozen(restored) && Object.isFrozen(restored.row), true)
    assert.deepEqual(restored.row, first.row, 'restored immutable metadata matches the saved fields')
    tx.preflightRollback()
    tx.rollback()
    applied = false
    assert.equal(
      f.references.allocationRow(h) === updated,
      true,
      'rollback revalidates the exact previous Entry/current projection',
    )
    assert.equal(JSON.stringify(restored.row), restoredJson, 'a held restored snapshot does not follow rollback')
  } finally {
    if (applied) {
      tx.preflightRollback()
      tx.rollback()
    }
    tx.discard()
  }
  assert.equal(JSON.stringify(first.row), firstJson)
  assert.equal(JSON.stringify(updated.row), updatedJson)
})

test('allocationRow projection memo never revives a pooled allocation or a disposed reference owner', async t => {
  const f = await fixture(['Pc', 'Generic'])
  t.after(() => f.close())
  const actor = f.byType('Generic'),
    h = f.references.handleFor(actor),
    first = f.references.allocationRow(h),
    before = JSON.stringify(first.row),
    id = actor.id,
    sourcePath = actor.sourcePath,
    prototype = actor.base.prototype,
    map = actor.map
  f.manager.removeEntity(actor)
  const replacement = await f.manager.newEntity(id, { Base: { prototype } })
  replacement.sourcePath = sourcePath
  replacement.map = map
  assert.equal(
    replacement === actor,
    true,
    'actual Manager pool reuse preserves apparent Entity identity while changing its private allocation',
  )
  assert.throws(
    () => f.references.allocationRow(h),
    /allocation lease expired|allocation or component binding changed|allocation or component identity was superseded/,
  )
  assert.equal(
    JSON.stringify(first.row),
    before,
    'held metadata is historical data even when its actor object was reused',
  )
  f.references.dispose()
  assert.throws(() => f.references.allocationRow(h), /disposed registry/)
  assert.equal(JSON.stringify(first.row), before)
  assert.equal(Object.isFrozen(first) && Object.isFrozen(first.row), true)
})

function joinedSourceUniverse(f: any, batch: any, review: any) {
  const registration = f.manager.prepareUnchangedEntityRegistration(),
    universe = f.mint()
  let references: any
  try {
    references = api.prepareAuthorityRuntimeReferenceCapturedUniverse(
      f.references,
      f.manager.entities,
      universe,
      registration,
      batch,
      review,
    )
  } catch (error) {
    registration.rollback()
    universe.dispose()
    throw error
  }
  const scope = <T,>(body: () => T): T =>
      api.withAuthorityRuntimeReferenceCapturedUniverse(f.references, references, batch, review, body),
    joined = (phase: 'before' | 'installed' | 'rollback-complete') =>
      api.assertAuthorityRuntimeReferenceCapturedUniverseJoined(f.references, references, batch, phase)
  return { registration, universe, references, scope, joined }
}
test('genuine joined capture universe keeps exact Source allocations and lazy IDs through scoped apply undo tombstone retry and publication', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    witness = sourceCaptureFence(item),
    actor = f.entities.find((value: any) => value.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    before = captureImageHash(f.references.snapshot()),
    registry = f.manager.entities,
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    p = joinedSourceUniverse(f, batch, witness.review)
  p.joined('before')
  assert.throws(() => p.references.preflightApply(), /fresh actual supplier scope/)
  assert.throws(
    () => api.readAuthorityRuntimeReferenceCandidate(p.references.allocations, f.references, f.manager, registry),
    /fresh actual supplier scope/,
  )
  p.scope(() => p.references.preflightApply())
  p.registration.apply()
  p.scope(() => p.references.apply())
  p.joined('installed')
  const rows = p.scope(() =>
    api.readAuthorityRuntimeReferenceCandidate(
      p.references.allocations,
      f.references,
      f.manager,
      registry,
      'installed',
    ),
  )
  assert.equal(rows.filter((row: any) => row.actor).length, registry.size)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.references.resolve(h).entity === actor, true)
  assert.equal(f.references.objectState(h).currentObjectId, batch.references[0].saved.rawObjectId)
  p.scope(() => p.references.preflightRollback())
  p.scope(() => p.references.rollback())
  p.joined('rollback-complete')
  p.registration.rollback()
  assert.equal(captureImageHash(f.references.snapshot()), before)
  const forbidden = f.mint()
  try {
    assert.throws(() => f.references.prepareUniverse(registry, forbidden), /reserves/)
  } finally {
    forbidden.dispose()
  }
  p.references.discard()
  assert.throws(() => p.joined('rollback-complete'), /expired/)
  const retryBatch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    retry = joinedSourceUniverse(f, retryBatch, witness.review)
  retry.scope(() => retry.references.preflightApply())
  retry.registration.apply()
  retry.scope(() => retry.references.apply())
  retry.scope(() => retry.references.publish())
  retry.registration.publish()
  retry.references.discard()
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.references.resolve(h).entity === actor, true)
  assert.equal(f.references.objectState(h).currentObjectId, retryBatch.references[0].saved.rawObjectId)
  f.references.discardCaptures(batch)
  f.references.discardCaptures(retryBatch)
})
test('joined universe refuses copied foreign wrong-batch wrong-phase and different registry inputs before observer or caller body', async t => {
  const f = await sourceHistoryFixture(),
    foreign = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => foreign.close())
  const item = sourceCaptureOperand(f),
    witness = sourceCaptureFence(item),
    h = f.references.handleFor(item),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    p = joinedSourceUniverse(f, batch, witness.review)
  let calls = 0,
    traps = 0
  const unknown = new Proxy(Object.create(null), {
      get() {
        traps++
        throw Error('joined foreign read')
      },
      getPrototypeOf() {
        traps++
        throw Error('joined foreign prototype')
      },
    }),
    body = () => {
      calls++
      return 1
    },
    review = <T,>(fn: () => T): T => {
      calls++
      return fn()
    }
  for (const [owner, receipt, prefix] of [
    [foreign.references, p.references, batch],
    [f.references, { ...p.references }, batch],
    [f.references, p.references, { ...batch }],
    [f.references, unknown, batch],
  ])
    assert.throws(
      () => api.withAuthorityRuntimeReferenceCapturedUniverse(owner, receipt, prefix, review, body),
      /foreign|expired|reentrant/,
    )
  assert.equal(calls, 0)
  assert.equal(traps, 0)
  assert.throws(() => p.joined('installed'), /phase/)
  assert.throws(() => f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]), /reserves/)
  assert.throws(() => api.prepareAuthorityRuntimeReferenceCapturesCommit(f.references, batch), /quiescent/)
  p.references.discard()
  p.registration.rollback()
  f.references.discardCaptures(batch)
  const wrong = f.manager.prepareStagedEntities([]),
    universe = f.mint(),
    next = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }])
  try {
    assert.throws(
      () =>
        api.prepareAuthorityRuntimeReferenceCapturedUniverse(
          f.references,
          wrong.entityRegistry,
          universe,
          wrong,
          next,
          review,
        ),
      /may not adopt/,
    )
    assert.equal(calls, 0)
  } finally {
    wrong.rollback()
    universe.dispose()
    f.references.discardCaptures(next)
  }
})
test('genuine joined universe preparation preflight and indexed readers close each Source supplier before later repair', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    h = f.references.handleFor(item),
    witness = sourceCaptureFence(item),
    before = captureImageHash(f.references.snapshot())
  for (const operation of ['prepare', 'preflight', 'read'] as const) {
    const batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
      registration = f.manager.prepareUnchangedEntityRegistration(),
      universe = f.mint(),
      p =
        operation === 'prepare'
          ? null
          : api.prepareAuthorityRuntimeReferenceCapturedUniverse(
              f.references,
              f.manager.entities,
              universe,
              registration,
              batch,
              witness.review,
            )
    let mutations = 0,
      repairs = 0
    const restore = withSourceCaptureGet(f, () => {
      if (witness.depth > 0 && !mutations) {
        mutations++
        item.item.parent = witness.parent === null ? 'owned joined changed parent' : null
      }
    })
    f.nativeMap.onRead = () => {
      if (mutations) {
        repairs++
        item.item.parent = witness.parent
      }
    }
    try {
      assert.throws(() => {
        if (operation === 'prepare')
          api.prepareAuthorityRuntimeReferenceCapturedUniverse(
            f.references,
            f.manager.entities,
            universe,
            registration,
            batch,
            witness.review,
          )
        else
          api.withAuthorityRuntimeReferenceCapturedUniverse(f.references, p, batch, witness.review, () => {
            if (operation === 'preflight') p.preflightApply()
            else api.readAuthorityRuntimeReferenceCandidate(p.allocations, f.references, f.manager, f.manager.entities)
          })
      }, /owned capture parent operand changed/)
    } finally {
      restore()
      f.nativeMap.onRead = null
      item.item.parent = witness.parent
      p?.discard()
      registration.rollback()
      universe.dispose()
      f.references.discardCaptures(batch)
    }
    assert.equal(mutations, 1, operation)
    assert.equal(repairs, 0, operation)
    assert.equal(captureImageHash(f.references.snapshot()), before)
  }
})
test('joined universe retains thrown undefined clears failed preflight and revokes captured supplier callbacks while native discard remains available', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    witness = sourceCaptureFence(item),
    actor = f.entities.find((value: any) => value.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    p = joinedSourceUniverse(f, batch, witness.review)
  p.scope(() => p.references.preflightApply())
  f.nativeMap.onRead = () => {
    throw undefined
  }
  let failed = false,
    error: unknown
  try {
    p.scope(() => p.references.preflightApply())
  } catch (fault) {
    failed = true
    error = fault
  } finally {
    f.nativeMap.onRead = null
  }
  assert.equal(failed, true)
  assert.equal(error, undefined)
  assert.throws(() => p.scope(() => p.references.apply()), /preflight/)
  let escaped: (() => unknown) | undefined
  const observe = <T,>(body: () => T): T => {
    escaped = body
    return body()
  }
  api.withAuthorityRuntimeReferenceCapturedUniverse(f.references, p.references, batch, observe, () =>
    api.readAuthorityRuntimeReferenceCandidate(p.references.allocations, f.references, f.manager, f.manager.entities),
  )
  assert.ok(escaped)
  const calls = f.nativeMap.calls
  assert.throws(() => escaped!(), /exactly once synchronously/)
  assert.equal(f.nativeMap.calls, calls)
  item.item.parent = witness.parent === null ? 'owned discard-only changed parent' : null
  try {
    p.references.discard()
  } finally {
    item.item.parent = witness.parent
    p.registration.rollback()
    f.references.discardCaptures(batch)
  }
  assert.throws(() => p.joined('before'), /expired/)
})
test('joined native Scope identity refuses an escaped Manager accessor before dispatch and allows an honest exact retry', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    witness = sourceCaptureFence(item),
    actor = f.entities.find((value: any) => value.base.type === 'Scenery'),
    h = f.references.handleFor(actor)
  let receiver: any
  f.nativeMap.onRead = (value: unknown) => {
    receiver = value
  }
  const batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }])
  f.nativeMap.onRead = null
  assert.ok(receiver)
  const descriptor = Object.getOwnPropertyDescriptor(receiver, 'manager')!,
    registration = f.manager.prepareUnchangedEntityRegistration(),
    universe = f.mint()
  let calls = 0
  Object.defineProperty(receiver, 'manager', {
    configurable: descriptor.configurable,
    enumerable: descriptor.enumerable,
    get() {
      calls++
      return f.manager
    },
  })
  try {
    assert.throws(
      () =>
        api.prepareAuthorityRuntimeReferenceCapturedUniverse(
          f.references,
          f.manager.entities,
          universe,
          registration,
          batch,
          witness.review,
        ),
      /DATA|Scope|dispatch|identity/,
    )
  } finally {
    Object.defineProperty(receiver, 'manager', descriptor)
    registration.rollback()
    universe.dispose()
  }
  assert.equal(calls, 0)
  const p = joinedSourceUniverse(f, batch, witness.review)
  p.references.discard()
  p.registration.rollback()
  f.references.discardCaptures(batch)
})

test('legacy normal Reference preparation retains the actual Object.freeze receiver outside joined mode', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const universe = f.mint(),
    native = Object.freeze,
    descriptor = Object.getOwnPropertyDescriptor(Object, 'freeze')!
  let calls = 0,
    bad = 0,
    prepared: any
  Object.defineProperty(Object, 'freeze', {
    ...descriptor,
    value: function <T>(this: unknown, value: T): Readonly<T> {
      calls++
      if (this !== Object) bad++
      return Reflect.apply(native, this, [value]) as Readonly<T>
    },
  })
  try {
    prepared = f.references.prepareUniverse(f.manager.entities, universe)
  } finally {
    Object.defineProperty(Object, 'freeze', descriptor)
    prepared?.discard()
    universe.dispose()
  }
  assert.equal(calls > 0, true)
  assert.equal(bad, 0)
})

test('joined scope latches a caught first undefined supplier failure before a later metadata repair and still permits native discard', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    witness = sourceCaptureFence(item),
    h = f.references.handleFor(item),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    p = joinedSourceUniverse(f, batch, witness.review)
  let sourceCalls = 0,
    caught = 0,
    outerFailed = false,
    outer: unknown
  const review = <T,>(body: () => T): T => {
    sourceCalls++
    throw undefined
  }
  try {
    api.withAuthorityRuntimeReferenceCapturedUniverse(f.references, p.references, batch, review, () => {
      for (let i = 0; i < 2; i++)
        try {
          p.references.preflightApply()
        } catch (error) {
          caught++
          assert.equal(error, undefined)
        }
    })
  } catch (error) {
    outerFailed = true
    outer = error
  }
  assert.equal(outerFailed, true)
  assert.equal(outer, undefined)
  assert.equal(caught, 2)
  assert.equal(sourceCalls, 1, 'a later provider cannot run after the first caught scope fault')
  p.references.discard()
  p.registration.rollback()
  f.references.discardCaptures(batch)
})
test('joined publication fault has a native terminal attestation and cleanup never replays installed capture authority', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    witness = sourceCaptureFence(item),
    actor = f.entities.find((value: any) => value.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    p = joinedSourceUniverse(f, batch, witness.review)
  p.scope(() => p.references.preflightApply())
  p.registration.apply()
  p.scope(() => p.references.apply())
  let armed = true,
    entered = 0
  const restore = withSourceCaptureGet(f, () => {
    if (witness.depth > 0 && armed) {
      armed = false
      entered++
      throw undefined
    }
  })
  let failed = false,
    error: unknown
  try {
    p.scope(() => p.references.publish())
  } catch (fault) {
    failed = true
    error = fault
  } finally {
    restore()
  }
  assert.equal(failed, true)
  assert.equal(error, undefined)
  assert.equal(entered, 1)
  api.assertAuthorityRuntimeReferenceCapturedUniverseJoined(f.references, p.references, batch, 'published')
  assert.throws(() => p.joined('installed'), /phase/)
  p.registration.publish()
  p.references.discard()
  assert.throws(
    () => api.assertAuthorityRuntimeReferenceCapturedUniverseJoined(f.references, p.references, batch, 'published'),
    /expired/,
  )
  assert.equal(f.references.objectState(h).currentObjectId, batch.references[0].saved.rawObjectId)
  f.references.discardCaptures(batch)
})
test('joined scope refuses own transitive headless callbacks before dispatch and consumes ordinary rejected native Promise results', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    witness = sourceCaptureFence(item),
    h = f.references.handleFor(item),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    registration = f.manager.prepareUnchangedEntityRegistration(),
    universe = f.mint(),
    options = f.manager.gameEngine.options,
    headless = Object.getOwnPropertyDescriptor(options, 'headless')!,
    systems = Object.getOwnPropertyDescriptor(f.manager, 'systems')!
  let headlessCalls = 0,
    systemCalls = 0
  try {
    Object.defineProperty(options, 'headless', {
      configurable: true,
      get() {
        headlessCalls++
        return true
      },
    })
    Object.defineProperty(f.manager, 'systems', {
      configurable: true,
      get() {
        systemCalls++
        return systems.value
      },
    })
    assert.throws(
      () =>
        api.prepareAuthorityRuntimeReferenceCapturedUniverse(
          f.references,
          f.manager.entities,
          universe,
          registration,
          batch,
          witness.review,
        ),
      /callback-free|DATA|headless/,
    )
  } finally {
    Object.defineProperty(options, 'headless', headless)
    Object.defineProperty(f.manager, 'systems', systems)
    registration.rollback()
    universe.dispose()
  }
  assert.equal(headlessCalls, 0)
  assert.equal(systemCalls, 0)
  const p = joinedSourceUniverse(f, batch, witness.review)
  assert.throws(
    () => p.scope(() => Promise.reject(new Error('owned ordinary rejected metadata result'))),
    /finish synchronously/,
  )
  await new Promise<void>(resolve => setImmediate(resolve))
  p.references.discard()
  p.registration.rollback()
  f.references.discardCaptures(batch)
})

test('joined Source capture reads branded native Flags DATA and refuses unbranded flag proxies before traps', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const item = sourceCaptureOperand(f),
    witness = sourceCaptureFence(item),
    actor = f.entities.find((value: any) => value.base.type === 'Scenery'),
    h = f.references.handleFor(actor),
    batch = f.references.prepareCaptures([{ handle: h, previousSaved: Buffer.alloc(40) }]),
    flags = actor.base.flags,
    has = Object.getOwnPropertyDescriptor(flags, 'has'),
    baseFlags = Object.getOwnPropertyDescriptor(actor.base, 'flags')
  let methods = 0,
    proxyTraps = 0,
    p: any
  try {
    // Genuine loader Flags keep their physical Set semantics. The new native
    // read does not resolve even an own getter for the presentation has method.
    Object.defineProperty(flags, 'has', {
      configurable: true,
      get() {
        methods++
        throw new Error('owned Flags.has getter must not execute')
      },
    })
    p = joinedSourceUniverse(f, batch, witness.review)
    p.scope(() => p.references.preflightApply())
    assert.equal(methods, 0)
    p.references.discard()
    p.registration.rollback()
    p = undefined
  } finally {
    if (has) Object.defineProperty(flags, 'has', has)
    else Reflect.deleteProperty(flags, 'has')
    p?.references.discard()
    p?.registration.rollback()
  }
  const wasDynamic = flags.has('Dynamic')
  try {
    if (wasDynamic) flags.remove('Dynamic')
    else flags.add('Dynamic')
    assert.throws(
      () => joinedSourceUniverse(f, batch, witness.review),
      /capture input changed before commit/,
      'fresh native Dynamic0x2000 still belongs to the original capture journal',
    )
  } finally {
    if (wasDynamic) flags.add('Dynamic')
    else flags.remove('Dynamic')
  }
  const unbranded = new Proxy(flags, {
    get() {
      proxyTraps++
      throw new Error('unbranded Flags get trap')
    },
    getPrototypeOf() {
      proxyTraps++
      throw new Error('unbranded Flags prototype trap')
    },
  })
  try {
    Object.defineProperty(actor.base, 'flags', {
      configurable: true,
      enumerable: baseFlags?.enumerable ?? true,
      writable: true,
      value: unbranded,
    })
    assert.throws(() => joinedSourceUniverse(f, batch, witness.review), /unbranded proxy refused before DATA access/)
    assert.equal(
      proxyTraps,
      0,
      'the native read recognizes only defining loader wrappers, never arbitrary Proxy content',
    )
  } finally {
    if (baseFlags) Object.defineProperty(actor.base, 'flags', baseFlags)
    else Reflect.deleteProperty(actor.base, 'flags')
  }
  const retry = joinedSourceUniverse(f, batch, witness.review)
  retry.references.discard()
  retry.registration.rollback()
  f.references.discardCaptures(batch)
})

test('allocating Reference scopes use a genuine changed registration and preserve live handles through native publication', async t => {
  const f = await fixture(['Pc', 'Food'], '8'.repeat(32), true, true)
  t.after(() => f.close())
  const before = f.manager.entities,
    actors = [...before.values()],
    handles = actors.map((e: any) => f.references.handleFor(e)),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    review = <T,>(body: () => T): T => body(),
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review),
    prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      f.references,
      registry,
      universe,
      registration,
      review,
    ),
    run = <T,>(body: () => T): T =>
      api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, review, body)
  assert.equal(before === registry, false)
  assert.throws(() => prepared.preflight(), { code: 'UNSUPPORTED_RUNTIME_REFERENCE' })
  assert.throws(
    () =>
      api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, { ...prepared }, review, () =>
        assert.fail('copied receipt dispatched'),
      ),
    { code: 'UNSUPPORTED_RUNTIME_REFERENCE' },
  )
  run(() => prepared.preflight())
  registration.apply()
  run(() => prepared.apply())
  for (let i = 0; i < actors.length; i++) assert.equal(sameHandle(f.references.handleFor(actors[i]), handles[i]), true)
  registration.publish()
  run(() => prepared.publish())
  api.assertAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, registration)
  prepared.discard()
  assert.throws(() => run(() => assert.fail('retired operation dispatched')), { code: 'UNSUPPORTED_RUNTIME_REFERENCE' })
  for (let i = 0; i < actors.length; i++) assert.equal(sameHandle(f.references.handleFor(actors[i]), handles[i]), true)
})

test('allocating Reference rollback retains native phase until the genuine physical registration rewind completes', async t => {
  const f = await fixture(['Pc', 'Food'], '9'.repeat(32), true, true)
  t.after(() => f.close())
  const before = f.manager.entities,
    revision = f.references.allocationRevision(),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    review = <T,>(body: () => T): T => body(),
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review),
    prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      f.references,
      registry,
      universe,
      registration,
      review,
    ),
    run = <T,>(body: () => T): T =>
      api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, review, body)
  run(() => prepared.preflight())
  registration.apply()
  run(() => prepared.apply())
  run(() => prepared.preflightRollback())
  run(() => prepared.rollback())
  assert.equal(f.manager.entities === registry, true, 'inner Reference undo precedes the outer physical Map rewind')
  api.assertAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, registration)
  registration.rollback()
  assert.equal(f.manager.entities === before, true)
  api.assertAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, registration)
  assert.equal(f.references.allocationRevision() === revision, true)
  prepared.discard()
})

test('native allocating selected members use actual registration phase without invoking staging-host suppliers', async t => {
  const f = await fixture(['Pc', 'Food'], 'a'.repeat(32), true, true)
  t.after(() => f.close())
  const registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    actor = f.entities[0],
    review = <T,>(body: () => T): T => body(),
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review),
    prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      f.references,
      registry,
      universe,
      registration,
      review,
    ),
    run = <T,>(body: () => T): T =>
      api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, review, body),
    host = Object.getOwnPropertyDescriptor(f.manager, 'assertStagingHost')
  let calls = 0
  const read = (phase: 'before' | 'installed') =>
    api.readAuthorityRuntimeReferenceCandidateSelectedMember(
      prepared.allocations,
      f.references,
      f.manager,
      registry,
      actor,
      phase,
      registration,
    )
  try {
    Object.defineProperty(f.manager, 'assertStagingHost', {
      configurable: true,
      value() {
        calls++
        throw Error('unreached staging-host replacement')
      },
    })
    const selected = run(() => read('before'))
    assert.equal(selected.actor === actor, true)
    assert.equal(calls, 0)
  } finally {
    if (host) Object.defineProperty(f.manager, 'assertStagingHost', host)
    else Reflect.deleteProperty(f.manager, 'assertStagingHost')
  }
  run(() => prepared.preflight())
  registration.apply()
  run(() => prepared.apply())
  registration.publish()
  try {
    Object.defineProperty(f.manager, 'assertStagingHost', {
      configurable: true,
      value() {
        calls++
        throw Error('unreached published staging-host replacement')
      },
    })
    const selected = run(() => read('installed'))
    assert.equal(selected.actor === actor, true)
    assert.equal(calls, 0)
  } finally {
    if (host) Object.defineProperty(f.manager, 'assertStagingHost', host)
    else Reflect.deleteProperty(f.manager, 'assertStagingHost')
  }
  run(() => prepared.publish())
  prepared.discard()
})

test('native registration Map fallback keeps the actual result and exact first caught duplicate fault before fresh retry', async () => {
  const f = await fixture(['Pc', 'Food'], 'a'.repeat(32), true, true),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry
  let armed = false,
    request: any,
    firstFault: unknown,
    nativeCalls = 0
  const review = <T,>(body: () => T, token?: unknown): T => {
      if (!armed || token === undefined) {
        const result = body()
        return token === undefined ? result : ('ignored observer result' as T)
      }
      request = token
      const result = body()
      nativeCalls++
      try {
        api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(token)
      } catch (error) {
        firstFault = error
      }
      return result
    },
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review)
  let prepared: any
  try {
    prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      f.references,
      registry,
      universe,
      registration,
      review,
    )
    const read = () =>
      api.readAuthorityRuntimeReferenceCandidateSelectedMember(
        prepared.allocations,
        f.references,
        f.manager,
        registry,
        f.entities[0],
        'before',
        registration,
      )
    assert.throws(
      () =>
        api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, review, () => {
          armed = true
          try {
            read()
            assert.fail('caught duplicate must keep the frame failed')
          } catch (error) {
            assert.equal(error === firstFault, true, 'first native duplicate fault is preserved')
          }
          try {
            read()
            assert.fail('repair cannot reactivate the failed frame')
          } catch (error) {
            assert.equal(error === firstFault, true, 'same frame keeps its exact first fault')
          }
        }),
      (error: unknown) => error === firstFault,
    )
    assert.equal(typeof firstFault, 'object')
    assert.equal(nativeCalls, 1)
    assert.throws(() => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request), /unminted|expired/)
    armed = false
    const selected = api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, review, read)
    assert.equal(selected.actor === f.entities[0], true, 'observer substitution never changes the actual native result')
  } finally {
    armed = false
    try {
      prepared?.discard()
    } finally {
      try {
        registration.rollback()
      } finally {
        universe.dispose()
        f.close()
      }
    }
  }
})

test('native registration Map fallback refuses a missing primitive and revokes its request before honest preparation retry', async () => {
  const f = await fixture(['Pc', 'Food'], 'b'.repeat(32), true, true),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    beforeRegistry = f.manager.entities,
    before = captureImageHash(f.references.snapshot())
  let suppress = true,
    request: any
  const review = <T,>(body: () => T, token?: unknown): T => {
      if (suppress && token !== undefined) {
        request = token
        return undefined as T
      }
      return body()
    },
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review)
  let prepared: any
  try {
    assert.throws(
      () =>
        api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
          f.references,
          registry,
          universe,
          registration,
          review,
        ),
      /must execute exactly once/,
    )
    assert.equal(f.manager.entities === beforeRegistry, true)
    assert.equal(captureImageHash(f.references.snapshot()), before)
    assert.throws(
      () => api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request),
      /unminted|expired/,
    )
    suppress = false
    prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      f.references,
      registry,
      universe,
      registration,
      review,
    )
    const selected = api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, review, () =>
      api.readAuthorityRuntimeReferenceCandidateSelectedMember(
        prepared.allocations,
        f.references,
        f.manager,
        registry,
        f.entities[0],
        'before',
        registration,
      ),
    )
    assert.equal(selected.actor === f.entities[0], true)
  } finally {
    try {
      prepared?.discard()
    } finally {
      try {
        registration.rollback()
      } finally {
        universe.dispose()
        f.close()
      }
    }
  }
})

const fixedRunProjection = (rows: any[]) =>
  rows.map(value => ({
    key: value.row.key,
    actor: value.actor?.sourcePath ?? null,
    incarnation: value.row.incarnation,
    handle: { low: value.row.handle.low, high: value.row.handle.high },
  }))
async function fixedRunReferenceFixture() {
  let observed: any
  const f = await fixture(['Pc', 'Scenery', 'Food'], 'f'.repeat(32), true, true, true, [1002], value => {
      observed = value
    }),
    leases = new Map<any, any>()
  f.references.currentNativeMap()
  const scope = observed
  observed = null
  assert.ok(scope)
  assert.equal(scope.mapRows.length, 2)
  const registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    review = <T,>(body: () => T): T => body(),
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review),
    own = Object.getOwnPropertyDescriptor(f.manager, 'captureEntityAllocation'),
    native = f.manager.captureEntityAllocation
  let prepared: any
  try {
    Object.defineProperty(f.manager, 'captureEntityAllocation', {
      configurable: true,
      value: function (this: unknown, entity: unknown) {
        const lease = Reflect.apply(native, this, [entity])
        leases.set(entity, lease)
        return lease
      },
    })
    prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      f.references,
      registry,
      universe,
      registration,
      review,
    )
  } catch (error) {
    registration.rollback()
    universe.dispose()
    f.close()
    throw error
  } finally {
    if (own) Object.defineProperty(f.manager, 'captureEntityAllocation', own)
    else Reflect.deleteProperty(f.manager, 'captureEntityAllocation')
  }
  const read = () =>
      api.readAuthorityRuntimeReferenceCandidate(prepared.allocations, f.references, f.manager, registry),
    run = (review: any, body: () => unknown = read) =>
      api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, review, body)
  assert.ok(api.getFixedAllocationStructure(f.manager, f.player))
  assert.ok(api.getFixedAllocationStructure(f.manager, f.byType('Scenery')))
  assert.equal(
    api.getFixedAllocationStructure(f.manager, f.byType('Food')),
    null,
    'the fresh actual InitialWorld exclusion leaves one real mixed row',
  )
  assert.ok(leases.get(f.player), 'actual Ref construction captured a genuine ordinary Manager lease')
  return {
    f,
    scope,
    leases,
    registration,
    registry,
    prepared,
    read,
    run,
    close() {
      try {
        prepared.discard()
      } finally {
        try {
          registration.rollback()
        } finally {
          universe.dispose()
          f.close()
        }
      }
    },
  }
}

test('genuine fixed binding runs group prepared rows while ordinary and explicit fallback keep exact provider counts', async () => {
  const p = await fixedRunReferenceFixture()
  let genericCalls = 0,
    unexpected = 0,
    explicitCalls = 0,
    fallbackRuns = 0,
    directCalls = 0,
    directRuns = 0
  const generic = <T,>(body: () => T, request?: unknown): T => {
      genericCalls++
      if (
        request &&
        api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-binding-run'
      )
        unexpected++
      return body()
    },
    fallback = <T,>(body: () => T, request?: unknown): T => {
      if (!request) {
        explicitCalls++
        return body()
      }
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-binding-run') {
        fallbackRuns++
        return body()
      }
      if (info.kind === 'fixed-universe-read') return body()
      explicitCalls++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    },
    direct = <T,>(body: () => T, request?: unknown): T => {
      if (!request) {
        directCalls++
        return body()
      }
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-binding-run') directRuns++
      else directCalls++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    }
  try {
    const baseline = fixedRunProjection(p.run(generic) as any[]),
      oldCount = genericCalls
    assert.equal(unexpected, 0, 'ordinary generic body reviewers never acquire the grouping protocol')
    assert.equal(baseline.length, p.f.entities.length)
    assert.deepEqual(fixedRunProjection(p.run(fallback) as any[]), baseline)
    assert.ok(fallbackRuns > 0, 'actual supplied fallback was exercised')
    assert.equal(explicitCalls, oldCount, 'the original inner provider counts remain exact')
    assert.deepEqual(fixedRunProjection(p.run(direct) as any[]), baseline)
    assert.ok(directRuns > 0, 'actual private structured run executed')
    assert.ok(directCalls < oldCount, 'grouped native checks remove repeated external provider boundaries')
  } finally {
    p.close()
  }
})

test('fixed binding perform refuses changed lease iterator proxy and fixed-current paths before any unknown provider then retries', async t => {
  const p = await fixedRunReferenceFixture(),
    entity = p.f.player,
    lease = p.leases.get(entity),
    structure = api.getFixedAllocationStructure(p.f.manager, entity),
    nativeGet = Map.prototype.get,
    iteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
    prototypeKey = String(entity.base.prototype),
    prototype = p.f.manager.prototypes.get(prototypeKey)
  const cases = [
    'lease-get-accessor',
    'lease-get-custom',
    'current-registry-proxy',
    'pair-iterator-accessor',
    'array-next-custom',
    'weak-deref-custom',
    'fixed-prototype-stale',
  ]
  try {
    for (const name of cases) {
      let reached = 0,
        calls = 0,
        failed = false,
        fault: unknown,
        attempted = false,
        requestSeen: any
      const aware = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-binding-run')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        requestSeen = request
        let undo = () => {}
        try {
          if (name === 'lease-get-accessor' || name === 'lease-get-custom') {
            const map = p.f.manager.entities,
              d = Object.getOwnPropertyDescriptor(map, 'get')
            undo = () => {
              if (d) Object.defineProperty(map, 'get', d)
              else Reflect.deleteProperty(map, 'get')
            }
            Object.defineProperty(
              map,
              'get',
              name === 'lease-get-accessor'
                ? {
                    configurable: true,
                    get() {
                      calls++
                      return nativeGet
                    },
                  }
                : {
                    configurable: true,
                    value: function (this: unknown, key: unknown) {
                      calls++
                      return Reflect.apply(nativeGet, this, [key])
                    },
                  },
            )
            assert.equal(api.isManagerEntityAllocationLeaseCallbackFree(p.f.manager, entity, lease), false)
            assert.equal(api.isFixedAllocationStructureIdentityCallbackFree(structure, p.f.manager, entity), true)
            assert.equal(calls, 0)
          } else if (name === 'current-registry-proxy') {
            const d = Object.getOwnPropertyDescriptor(p.f.manager, 'entities')!
            undo = () => Object.defineProperty(p.f.manager, 'entities', d)
            Object.defineProperty(p.f.manager, 'entities', {
              ...d,
              value: new Proxy(d.value, {
                get() {
                  calls++
                  throw Error('unreached registry Proxy')
                },
                getOwnPropertyDescriptor() {
                  calls++
                  throw Error('unreached registry Proxy descriptor')
                },
              }),
            })
          } else if (name === 'pair-iterator-accessor') {
            const pair = p.scope.mapRows[0],
              d = Object.getOwnPropertyDescriptor(pair, Symbol.iterator)
            undo = () => {
              if (d) Object.defineProperty(pair, Symbol.iterator, d)
              else Reflect.deleteProperty(pair, Symbol.iterator)
            }
            Object.defineProperty(pair, Symbol.iterator, {
              configurable: true,
              get() {
                calls++
                return Array.prototype[Symbol.iterator]
              },
            })
          } else if (name === 'array-next-custom') {
            const d = Object.getOwnPropertyDescriptor(iteratorPrototype, 'next')!
            undo = () => Object.defineProperty(iteratorPrototype, 'next', d)
            Object.defineProperty(iteratorPrototype, 'next', {
              ...d,
              value: function (this: unknown, ...args: unknown[]) {
                calls++
                return Reflect.apply(d.value, this, args)
              },
            })
          } else if (name === 'weak-deref-custom') {
            const d = Object.getOwnPropertyDescriptor(WeakRef.prototype, 'deref')!
            undo = () => Object.defineProperty(WeakRef.prototype, 'deref', d)
            Object.defineProperty(WeakRef.prototype, 'deref', {
              ...d,
              value: function (this: unknown) {
                calls++
                return Reflect.apply(d.value, this, [])
              },
            })
          } else {
            undo = () => p.f.manager.prototypes.set(prototypeKey, prototype)
            p.f.manager.prototypes.delete(prototypeKey)
            assert.equal(api.isFixedAllocationStructureIdentityCallbackFree(structure, p.f.manager, entity), false)
          }
          attempted = true
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } finally {
          undo()
        }
      }
      try {
        p.run(aware)
      } catch (error) {
        failed = true
        fault = error
      }
      assert.equal(failed, true, name + ' must refuse changed admission')
      assert.equal(attempted, true, name + ' reached actual perform after fixture checks')
      assert.notEqual(Object.getOwnPropertyDescriptor(Object(fault), 'code')?.value, 'ERR_ASSERTION')
      assert.equal(reached, 1, name + ' reached actual run dispatch')
      assert.equal(calls, 0, name + ' never invokes inspected provider')
      assert.throws(
        () => api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(requestSeen),
        /unminted|expired/,
      )
      const honest = <T,>(body: () => T, request?: unknown): T =>
        request ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
      assert.equal((p.run(honest) as any[]).length, p.f.entities.length)
      t.diagnostic(name + ' refused before provider and fresh retry passed')
    }
  } finally {
    p.close()
  }
})

test('fixed binding requests preserve duplicate missing and thrown undefined first faults and revoke before fresh retry', async () => {
  const p = await fixedRunReferenceFixture()
  try {
    for (const mode of ['duplicate', 'missing', 'undefined']) {
      let reached = 0,
        first: unknown,
        failed = false,
        caught: unknown,
        requestSeen: any
      const review = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-binding-run')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        requestSeen = request
        if (mode === 'missing') return undefined as T
        const actual = api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (mode === 'undefined') throw undefined
        try {
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } catch (error) {
          first = error
        }
        return actual
      }
      try {
        p.run(review)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true)
      assert.equal(reached, 1)
      if (mode === 'duplicate') {
        assert.ok(first)
        assert.equal(caught === first, true, 'caught duplicate remains the exact first fault')
      }
      if (mode === 'undefined') assert.equal(caught, undefined, 'actual thrown undefined is distinct from no throw')
      assert.throws(
        () => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(requestSeen),
        /unminted|expired/,
      )
      const honest = <T,>(body: () => T, request?: unknown): T =>
        request ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
      assert.equal((p.run(honest) as any[]).length, p.f.entities.length)
    }
  } finally {
    p.close()
  }
})

// Current-binding requests use genuine selected native Source rows. The
// initial-only fixed profile is installed before the actual Universe capture;
// Item prototypes stay explicitly excluded and exercise the old path.
async function currentBindingReferenceFixture() {
  const f = await sourceFixture('c'.repeat(32), true),
    actor = f.entries
      .map((value: any) => value.entity)
      .find((value: any) => value.base.type === 'Container' && api.getFixedAllocationStructure(f.manager, value)),
    item = f.entries.map((value: any) => value.entity).find((value: any) => value.item)
  assert.ok(actor && item, 'actual owned Source has a structured source container and an excluded item')
  assert.equal(api.getFixedAllocationStructure(f.manager, item), null)
  const handle = f.references.handleFor(actor),
    itemHandle = f.references.handleFor(item),
    before = f.manager.entities,
    revision = f.references.allocationRevision(),
    poolMethod = Object.getOwnPropertyDescriptor(api.OriginalObjectPool.prototype, 'isValidHandle')!
  let pool: any
  // Observe the actual receiver through one original current-row read before
  // any registration frame; restore the defining prototype before admission.
  try {
    Object.defineProperty(api.OriginalObjectPool.prototype, 'isValidHandle', {
      ...poolMethod,
      value: function (this: unknown, ...args: unknown[]) {
        pool = this
        return Reflect.apply(poolMethod.value, this, args)
      },
    })
    f.references.allocationRow(handle)
  } finally {
    Object.defineProperty(api.OriginalObjectPool.prototype, 'isValidHandle', poolMethod)
  }
  assert.ok(pool)
  const review = <T,>(body: () => T): T => body(),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review),
    prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      f.references,
      registry,
      universe,
      registration,
      review,
    )
  let discarded = false,
    finished = false
  return {
    f,
    actor,
    item,
    handle,
    itemHandle,
    registration,
    prepared,
    universe,
    registry,
    before,
    revision,
    pool,
    run(observer: any, body: () => any = () => f.references.allocationRow(handle)): any {
      return api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, observer, body)
    },
    read: () => f.references.allocationRow(handle),
    readItem: () => f.references.allocationRow(itemHandle),
    discard() {
      prepared.discard()
      discarded = true
    },
    rewind() {
      registration.rollback()
      finished = true
    },
    close() {
      try {
        if (!discarded) prepared.discard()
      } finally {
        try {
          if (!finished) registration.rollback()
        } finally {
          f.close()
        }
      }
    },
  }
}
const currentBindingProjection = (value: any) => ({
  key: value.row.key,
  source: value.actor?.sourcePath ?? null,
  incarnation: value.row.incarnation,
  handle: { low: value.row.handle.low, high: value.row.handle.high },
})

test('fixed current Source binding requests retain original generic and fallback counts with pool checks outside the kernel', async () => {
  const p = await currentBindingReferenceFixture()
  let generic = 0,
    genericKinds = 0,
    fallbackCalls = 0,
    fallbackKinds = 0,
    directCalls = 0,
    directKinds = 0,
    poolCalls = 0
  const ordinary = <T,>(body: () => T, request?: unknown): T => {
      generic++
      if (
        request &&
        api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-current-binding'
      )
        genericKinds++
      return body()
    },
    fallback = <T,>(body: () => T, request?: unknown): T => {
      if (!request) {
        fallbackCalls++
        return body()
      }
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-current-allocation') {
        fallbackCalls++
        return body()
      }
      if (info.kind === 'fixed-current-binding') {
        fallbackKinds++
        return body()
      }
      fallbackCalls++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    },
    direct = <T,>(body: () => T, request?: unknown): T => {
      if (!request) {
        directCalls++
        return body()
      }
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-current-allocation') {
        directCalls++
        return body()
      }
      if (info.kind === 'fixed-current-binding') {
        directKinds++
        assert.equal(poolCalls, 1, 'actual pool handle check already executed before the binding request')
      } else directCalls++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    },
    descriptor = Object.getOwnPropertyDescriptor(p.pool, 'isValidHandle'),
    nativePoolCheck = api.OriginalObjectPool.prototype.isValidHandle,
    restorePool = () => {
      if (descriptor) Object.defineProperty(p.pool, 'isValidHandle', descriptor)
      else Reflect.deleteProperty(p.pool, 'isValidHandle')
    }
  try {
    const expected = currentBindingProjection(p.run(ordinary))
    assert.equal(genericKinds, 0, 'generic body reviewer never establishes native protocol')
    assert.deepEqual(currentBindingProjection(p.run(fallback)), expected)
    assert.equal(fallbackKinds, 1)
    assert.equal(fallbackCalls, generic, 'explicit fallback keeps every original inner provider boundary')
    try {
      Object.defineProperty(p.pool, 'isValidHandle', {
        configurable: true,
        value: function (this: unknown, ...args: unknown[]) {
          poolCalls++
          return Reflect.apply(nativePoolCheck, this, args)
        },
      })
      assert.deepEqual(currentBindingProjection(p.run(direct)), expected)
    } finally {
      restorePool()
    }
    assert.equal(poolCalls, 1)
    assert.equal(directKinds, 1)
    assert.ok(directCalls < generic, 'only the proved binding corridor removes repeated external closes')
    const before = directKinds
    p.run(direct, p.readItem)
    assert.equal(directKinds, before, 'real excluded Item keeps the original checked path')
  } finally {
    restorePool()
    p.close()
  }
})

test('fixed current binding perform freshly refuses selected Source lease dispatch before unknown callbacks then retries', async () => {
  const p = await currentBindingReferenceFixture(),
    map = p.f.manager.entities,
    get = Object.getOwnPropertyDescriptor(map, 'get'),
    nativeGet = Map.prototype.get
  try {
    for (const accessor of [true, false]) {
      let reached = 0,
        calls = 0,
        attempted = false,
        failed = false,
        caught: unknown,
        escaped: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind === 'fixed-current-allocation') return body()
        if (info.kind !== 'fixed-current-binding')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        try {
          Object.defineProperty(
            map,
            'get',
            accessor
              ? {
                  configurable: true,
                  get() {
                    calls++
                    return nativeGet
                  },
                }
              : {
                  configurable: true,
                  value: function (this: unknown, key: unknown) {
                    calls++
                    return Reflect.apply(nativeGet, this, [key])
                  },
                },
          )
          assert.equal(
            api.isFixedAllocationStructureIdentityCallbackFree(
              api.getFixedAllocationStructure(p.f.manager, p.actor),
              p.f.manager,
              p.actor,
            ),
            true,
            'fixed identity itself does not consume public registry.get',
          )
          attempted = true
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } finally {
          if (get) Object.defineProperty(map, 'get', get)
          else Reflect.deleteProperty(map, 'get')
        }
      }
      try {
        p.run(observer)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true)
      assert.equal(attempted, true)
      assert.equal(reached, 1)
      assert.equal(calls, 0)
      assert.notEqual(Object.getOwnPropertyDescriptor(Object(caught), 'code')?.value, 'ERR_ASSERTION')
      assert.throws(
        () => api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped),
        /expired|unminted/,
      )
      const honest = <T,>(body: () => T, request?: unknown): T =>
        request ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
      assert.equal(p.run(honest).actor === p.actor, true)
    }
  } finally {
    if (get) Object.defineProperty(map, 'get', get)
    else Reflect.deleteProperty(map, 'get')
    p.close()
  }
})

test('fixed current binding requests keep exact faults and genuine before installed and completed rollback phases', async () => {
  const p = await currentBindingReferenceFixture(),
    ordinary = <T,>(body: () => T): T => body()
  let honestKinds = 0
  const honest = <T,>(body: () => T, request?: unknown): T => {
    if (!request) return body()
    const kind = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind
    if (kind === 'fixed-current-allocation') return body()
    if (kind === 'fixed-current-binding') honestKinds++
    return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
  }
  try {
    for (const mode of ['duplicate', 'missing', 'undefined', 'promise']) {
      let reached = 0,
        failed = false,
        caught: unknown,
        first: unknown,
        escaped: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind === 'fixed-current-allocation') return body()
        if (info.kind !== 'fixed-current-binding')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        if (mode === 'missing') return undefined as T
        const result = api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (mode === 'undefined') throw undefined
        if (mode === 'promise') return Promise.reject(Error('owned returned current-binding Promise')) as T
        try {
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } catch (error) {
          first = error
        }
        return result
      }
      try {
        p.run(observer)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true)
      assert.equal(reached, 1)
      if (mode === 'duplicate') assert.equal(caught === first, true)
      if (mode === 'undefined') assert.equal(caught, undefined)
      assert.throws(() => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped), /expired|unminted/)
      assert.equal(p.run(honest).actor === p.actor, true)
    }
    const before = honestKinds
    assert.equal(p.run(honest).actor === p.actor, true)
    assert.equal(honestKinds, before + 1)
    p.run(ordinary, () => p.prepared.preflightApply())
    p.registration.apply()
    p.run(ordinary, () => p.prepared.apply())
    const installed = honestKinds
    assert.equal(p.run(honest).actor === p.actor, true)
    assert.equal(honestKinds, installed + 1)
    p.run(ordinary, () => p.prepared.preflightRollback())
    p.run(ordinary, () => p.prepared.rollback())
    assert.throws(
      () => p.run(honest),
      /registry was superseded/,
      'old Reference State does not adopt the still-installed candidate Manager Map',
    )
    p.rewind()
    assert.equal(p.f.manager.entities === p.before, true)
    const rewound = honestKinds
    assert.equal(p.run(honest).actor === p.actor, true)
    assert.equal(honestKinds, rewound + 1)
    assert.equal(p.f.references.allocationRevision() === p.revision, true)
    p.discard()
    assert.throws(() => p.run(honest), /foreign|expired/)
  } finally {
    p.close()
  }
})

function wholeUniverseObserver(
  mode: 'generic' | 'fallback' | 'native',
  counts: { providers: number; whole: number; preparing: number; prepared: number },
) {
  return <T,>(body: () => T, request?: unknown): T => {
    if (!request) {
      counts.providers++
      return body()
    }
    const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    if (info.kind === 'fixed-universe-read') {
      counts.whole++
      if (info.preparing) counts.preparing++
      else counts.prepared++
      return mode === 'native' ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
    }
    if (info.kind === 'fixed-binding-run' || info.kind === 'fixed-current-binding') return body()
    counts.providers++
    return mode === 'generic' ? body() : api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
  }
}
test('whole Source Universe requests execute in genuine preparation and preserve exact generic and thunk provider counts', async () => {
  const results: {
    mode: string
    counts: { providers: number; whole: number; preparing: number; prepared: number }
    projection: any
  }[] = []
  for (const mode of ['generic', 'fallback', 'native'] as const) {
    const f = await sourceFixture('d'.repeat(32), true),
      registration = f.manager.prepareStagedEntities([]),
      registry = registration.entityRegistry,
      ordinary = <T,>(body: () => T): T => body(),
      universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, ordinary),
      counts = { providers: 0, whole: 0, preparing: 0, prepared: 0 },
      review = wholeUniverseObserver(mode, counts)
    let prepared: any
    try {
      prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
        f.references,
        registry,
        universe,
        registration,
        review,
      )
      const preparingCounts = { ...counts },
        rows = api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, ordinary, () =>
          api.readAuthorityRuntimeReferenceCandidate(prepared.allocations, f.references, f.manager, registry),
        )
      assert.equal(rows.filter((row: any) => row.actor).length, registry.size)
      results.push({ mode, counts: preparingCounts, projection: fixedRunProjection(rows) })
    } finally {
      try {
        prepared?.discard()
        if (!prepared) universe.dispose()
      } finally {
        registration.rollback()
        f.close()
      }
    }
  }
  const [generic, fallback, native] = results
  assert.equal(generic!.counts.whole, 0, 'generic body reviewers never establish the opaque native protocol')
  assert.ok(fallback!.counts.preparing > 0)
  assert.equal(fallback!.counts.prepared, 0)
  assert.ok(native!.counts.preparing > 0)
  assert.equal(native!.counts.prepared, 0)
  assert.equal(
    fallback!.counts.providers,
    generic!.counts.providers,
    'supplied whole-read thunk executes every original inner provider',
  )
  assert.ok(
    native!.counts.providers < generic!.counts.providers,
    'actual known Source rows remove only proved external boundaries',
  )
  assert.deepEqual(fallback!.projection, generic!.projection)
  assert.deepEqual(native!.projection, generic!.projection)
})

function wholeUniverseSourcePathRaw(error: unknown): boolean {
  const pending: unknown[] = [error],
    seen = new Set<unknown>()
  for (let at = 0; at < pending.length && at < 96; at++) {
    const value = pending[at]
    if (seen.has(value)) continue
    seen.add(value)
    if (!value || typeof value !== 'object') continue
    const code = Object.getOwnPropertyDescriptor(value, 'code'),
      message = Object.getOwnPropertyDescriptor(value, 'message')
    if (
      code &&
      Object.hasOwn(code, 'value') &&
      code.value === 'UNSUPPORTED_RAW_PLANNING_DATA' &&
      message &&
      Object.hasOwn(message, 'value') &&
      typeof message.value === 'string' &&
      /sourcePath/.test(message.value)
    )
      return true
    for (const key of ['cause', 'errors']) {
      const d = Object.getOwnPropertyDescriptor(value, key)
      if (!d || !Object.hasOwn(d, 'value')) continue
      if (key === 'cause') pending.push(d.value)
      else if (Array.isArray(d.value))
        for (let index = 0; index < d.value.length && index < 24; index++) {
          const cell = Object.getOwnPropertyDescriptor(d.value, String(index))
          if (cell && Object.hasOwn(cell, 'value')) pending.push(cell.value)
        }
    }
  }
  return false
}
test('whole prepared Source reads retain mixed population and a later excluded Item refusal before honest retry', async () => {
  const p = await currentBindingReferenceFixture(),
    read = () =>
      api.readAuthorityRuntimeReferenceCandidate(p.prepared.allocations, p.f.references, p.f.manager, p.registry),
    generic = { providers: 0, whole: 0, preparing: 0, prepared: 0 },
    fallback = { providers: 0, whole: 0, preparing: 0, prepared: 0 },
    native = { providers: 0, whole: 0, preparing: 0, prepared: 0 }
  try {
    const before = fixedRunProjection(p.run(wholeUniverseObserver('generic', generic), read))
    assert.deepEqual(fixedRunProjection(p.run(wholeUniverseObserver('fallback', fallback), read)), before)
    assert.deepEqual(fixedRunProjection(p.run(wholeUniverseObserver('native', native), read)), before)
    assert.equal(generic.whole, 0)
    assert.ok(fallback.prepared > 0)
    assert.ok(native.prepared > 0)
    assert.equal(native.preparing, 0)
    assert.equal(fallback.providers, generic.providers)
    assert.ok(native.providers < generic.providers)
    const descriptor = Object.getOwnPropertyDescriptor(p.item, 'sourcePath')!,
      canonical = descriptor.value,
      ordinary = <T,>(body: () => T): T => body()
    let getters = 0,
      ordinaryFailed = false,
      nativeFailed = false,
      ordinaryFault: unknown,
      nativeFault: unknown
    assert.equal(descriptor.configurable, true)
    assert.equal(api.getFixedAllocationStructure(p.f.manager, p.item), null)
    try {
      Object.defineProperty(p.item, 'sourcePath', {
        configurable: true,
        enumerable: descriptor.enumerable,
        get() {
          getters++
          return canonical
        },
      })
      try {
        p.run(ordinary, read)
      } catch (error) {
        ordinaryFailed = true
        ordinaryFault = error
      }
      const counts = { providers: 0, whole: 0, preparing: 0, prepared: 0 }
      try {
        p.run(wholeUniverseObserver('native', counts), read)
      } catch (error) {
        nativeFailed = true
        nativeFault = error
      }
      assert.ok(counts.whole > 0, 'real whole request reached before the original excluded allocation review refuses')
    } finally {
      Object.defineProperty(p.item, 'sourcePath', descriptor)
    }
    assert.equal(ordinaryFailed, true)
    assert.equal(nativeFailed, true)
    assert.equal(getters, 0, 'ordinary allocation DATA admission still refuses the accessor before dispatch')
    assert.equal(
      wholeUniverseSourcePathRaw(ordinaryFault),
      true,
      'the actual old allocation reader reaches its SourcePath DATA refusal',
    )
    assert.equal(
      wholeUniverseSourcePathRaw(nativeFault),
      true,
      'the native whole read retains that same actual Raw refusal',
    )
    const retry = { providers: 0, whole: 0, preparing: 0, prepared: 0 }
    assert.deepEqual(fixedRunProjection(p.run(wholeUniverseObserver('native', retry), read)), before)
    assert.ok(retry.whole > 0)
  } finally {
    p.close()
  }
})

test('whole Source preparation latches a swallowed disposed real Universe fallback fault and cleans before genuine retry', async () => {
  const f = await sourceFixture('e'.repeat(32), true),
    before = f.manager.entities,
    revision = f.references.allocationRevision(),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    ordinary = <T,>(body: () => T): T => body(),
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, ordinary)
  let reached = 0,
    failed = false,
    first: unknown,
    caught: unknown,
    escaped: any,
    prepared: any,
    retryUniverse: any
  const observer = <T,>(body: () => T, request?: unknown): T => {
    if (!request) return body()
    const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    if (info.kind !== 'fixed-universe-read')
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    reached++
    escaped = request
    assert.equal(info.preparing, true)
    universe.dispose()
    try {
      body()
    } catch (error) {
      first = error
    }
    return [] as T // The actual failed old reader must win over substitution.
  }
  try {
    try {
      api.prepareAuthorityRuntimeReferenceRegistrationUniverse(f.references, registry, universe, registration, observer)
    } catch (error) {
      failed = true
      caught = error
    }
    assert.equal(failed, true)
    assert.equal(reached, 1)
    assert.ok(first)
    assert.equal(caught === first, true, 'the actual membersBody failure is the exact first fault')
    assert.throws(
      () => api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped),
      /expired|unminted/,
    )
    assert.equal(f.manager.entities === before, true)
    assert.equal(f.references.allocationRevision() === revision, true)
    retryUniverse = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, ordinary)
    const counts = { providers: 0, whole: 0, preparing: 0, prepared: 0 },
      review = wholeUniverseObserver('native', counts)
    prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      f.references,
      registry,
      retryUniverse,
      registration,
      review,
    )
    assert.ok(counts.preparing > 0)
    api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, ordinary, () =>
      prepared.preflightApply(),
    )
  } finally {
    try {
      prepared?.discard()
      if (!prepared) retryUniverse?.dispose()
      universe.dispose()
    } finally {
      registration.rollback()
      f.close()
    }
  }
})

test('whole prepared Source requests revoke duplicate missing and thrown undefined completions before fresh retry', async () => {
  const p = await currentBindingReferenceFixture(),
    read = () =>
      api.readAuthorityRuntimeReferenceCandidate(p.prepared.allocations, p.f.references, p.f.manager, p.registry)
  try {
    for (const mode of ['duplicate', 'missing', 'undefined']) {
      let reached = 0,
        failed = false,
        caught: unknown,
        first: unknown,
        escaped: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-universe-read')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        if (mode === 'missing') return undefined as T
        const result = api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (mode === 'undefined') throw undefined
        try {
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } catch (error) {
          first = error
        }
        return result
      }
      try {
        p.run(observer, read)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true)
      assert.equal(reached, 1)
      if (mode === 'duplicate') assert.equal(caught === first, true)
      if (mode === 'undefined') assert.equal(caught, undefined)
      assert.throws(() => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped), /expired|unminted/)
      const counts = { providers: 0, whole: 0, preparing: 0, prepared: 0 },
        rows = p.run(wholeUniverseObserver('native', counts), read)
      assert.equal(rows.filter((row: any) => row.actor).length, p.registry.size)
      assert.ok(counts.prepared > 0)
    }
  } finally {
    p.close()
  }
})

// Whole current-row requests retain the original pool/handle/projection body.
test('whole current allocation requests preserve original Source rows and pool handle checks with private observer results', async () => {
  const p = await currentBindingReferenceFixture()
  let genericCalls = 0,
    fallbackCalls = 0,
    nativeCalls = 0,
    fallbackKinds = 0,
    nativeKinds = 0
  const generic = <T,>(body: () => T): T => {
      genericCalls++
      return body()
    },
    fallback = <T,>(body: () => T, request?: unknown): T => {
      if (!request) {
        fallbackCalls++
        return body()
      }
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-current-allocation') {
        fallbackKinds++
        fallbackCalls++
        const returned = body()
        assert.equal(returned === undefined, true, 'whole old-body fallback never exposes its private row')
        return { replacement: true } as T
      }
      fallbackCalls++
      return body()
    },
    native = <T,>(body: () => T, request?: unknown): T => {
      if (!request) {
        nativeCalls++
        return body()
      }
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-current-allocation') {
        nativeKinds++
        assert.equal(
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) === undefined,
          true,
          'whole native performer exposes no row',
        )
        return { replacement: true } as T
      }
      nativeCalls++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    }
  try {
    const ordinary = p.run(generic),
      expected = currentBindingProjection(ordinary),
      oldJson = JSON.stringify(ordinary.row)
    assert.deepEqual(currentBindingProjection(p.run(fallback)), expected)
    assert.equal(fallbackKinds, 1)
    assert.equal(fallbackCalls, genericCalls, 'explicit whole fallback preserves every original provider review')
    const first = p.run(native),
      second = p.run(native)
    assert.deepEqual(currentBindingProjection(first), expected)
    assert.equal(first.actor === p.actor, true)
    assert.equal(second === first, true, 'memoized projection identity follows fresh full validation on both calls')
    assert.equal(nativeKinds, 2, 'first current read in each genuine frame needs no prior Map negotiation')
    assert.ok(nativeCalls < genericCalls * 2)
    assert.equal(Object.isFrozen(first) && Object.isFrozen(first.row), true)
    assert.equal(JSON.stringify(first.row), oldJson)
    const before = nativeKinds
    assert.equal(p.run(native, () => p.f.references.allocationRow({ low: 0, high: 0 })) === null, true, 'NULL handle')
    assert.equal(
      p.run(native, () => p.f.references.allocationRow({ low: 0xffffffff, high: 0xffffffff })) === null,
      true,
      'missing handle',
    )
    assert.equal(nativeKinds, before, 'NULL and nonexistent handles keep original early-null behavior')
    const descriptor = Object.getOwnPropertyDescriptor(p.pool, 'isValidHandle')
    let poolCalls = 0
    try {
      Object.defineProperty(p.pool, 'isValidHandle', {
        configurable: true,
        value() {
          poolCalls++
          return false
        },
      })
      assert.equal(p.run(native) === null, true, 'original pool false returns NULL')
      assert.equal(poolCalls, 1, 'unsupported actual pool dispatch is called exactly once by the old path')
      assert.equal(nativeKinds, before)
    } finally {
      restoreCurrentAllocationField(p.pool, 'isValidHandle', descriptor)
    }
    assert.equal(p.run(native).actor === p.actor, true)
    assert.equal(
      p.run(native, p.readItem).actor === p.item,
      true,
      'genuine excluded Item keeps its original checked path',
    )
  } finally {
    p.close()
  }
})
function restoreCurrentAllocationField(value: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(value, key, descriptor)
  else Reflect.deleteProperty(value, key)
}

test('whole current allocation perform freshly refuses changed pool handle and selected Source providers before unknown dispatch then retries', async () => {
  const p = await currentBindingReferenceFixture(),
    nativePool = api.OriginalObjectPool.prototype.isValidHandle,
    nativeGet = Map.prototype.get
  try {
    for (const mode of ['pool-getter', 'pool-custom', 'handle-getter', 'selected-lease-get']) {
      const input = { low: p.handle.low, high: p.handle.high },
        target = mode === 'handle-getter' ? input : mode === 'selected-lease-get' ? p.f.manager.entities : p.pool,
        key = mode === 'handle-getter' ? 'low' : mode === 'selected-lease-get' ? 'get' : 'isValidHandle',
        descriptor = Object.getOwnPropertyDescriptor(target, key)
      let reached = 0,
        unknownCalls = 0,
        attempted = false,
        failed = false,
        caught: unknown,
        escaped: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-current-allocation')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        try {
          if (mode === 'pool-custom')
            Object.defineProperty(target, key, {
              configurable: true,
              value: function (this: unknown, ...args: unknown[]) {
                unknownCalls++
                return Reflect.apply(nativePool, this, args)
              },
            })
          else
            Object.defineProperty(target, key, {
              configurable: true,
              get() {
                unknownCalls++
                return mode === 'handle-getter' ? p.handle.low : mode === 'selected-lease-get' ? nativeGet : nativePool
              },
            })
          attempted = true
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } finally {
          restoreCurrentAllocationField(target, key, descriptor)
        }
      }
      try {
        p.run(observer, () => p.f.references.allocationRow(input))
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true)
      assert.equal(attempted, true)
      assert.equal(reached, 1)
      assert.equal(unknownCalls, 0, 'fresh performer admission refuses before changed inspected providers')
      assert.notEqual(Object.getOwnPropertyDescriptor(Object(caught), 'code')?.value, 'ERR_ASSERTION')
      assert.throws(
        () => api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped),
        /unminted|expired/,
      )
      const honest = <T,>(body: () => T, request?: unknown): T =>
        request ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
      assert.equal(p.run(honest).actor === p.actor, true, 'restored actual metadata is reviewed again in a fresh frame')
    }
  } finally {
    p.close()
  }
})

test('whole current allocation requests retain exact faults actual registration phases and Source refusal without stale projection approval', async () => {
  const p = await currentBindingReferenceFixture(),
    ordinary = <T,>(body: () => T): T => body()
  let honestKinds = 0
  const honest = <T,>(body: () => T, request?: unknown): T => {
    if (!request) return body()
    if (api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-current-allocation')
      honestKinds++
    return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
  }
  try {
    for (const mode of ['duplicate', 'missing', 'undefined', 'promise']) {
      let reached = 0,
        failed = false,
        caught: unknown,
        first: unknown,
        escaped: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-current-allocation')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        if (mode === 'missing') return undefined as T
        const result = api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        assert.equal(result === undefined, true, 'whole performer result is void')
        if (mode === 'undefined') throw undefined
        if (mode === 'promise') return Promise.reject(Error('owned returned whole current allocation Promise')) as T
        try {
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } catch (error) {
          first = error
        }
        return { replacement: true } as T
      }
      try {
        p.run(observer)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true)
      assert.equal(reached, 1)
      if (mode === 'duplicate') assert.equal(caught === first, true, 'swallowed duplicate retains exact first fault')
      if (mode === 'undefined') assert.equal(caught === undefined, true, 'exact thrown undefined')
      assert.throws(() => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped), /unminted|expired/)
      assert.equal(p.run(honest).actor === p.actor, true)
    }
    const map = p.actor.map
    p.actor.map = null
    try {
      assert.throws(() => p.run(honest), /map|allocation|member|metadata|binding|changed|superseded/)
    } finally {
      p.actor.map = map
    }
    assert.equal(p.run(honest).actor === p.actor, true, 'memoized DTO never approves changed Source identity')
    p.run(ordinary, () => p.prepared.preflightApply())
    p.registration.apply()
    p.run(ordinary, () => p.prepared.apply())
    const installed = honestKinds
    assert.equal(p.run(honest).actor === p.actor, true)
    assert.equal(honestKinds, installed + 1)
    p.run(ordinary, () => p.prepared.preflightRollback())
    p.run(ordinary, () => p.prepared.rollback())
    assert.throws(
      () => p.run(honest),
      /registry was superseded/,
      'old Reference State cannot adopt the still-installed Manager candidate',
    )
    p.rewind()
    assert.equal(p.f.manager.entities === p.before, true)
    const rewound = honestKinds
    assert.equal(p.run(honest).actor === p.actor, true)
    assert.equal(honestKinds, rewound + 1)
    assert.equal(p.f.references.allocationRevision() === p.revision, true)
    p.discard()
    assert.throws(() => p.run(honest), /foreign|expired/)
  } finally {
    p.close()
  }
})

function selectedAllocationRead(
  p: any,
  phase: 'before' | 'installed' = 'before',
  actor = p.actor,
  registration = p.registration,
  registry = p.registry,
): any {
  return api.readAuthorityRuntimeReferenceCandidateSelectedMember(
    p.prepared.allocations,
    p.f.references,
    p.f.manager,
    registry,
    actor,
    phase,
    registration,
  )
}
test('fixed selected allocation keeps before current and after candidate roles distinct with private fresh DTO results', async () => {
  const p = await currentBindingReferenceFixture()
  let genericCalls = 0,
    fallbackCalls = 0,
    nativeCalls = 0,
    fallbackKinds = 0,
    nativeKinds = 0
  const generic = <T,>(body: () => T): T => {
      genericCalls++
      return body()
    },
    fallback = <T,>(body: () => T, request?: unknown): T => {
      fallbackCalls++
      if (!request) return body()
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-selected-allocation') {
        fallbackKinds++
        assert.equal(body() === undefined, true, 'selected old-body fallback exposes no DTO')
        return 'ignored selected observer result' as T
      }
      return body()
    },
    native = <T,>(body: () => T, request?: unknown): T => {
      if (!request) {
        nativeCalls++
        return body()
      }
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-selected-allocation') {
        nativeKinds++
        assert.equal(
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) === undefined,
          true,
          'selected performer exposes no DTO',
        )
        return 'ignored selected observer result' as T
      }
      nativeCalls++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    },
    read = () => selectedAllocationRead(p),
    before = captureImageHash(p.f.references.snapshot())
  try {
    assert.equal(
      p.f.manager.entities === p.before && p.registry !== p.before,
      true,
      'genuine prepared registration keeps current before Map distinct from selected candidate Map',
    )
    const ordinary = p.run(generic, read),
      expected = currentBindingProjection(ordinary)
    assert.deepEqual(currentBindingProjection(p.run(fallback, read)), expected)
    assert.equal(fallbackKinds, 1)
    assert.equal(fallbackCalls, genericCalls, 'explicit selected fallback keeps original inner provider boundaries')
    const first = p.run(native, read),
      second = p.run(native, read)
    assert.deepEqual(currentBindingProjection(first), expected)
    assert.equal(first.actor === p.actor, true)
    assert.equal(second.actor === p.actor, true)
    assert.equal(
      first !== second && first.row !== second.row,
      true,
      'original selected lookup still constructs a new immutable DTO on every invocation',
    )
    assert.equal(Object.isFrozen(first) && Object.isFrozen(first.row) && Object.isFrozen(second.row), true)
    assert.equal(
      nativeKinds,
      2,
      'first before read authenticates candidate-after Binding without borrowing the current-before Binding',
    )
    assert.ok(nativeCalls < genericCalls * 2)
    assert.equal(p.f.manager.entities === p.before, true)
    assert.equal(captureImageHash(p.f.references.snapshot()), before)
    const kinds = nativeKinds
    assert.equal(p.run(native, () => selectedAllocationRead(p, 'before', p.item)).actor === p.item, true)
    assert.equal(nativeKinds, kinds, 'excluded actual Item retains its old selected path')
    let traps = 0
    const foreign = new Proxy(
      {},
      {
        get() {
          traps++
          throw Error('unreached selected actor getter')
        },
        getPrototypeOf() {
          traps++
          throw Error('unreached selected actor prototype')
        },
      },
    )
    assert.equal(p.run(native, () => selectedAllocationRead(p, 'before', foreign)) === null, true)
    assert.equal(traps, 0)
    assert.equal(nativeKinds, kinds)
  } finally {
    p.close()
  }
})

test('fixed selected allocation fresh perform refuses candidate Source and inherited optional getters before dispatch then retries', async () => {
  const p = await currentBindingReferenceFixture(),
    nativeGet = Map.prototype.get
  try {
    for (const mode of ['candidate-registry-get', 'current-lease-get', 'source-map', 'inherited-joined-token']) {
      const target =
          mode === 'inherited-joined-token'
            ? Object.prototype
            : mode === 'source-map'
              ? p.actor
              : mode === 'candidate-registry-get'
                ? p.registry
                : p.f.manager.entities,
        key = mode === 'inherited-joined-token' ? 'joinedToken' : mode === 'source-map' ? 'map' : 'get',
        descriptor = Object.getOwnPropertyDescriptor(target, key),
        savedMap = p.actor.map
      let reached = 0,
        calls = 0,
        attempted = false,
        failed = false,
        caught: unknown,
        escaped: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-selected-allocation')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        try {
          // Actual request info was read before this change. There is no World
          // wrapper here, so this isolates the Ref perform's fresh admission.
          if (mode === 'source-map') {
            assert.equal(descriptor?.configurable, false, 'fixed Source map slot is locked DATA')
            assert.equal(descriptor?.writable, true, 'fixed Source map value remains writable')
            p.actor.map = null
          } else
            Object.defineProperty(target, key, {
              configurable: true,
              get() {
                calls++
                return mode === 'inherited-joined-token' ? undefined : nativeGet
              },
            })
          attempted = true
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } finally {
          restoreCurrentAllocationField(target, key, descriptor)
        }
      }
      try {
        p.run(observer, () => selectedAllocationRead(p))
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true, mode)
      assert.equal(attempted, true, mode)
      assert.equal(reached, 1, mode)
      assert.equal(calls, 0, 'fresh ' + mode + ' admission never calls an unknown provider')
      assert.notEqual(Object.getOwnPropertyDescriptor(Object(caught), 'code')?.value, 'ERR_ASSERTION')
      assert.throws(
        () => api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped),
        /unminted|expired/,
      )
      const honest = <T,>(body: () => T, request?: unknown): T =>
        request ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
      assert.equal(p.run(honest, () => selectedAllocationRead(p)).actor === p.actor, true)
    }
  } finally {
    p.close()
  }
})

test('fixed selected allocation preserves exact protocol faults installed role and closed selected registration before honest same-world retry', async () => {
  const p = await currentBindingReferenceFixture(),
    ordinary = <T,>(body: () => T): T => body()
  let kinds = 0
  const honest = <T,>(body: () => T, request?: unknown): T => {
      if (!request) return body()
      if (
        api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-selected-allocation'
      )
        kinds++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    },
    read = () => selectedAllocationRead(p)
  try {
    for (const mode of ['duplicate', 'missing', 'undefined', 'promise']) {
      let reached = 0,
        failed = false,
        caught: unknown,
        first: unknown,
        escaped: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-selected-allocation')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        if (mode === 'missing') return undefined as T
        assert.equal(
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) === undefined,
          true,
          'private selected result remains void',
        )
        if (mode === 'undefined') throw undefined
        if (mode === 'promise') return Promise.reject(Error('owned returned selected allocation Promise')) as T
        try {
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } catch (error) {
          first = error
        }
        return 'ignored duplicate observer result' as T
      }
      try {
        p.run(observer, read)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true)
      assert.equal(reached, 1)
      if (mode === 'duplicate') assert.equal(caught === first, true)
      if (mode === 'undefined') assert.equal(caught === undefined, true)
      assert.throws(() => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped), /unminted|expired/)
      assert.equal(p.run(honest, read).actor === p.actor, true)
    }
    let traps = 0
    const fake = new Proxy(
      {},
      {
        get() {
          traps++
          throw Error('unreached registration getter')
        },
        getPrototypeOf() {
          traps++
          throw Error('unreached registration prototype')
        },
      },
    )
    assert.throws(() => p.run(honest, () => selectedAllocationRead(p, 'before', p.actor, fake)), /registration differs/)
    assert.equal(traps, 0)
    assert.throws(
      () => p.run(honest, () => selectedAllocationRead(p, 'before', p.actor, p.registration, new Map(p.registry))),
      /foreign|unminted/,
    )
    assert.throws(() => p.run(honest, () => selectedAllocationRead(p, 'installed')), /not installed/)
    p.run(ordinary, () => p.prepared.preflightApply())
    p.registration.apply()
    assert.equal(p.f.manager.entities === p.registry, true)
    assert.throws(
      () => p.run(honest, read),
      /superseded|phase differs/,
      'an applied changed Manager Map cannot masquerade as selected before',
    )
    p.run(ordinary, () => p.prepared.apply())
    const installed = kinds
    assert.equal(p.run(honest, () => selectedAllocationRead(p, 'installed')).actor === p.actor, true)
    assert.equal(kinds, installed + 1)
    p.run(ordinary, () => p.prepared.preflightRollback())
    p.run(ordinary, () => p.prepared.rollback())
    p.rewind()
    assert.equal(p.f.manager.entities === p.before, true)
    assert.equal(p.f.references.allocationRevision() === p.revision, true)
    assert.throws(
      () => p.run(honest, read),
      /expired|unminted|phase|closed/,
      'physical rollback does not reopen the old selected registration',
    )
    p.discard()
    // A new real registration and candidate on this SAME Source Manager is the
    // honest retry. It does not retag the retired candidate or adopt a Map.
    const registration = p.f.manager.prepareStagedEntities([]),
      registry = registration.entityRegistry,
      universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: p.f.initial, registration }, ordinary),
      prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
        p.f.references,
        registry,
        universe,
        registration,
        ordinary,
      )
    try {
      const before = kinds,
        row = api.withAuthorityRuntimeReferenceRegistrationUniverse(p.f.references, prepared, honest, () =>
          api.readAuthorityRuntimeReferenceCandidateSelectedMember(
            prepared.allocations,
            p.f.references,
            p.f.manager,
            registry,
            p.actor,
            'before',
            registration,
          ),
        )
      assert.equal(row.actor === p.actor, true)
      assert.equal(kinds, before + 1)
      assert.equal(p.f.manager.entities === p.before, true)
    } finally {
      try {
        prepared.discard()
      } finally {
        registration.rollback()
        universe.dispose()
      }
    }
  } finally {
    p.close()
  }
})

// Revision requests use real Manager registrations and the original private
// token table. The setup observer only delegates original WeakMap calls before
// registration; it never inserts a token or injects a private record.
async function currentRevisionReferenceFixture(origin: 'cold' | 'ordinary' | 'spatial' = 'cold') {
  let observed: any
  const f = await fixture(['Pc', 'Scenery', 'Food'], '9'.repeat(32), true, true, true, [1002], value => {
    observed = value
  })
  f.references.currentNativeMap()
  const scope = observed
  observed = null
  assert.ok(scope)
  let revision: any, tokens: any
  if (origin === 'spatial') {
    const population = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references),
      view = api.captureAuthorityRuntimeReferenceSpatialView(f.references, f.manager, f.maps, population)
    try {
      revision = api.readAuthorityRuntimeReferenceSpatialSnapshot(
        f.references,
        view,
        f.manager,
        f.maps,
      ).allocationRevision
      assert.equal(Object.isFrozen(revision), false, 'genuine spatial snapshot mints an unfrozen opaque revision')
    } finally {
      api.disposeAuthorityRuntimeReferenceSpatialView(f.references, view)
      api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, population)
    }
  }
  if (origin !== 'cold') {
    const getField = Object.getOwnPropertyDescriptor(WeakMap.prototype, 'get')!,
      setField = Object.getOwnPropertyDescriptor(WeakMap.prototype, 'set')!,
      seen: { table: unknown; value: unknown }[] = []
    try {
      Object.defineProperty(WeakMap.prototype, 'get', {
        ...getField,
        value: function (this: unknown, ...args: unknown[]) {
          const value = Reflect.apply(getField.value, this, args)
          if (seen.length < 128) seen.push({ table: this, value })
          return value
        },
      })
      Object.defineProperty(WeakMap.prototype, 'set', {
        ...setField,
        value: function (this: unknown, ...args: unknown[]) {
          const result = Reflect.apply(setField.value, this, args)
          if (seen.length < 128) seen.push({ table: this, value: args[1] })
          return result
        },
      })
      const actual = f.references.allocationRevision()
      if (revision) assert.equal(actual === revision, true)
      else revision = actual
    } finally {
      Object.defineProperty(WeakMap.prototype, 'get', getField)
      Object.defineProperty(WeakMap.prototype, 'set', setField)
    }
    tokens = seen.find(row => row.value === revision)?.table
    seen.length = 0
    assert.ok(tokens, 'observe the actual original revision token table')
  }
  const review = <T,>(body: () => T): T => body(),
    before = f.manager.entities,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review),
    prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      f.references,
      registry,
      universe,
      registration,
      review,
    )
  let discarded = false,
    finished = false
  return {
    f,
    scope,
    before,
    registration,
    registry,
    universe,
    prepared,
    revision,
    tokens,
    run(observer: any, body: () => any = () => f.references.allocationRevision()): any {
      return api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, observer, body)
    },
    discard() {
      prepared.discard()
      discarded = true
    },
    rewind() {
      registration.rollback()
      finished = true
    },
    close() {
      try {
        if (!discarded) prepared.discard()
      } finally {
        try {
          if (!finished) registration.rollback()
        } finally {
          universe.dispose()
          f.close()
        }
      }
    },
  }
}

test('fixed current revision first prepared operation preserves original mint identity fallback counts and private results', async () => {
  const p = await currentRevisionReferenceFixture()
  let genericCalls = 0,
    fallbackCalls = 0,
    fallbackKinds = 0,
    nativeCalls = 0,
    nativeKinds = 0
  const generic = <T,>(body: () => T): T => {
      genericCalls++
      return body()
    },
    fallback = <T,>(body: () => T, request?: unknown): T => {
      fallbackCalls++
      if (!request) return body()
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-current-revision') {
        fallbackKinds++
        assert.equal(body() === undefined, true, 'fallback keeps the actual token private')
        return { replacement: true } as T
      }
      return body()
    },
    native = <T,>(body: () => T, request?: unknown): T => {
      nativeCalls++
      if (!request) return body()
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-current-revision') {
        nativeKinds++
        assert.equal(
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) === undefined,
          true,
          'native performer returns void',
        )
        return { replacement: true } as T
      }
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    }
  try {
    const first = p.run(native)
    assert.equal(typeof first, 'object')
    assert.equal(Object.isFrozen(first), true, 'original allocationRevision mint freezes its new token')
    assert.equal(nativeKinds, 1, 'first operation in a fresh prepared frame requires no Map negotiation')
    assert.equal(p.run(generic) === first, true)
    assert.equal(p.run(fallback) === first, true)
    assert.equal(fallbackKinds, 1)
    assert.equal(fallbackCalls, genericCalls, 'explicit fallback runs every original provider review exactly once')
    assert.equal(p.run(native) === first, true)
    assert.equal(nativeKinds, 2)
    assert.ok(nativeCalls < genericCalls * 2)
    assert.equal(
      p.f.references.allocationRevision() === first,
      true,
      'ordinary lifetime reader returns the same exact original token after native context clears',
    )
  } finally {
    p.close()
  }
  const spatial = await currentRevisionReferenceFixture('spatial')
  let kinds = 0
  try {
    const observer = <T,>(body: () => T, request?: unknown): T => {
      if (!request) return body()
      if (api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-current-revision')
        kinds++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    }
    assert.equal(
      spatial.run(observer) === spatial.revision,
      true,
      'genuine unfrozen spatial-origin token remains the original token',
    )
    assert.equal(kinds, 1)
    assert.equal(Object.isFrozen(spatial.revision), false)
  } finally {
    spatial.close()
  }
})

test('fixed current revision perform freshly refuses changed Scope registry token and freeze paths before unknown dispatch then retries', async () => {
  const p = await currentRevisionReferenceFixture('ordinary'),
    nativeGet = WeakMap.prototype.get,
    nativeSet = WeakMap.prototype.set,
    nativeFreeze = Object.freeze
  try {
    for (const mode of ['scope-manager', 'registry', 'token-get', 'token-set', 'freeze', 'pair-iterator']) {
      const target =
          mode === 'scope-manager'
            ? p.scope
            : mode === 'registry'
              ? p.f.manager
              : mode === 'freeze'
                ? Object
                : mode === 'pair-iterator'
                  ? p.scope.mapRows[0]
                  : p.tokens,
        key =
          mode === 'scope-manager'
            ? 'manager'
            : mode === 'registry'
              ? 'entities'
              : mode === 'token-get'
                ? 'get'
                : mode === 'token-set'
                  ? 'set'
                  : mode === 'freeze'
                    ? 'freeze'
                    : Symbol.iterator,
        field = Object.getOwnPropertyDescriptor(target, key)
      let reached = 0,
        unknownCalls = 0,
        attempted = false,
        failed = false,
        caught: unknown,
        escaped: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-current-revision')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        try {
          Object.defineProperty(target, key, {
            configurable: true,
            get() {
              unknownCalls++
              return mode === 'scope-manager'
                ? p.f.manager
                : mode === 'registry'
                  ? p.before
                  : mode === 'token-get'
                    ? nativeGet
                    : mode === 'token-set'
                      ? nativeSet
                      : mode === 'freeze'
                        ? nativeFreeze
                        : Array.prototype.values
            },
          })
          attempted = true
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } finally {
          restoreCurrentAllocationField(target, key, field)
        }
      }
      try {
        p.run(observer)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true, mode)
      assert.equal(attempted, true, mode)
      assert.equal(reached, 1, mode)
      assert.equal(unknownCalls, 0, 'fresh native admission rejects changed consumed DATA before dispatch')
      assert.notEqual(Object.getOwnPropertyDescriptor(Object(caught), 'code')?.value, 'ERR_ASSERTION')
      assert.throws(
        () => api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped),
        /unminted|expired/,
      )
      const honest = <T,>(body: () => T, request?: unknown): T =>
        request ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
      assert.equal(p.run(honest) === p.revision, true, 'fresh restored frame rechecks original token and current tuple')
    }
    let customCalls = 0
    const field = Object.getOwnPropertyDescriptor(p.tokens, 'get')
    try {
      Object.defineProperty(p.tokens, 'get', {
        configurable: true,
        value: function (this: unknown, ...args: unknown[]) {
          customCalls++
          return Reflect.apply(nativeGet, this, args)
        },
      })
      let revisionKinds = 0
      const generic = <T,>(body: () => T, request?: unknown): T => {
        if (
          request &&
          api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-current-revision'
        )
          revisionKinds++
        return body()
      }
      assert.equal(p.run(generic) === p.revision, true)
      assert.equal(revisionKinds, 0, 'unsupported original token dispatch remains on the full old path')
      assert.equal(customCalls, 1, 'actual original custom get executes once')
    } finally {
      restoreCurrentAllocationField(p.tokens, 'get', field)
    }
  } finally {
    p.close()
  }
})

test('fixed current revision keeps exact faults revoked callbacks and genuine installed rollback token lifetimes', async () => {
  const p = await currentRevisionReferenceFixture('ordinary')
  let honestKinds = 0
  const ordinary = <T,>(body: () => T): T => body(),
    honest = <T,>(body: () => T, request?: unknown): T => {
      if (!request) return body()
      if (api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-current-revision')
        honestKinds++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    }
  try {
    for (const mode of ['duplicate', 'missing', 'undefined', 'promise']) {
      let reached = 0,
        failed = false,
        caught: unknown,
        first: unknown,
        escaped: any,
        escapedBody: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-current-revision')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        escapedBody = body
        if (mode === 'missing') return undefined as T
        assert.equal(api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) === undefined, true)
        if (mode === 'undefined') throw undefined
        if (mode === 'promise') return Promise.reject(Error('owned returned current revision Promise')) as T
        try {
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } catch (error) {
          first = error
        }
        return { replacement: true } as T
      }
      try {
        p.run(observer)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true)
      assert.equal(reached, 1)
      if (mode === 'duplicate') assert.equal(caught === first, true, 'swallowed duplicate retains exact first fault')
      if (mode === 'undefined') assert.equal(caught === undefined, true, 'thrown undefined remains exact')
      assert.throws(() => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped), /unminted|expired/)
      assert.throws(() => escapedBody(), /unminted|expired/)
      assert.equal(p.run(honest) === p.revision, true, 'failed request clears the private result and executing context')
    }
    p.run(ordinary, () => p.prepared.preflightApply())
    p.registration.apply()
    p.run(ordinary, () => p.prepared.apply())
    const before = honestKinds,
      installed = p.run(honest)
    assert.equal(installed === p.revision, false, 'real installed State receives its own original token')
    assert.equal(Object.isFrozen(installed), true)
    assert.equal(honestKinds, before + 1)
    assert.equal(p.run(honest) === installed, true)
    p.run(ordinary, () => p.prepared.preflightRollback())
    p.run(ordinary, () => p.prepared.rollback())
    assert.throws(
      () => p.run(honest),
      /registry was superseded/,
      'before State cannot adopt the still installed Manager candidate',
    )
    p.rewind()
    assert.equal(p.f.manager.entities === p.before, true)
    const rewound = honestKinds
    assert.equal(p.run(honest) === p.revision, true)
    assert.equal(honestKinds, rewound + 1)
    p.discard()
    assert.throws(() => p.run(honest), /foreign|expired/)
  } finally {
    p.close()
  }
})

// The real installed candidate keeps the fixed PC/Scenery rows and the genuine
// excluded Food row. No private Candidate, cursor or registration is minted.
async function rollbackBindingRunReferenceFixture() {
  const p = await fixedRunReferenceFixture(),
    beforeRegistry = p.f.manager.entities,
    beforeImage = captureImageHash(p.f.references.snapshot()),
    ordinary = <T,>(body: () => T): T => body()
  let installed = false
  const honest = <T,>(body: () => T, request?: unknown): T =>
    request ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
  try {
    p.run(ordinary, () => p.prepared.preflightApply())
    p.registration.apply()
    p.run(ordinary, () => p.prepared.apply())
    installed = true
  } catch (error) {
    try {
      p.close()
    } catch {}
    throw error
  }
  const rows = p.run(ordinary, () =>
      api.readAuthorityRuntimeReferenceCandidate(
        p.prepared.allocations,
        p.f.references,
        p.f.manager,
        p.registry,
        'installed',
      ),
    ) as any[],
    fixed = rows.map(value => !!value.actor && !!api.getFixedAllocationStructure(p.f.manager, value.actor)),
    fixedRows = fixed.filter(Boolean).length,
    segments = fixed.reduce(
      (count: number, value: boolean, index: number) => count + (value && !fixed[index - 1] ? 1 : 0),
      0,
    )
  assert.ok(
    fixedRows > 0 && fixedRows < rows.length,
    'actual installed fixture contains both fixed and excluded bindings',
  )
  assert.ok(segments < fixedRows, 'actual fixed rows contain a contiguous segment')
  return {
    ...p,
    beforeRegistry,
    beforeImage,
    fixedRows,
    segments,
    rollback(review: any) {
      p.run(review, () => p.prepared.rollback())
      installed = false
    },
    close() {
      try {
        if (installed) {
          p.run(honest, () => p.prepared.rollback())
          installed = false
        }
      } finally {
        p.close()
      }
    },
  }
}

test('fixed rollback binding runs preserve both installed passes mixed rows exact fallback counts and private continuation', async () => {
  const p = await rollbackBindingRunReferenceFixture()
  let genericCalls = 0,
    genericRuns = 0,
    fallbackCalls = 0,
    fallbackRuns = 0,
    nativeCalls = 0,
    nativeRuns = 0
  const generic = <T,>(body: () => T, request?: unknown): T => {
      genericCalls++
      if (
        request &&
        api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-rollback-binding-run'
      )
        genericRuns++
      return body()
    },
    fallback = <T,>(body: () => T, request?: unknown): T => {
      if (!request) {
        fallbackCalls++
        return body()
      }
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-rollback-binding-run') {
        fallbackRuns++
        assert.equal(body() === undefined, true, 'one-row fallback keeps the continuation private')
        return { entry: null, done: true } as T
      }
      fallbackCalls++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    },
    native = <T,>(body: () => T, request?: unknown): T => {
      if (!request) {
        nativeCalls++
        return body()
      }
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-rollback-binding-run') {
        nativeRuns++
        assert.deepEqual(
          Reflect.ownKeys(info).filter(key => ['entry', 'iterator', 'next', 'candidate', 'done'].includes(String(key))),
          [],
          'request info exposes no private cursor',
        )
        assert.equal(
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) === undefined,
          true,
          'group performer returns void',
        )
        return { entry: null, done: true } as T
      }
      nativeCalls++
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    }
  try {
    const snapshotReview = <T,>(body: () => T): T => body(),
      installedImage = captureImageHash(p.run(snapshotReview, () => p.f.references.snapshot()))
    p.run(generic, () => p.prepared.preflightRollback())
    assert.equal(genericRuns, 0, 'body-only review retains the original whole loop')
    p.run(fallback, () => p.prepared.preflightRollback())
    assert.equal(fallbackRuns, p.fixedRows, 'genuine supplied fallback consumes exactly one fixed row per request')
    assert.equal(fallbackCalls, genericCalls, 'all original provider reviews remain in explicit fallback')
    p.run(native, () => p.prepared.preflightRollback())
    assert.equal(nativeRuns, p.segments, 'first installed pass visits each contiguous fixed segment')
    assert.ok(nativeCalls < genericCalls, 'actual grouping removes repeated fixed-row boundaries')
    assert.equal(
      captureImageHash(p.run(snapshotReview, () => p.f.references.snapshot())),
      installedImage,
      'every preflight leaves the actual installed state unchanged',
    )
    const previousRuns = nativeRuns
    p.rollback(native)
    assert.equal(nativeRuns - previousRuns, p.segments, 'actual rollback performs its own distinct full binding pass')
    p.registration.rollback()
    assert.equal(p.f.manager.entities === p.beforeRegistry, true)
    assert.equal(
      captureImageHash(p.f.references.snapshot()),
      p.beforeImage,
      'physical rewind restores the complete original Reference image',
    )
  } finally {
    p.close()
  }
})

test('fixed rollback binding perform rechecks actual pair iterators after info before unknown dispatch then retries', async () => {
  const p = await rollbackBindingRunReferenceFixture(),
    pair = p.scope.mapRows[0],
    nativeIterator = Array.prototype[Symbol.iterator]
  try {
    for (const mode of ['pair-iterator-getter', 'pair-iterator-custom']) {
      const field = Object.getOwnPropertyDescriptor(pair, Symbol.iterator)
      let reached = 0,
        calls = 0,
        attempted = false,
        failed = false,
        caught: unknown,
        escaped: any,
        escapedBody: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-rollback-binding-run')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        escapedBody = body
        try {
          Object.defineProperty(
            pair,
            Symbol.iterator,
            mode === 'pair-iterator-getter'
              ? {
                  configurable: true,
                  get() {
                    calls++
                    return nativeIterator
                  },
                }
              : {
                  configurable: true,
                  value: function (this: unknown) {
                    calls++
                    return Reflect.apply(nativeIterator, this, [])
                  },
                },
          )
          attempted = true
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } finally {
          restoreCurrentAllocationField(pair, Symbol.iterator, field)
        }
      }
      try {
        p.run(observer, () => p.prepared.preflightRollback())
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true, mode)
      assert.equal(attempted, true, mode + ' attempted real perform after successful installation')
      assert.equal(reached, 1, mode)
      assert.equal(calls, 0, mode + ' never invokes inspected iterator or getter')
      assert.notEqual(Object.getOwnPropertyDescriptor(Object(caught), 'code')?.value, 'ERR_ASSERTION')
      assert.throws(
        () => api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped),
        /unminted|expired/,
      )
      assert.throws(() => escapedBody(), /unminted|expired/)
      let retried = 0
      const honest = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        if (
          api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind ===
          'fixed-rollback-binding-run'
        )
          retried++
        return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      }
      p.run(honest, () => p.prepared.preflightRollback())
      assert.equal(
        retried,
        p.segments,
        'fresh installed scope reacquires the original iterator and visits every fixed segment',
      )
    }
  } finally {
    p.close()
  }
})

test('fixed rollback binding requests preserve exact protocol faults revoke cursors and repeat original installed checks', async () => {
  const p = await rollbackBindingRunReferenceFixture()
  try {
    for (const mode of ['duplicate', 'missing', 'undefined', 'promise']) {
      let reached = 0,
        failed = false,
        caught: unknown,
        first: unknown,
        escaped: any,
        escapedBody: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-rollback-binding-run')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        escapedBody = body
        if (mode === 'missing') return undefined as T
        assert.equal(
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) === undefined,
          true,
          'private native continuation is never an observer value',
        )
        if (mode === 'undefined') throw undefined
        if (mode === 'promise') return Promise.reject(Error('owned rollback run observer Promise')) as T
        try {
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } catch (error) {
          first = error
        }
        return { entry: null, done: true } as T
      }
      try {
        p.run(observer, () => p.prepared.preflightRollback())
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true, mode)
      assert.equal(reached, 1, mode)
      if (mode === 'duplicate')
        assert.equal(caught === first, true, 'swallowed duplicate retains the exact first fault')
      if (mode === 'undefined')
        assert.equal(caught === undefined, true, 'actual thrown undefined remains distinct from success')
      assert.throws(() => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped), /unminted|expired/)
      assert.throws(() => escapedBody(), /unminted|expired/)
      let retried = 0
      const honest = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        if (
          api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind ===
          'fixed-rollback-binding-run'
        )
          retried++
        return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      }
      p.run(honest, () => p.prepared.preflightRollback())
      assert.equal(retried, p.segments, 'fresh request repeats the real installed pass after every failure')
    }
  } finally {
    p.close()
  }
})

// Installed true-row checks use actual native-byte Source membership. The
// modern fixedRun PC/Scenery cannot borrow the initial-source member role.
async function installedBindingRunReferenceFixture() {
  const p = await currentBindingReferenceFixture(),
    ordinary = <T,>(body: () => T): T => body(),
    beforeImage = captureImageHash(p.f.references.snapshot())
  let installed = false
  const honest = <T,>(body: () => T, request?: unknown): T =>
      request ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body(),
    read = (phase: 'before' | 'installed') =>
      api.readAuthorityRuntimeReferenceCandidate(p.prepared.allocations, p.f.references, p.f.manager, p.registry, phase)
  return {
    ...p,
    beforeImage,
    readBefore: () => read('before'),
    readInstalled: () => read('installed'),
    install() {
      assert.equal(installed, false)
      p.run(ordinary, () => p.prepared.preflightApply())
      p.registration.apply()
      p.run(ordinary, () => p.prepared.apply())
      installed = true
    },
    rollback(review: any) {
      p.run(review, () => p.prepared.rollback())
      installed = false
    },
    close() {
      try {
        if (installed) {
          p.run(honest, () => p.prepared.rollback())
          installed = false
        }
      } finally {
        p.close()
      }
    },
  }
}

test('fixed installed binding runs preserve genuine Source rows mixed providers private cursors and fresh materialized DTOs', async () => {
  const p = await installedBindingRunReferenceFixture()
  let genericCalls = 0,
    fallbackCalls = 0,
    nativeCalls = 0,
    genericKinds = 0,
    fallbackKinds = 0,
    nativeKinds = 0
  const generic = <T,>(body: () => T, request?: unknown): T => {
      genericCalls++
      if (
        request &&
        api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-installed-binding-run'
      )
        genericKinds++
      return body()
    },
    fallback = <T,>(body: () => T, request?: unknown): T => {
      fallbackCalls++
      if (!request) return body()
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-installed-binding-run') {
        fallbackKinds++
        assert.equal(body() === undefined, true, 'one original installed row keeps its cursor private')
        return { entry: null, done: true } as T
      }
      if (info.kind === 'fixed-current-binding' || info.kind === 'fixed-universe-read') return body()
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    },
    native = <T,>(body: () => T, request?: unknown): T => {
      nativeCalls++
      if (!request) return body()
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-installed-binding-run') {
        nativeKinds++
        assert.deepEqual(
          Reflect.ownKeys(info).filter(key => ['entry', 'iterator', 'next', 'candidate', 'done'].includes(String(key))),
          [],
        )
        assert.equal(
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) === undefined,
          true,
          'installed group performer returns void',
        )
        return { entry: null, done: true } as T
      }
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    }
  try {
    p.install()
    const baseline = p.run(generic, p.readInstalled) as any[],
      expected = fixedRunProjection(baseline),
      eligible = baseline.map(
        value =>
          !!value.actor &&
          typeof value.row.sourceRowKey === 'string' &&
          !!api.getFixedAllocationStructure(p.f.manager, value.actor),
      ),
      fixedRows = eligible.filter(Boolean).length,
      segments = eligible.reduce(
        (count: number, value: boolean, index: number) => count + (value && !eligible[index - 1] ? 1 : 0),
        0,
      )
    assert.equal(genericKinds, 0, 'body-only reviewer keeps original installed iteration')
    assert.ok(
      fixedRows > 0 && fixedRows < baseline.length,
      'real Source Container and excluded Item retain distinct paths',
    )
    assert.ok(genericCalls > 0, 'generic full boundary path executes')
    assert.ok(
      baseline.some(value => value.actor === p.item),
      'the genuine excluded Item remains in the installed population',
    )
    const fallbackRows = p.run(fallback, p.readInstalled) as any[]
    assert.deepEqual(fixedRunProjection(fallbackRows), expected)
    assert.equal(fallbackKinds, fixedRows, 'supplied fallback consumes one genuine Source fixed row per request')
    assert.ok(fallbackCalls > fallbackKinds, 'supplied fallback retains original nested provider reviews')
    const nativeRows = p.run(native, p.readInstalled) as any[]
    assert.deepEqual(fixedRunProjection(nativeRows), expected)
    assert.equal(nativeKinds, segments, 'actual installed Source segments execute')
    assert.ok(nativeCalls > nativeKinds, 'native groups retain ordinary provider boundaries for mixed rows')
    assert.ok(
      nativeRows.some(value => value.actor === p.item),
      'the excluded Item uses its original checked path',
    )
    assert.equal(
      nativeRows !== baseline && nativeRows[0] !== baseline[0] && nativeRows[0].row !== baseline[0].row,
      true,
      'original materializer returns fresh rows rather than private or memoized cursors',
    )
    assert.equal(
      Object.isFrozen(nativeRows) && nativeRows.every(value => Object.isFrozen(value) && Object.isFrozen(value.row)),
      true,
    )
    const getField = Object.getOwnPropertyDescriptor(p.registry, 'get'),
      get = Map.prototype.get
    let keys: string[] = []
    try {
      Object.defineProperty(p.registry, 'get', {
        configurable: true,
        value: function (this: unknown, key: unknown) {
          keys.push(typeof key === 'string' ? key : '<nonstring>')
          return Reflect.apply(get, this, [key])
        },
      })
      assert.throws(
        () => p.run(generic, p.readInstalled),
        /Native registration Map dispatch changed/,
        'the existing Manager guard already refuses replaced candidate dispatch',
      )
      assert.equal(keys.length, 0, 'ordinary admission refuses before the custom provider executes')
      const beforeKinds = nativeKinds
      assert.throws(() => p.run(native, p.readInstalled), /Native registration Map dispatch changed/)
      assert.equal(nativeKinds, beforeKinds, 'replaced candidate dispatch cannot enter an installed group')
      assert.equal(keys.length, 0, 'native admission also refuses before the custom provider executes')
    } finally {
      restoreCurrentAllocationField(p.registry, 'get', getField)
    }
  } finally {
    p.close()
  }
})

test('fixed installed binding perform freshly refuses changed Source member and iterator dispatch before callbacks then retries', async () => {
  const p = await installedBindingRunReferenceFixture(),
    iteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
    nativeNext = iteratorPrototype.next,
    nativeGet = Map.prototype.get
  try {
    p.install()
    for (const mode of ['source-member-map-getter', 'iterator-next-getter']) {
      const target = mode === 'source-member-map-getter' ? p.f.manager.entities : iteratorPrototype,
        key = mode === 'source-member-map-getter' ? 'get' : 'next',
        field = Object.getOwnPropertyDescriptor(target, key)
      let reached = 0,
        calls = 0,
        attempted = false,
        failed = false,
        caught: unknown,
        escaped: any,
        escapedBody: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-installed-binding-run')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        escapedBody = body
        try {
          Object.defineProperty(target, key, {
            configurable: true,
            get() {
              calls++
              return mode === 'source-member-map-getter' ? nativeGet : nativeNext
            },
          })
          attempted = true
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } finally {
          restoreCurrentAllocationField(target, key, field)
        }
      }
      try {
        p.run(observer, p.readInstalled)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true, mode)
      assert.equal(attempted, true, mode + ' attempted perform after successful definition')
      assert.equal(reached, 1, mode)
      assert.equal(calls, 0, mode + ' never invokes inspected member or iterator dispatch')
      assert.notEqual(Object.getOwnPropertyDescriptor(Object(caught), 'code')?.value, 'ERR_ASSERTION')
      assert.throws(
        () => api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped),
        /unminted|expired/,
      )
      assert.throws(() => escapedBody(), /unminted|expired/)
      let retried = 0
      const honest = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        if (
          api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind ===
          'fixed-installed-binding-run'
        )
          retried++
        return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      }
      const restored = p.run(honest, p.readInstalled) as any[]
      assert.ok(restored.some(value => value.actor === p.actor))
      assert.ok(retried > 0, 'fresh installed frame reruns the genuine Source member check')
    }
  } finally {
    p.close()
  }
})

test('fixed installed binding requests preserve exact faults revoke cursors and reject retired installed roles after real rewind', async () => {
  const p = await installedBindingRunReferenceFixture()
  let honestKinds = 0
  const honest = <T,>(body: () => T, request?: unknown): T => {
    if (!request) return body()
    if (
      api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-installed-binding-run'
    )
      honestKinds++
    return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
  }
  try {
    const beforeRows = p.run(honest, p.readBefore) as any[]
    assert.ok(beforeRows.some(value => value.actor === p.actor))
    assert.equal(honestKinds, 0, 'prepared-before reader cannot acquire the installed role')
    p.install()
    const expected = fixedRunProjection(p.run(honest, p.readInstalled) as any[])
    assert.ok(honestKinds > 0)
    for (const mode of ['duplicate', 'missing', 'undefined', 'promise']) {
      let reached = 0,
        failed = false,
        caught: unknown,
        first: unknown,
        escaped: any,
        escapedBody: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-installed-binding-run')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        escapedBody = body
        if (mode === 'missing') return undefined as T
        assert.equal(
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) === undefined,
          true,
          'actual materialization remains outside the observer',
        )
        if (mode === 'undefined') throw undefined
        if (mode === 'promise') return Promise.reject(Error('owned installed run observer Promise')) as T
        try {
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } catch (error) {
          first = error
        }
        return { entry: null, done: true } as T
      }
      try {
        p.run(observer, p.readInstalled)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true, mode)
      assert.equal(reached, 1, mode)
      if (mode === 'duplicate') assert.equal(caught === first, true)
      if (mode === 'undefined') assert.equal(caught === undefined, true)
      assert.throws(() => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped), /unminted|expired/)
      assert.throws(() => escapedBody(), /unminted|expired/)
      assert.deepEqual(
        fixedRunProjection(p.run(honest, p.readInstalled) as any[]),
        expected,
        'fresh scope repeats original population checks after each failed request',
      )
    }
    p.run(honest, () => p.prepared.preflightRollback())
    p.rollback(honest)
    p.rewind()
    assert.equal(p.f.manager.entities === p.before, true)
    assert.equal(captureImageHash(p.f.references.snapshot()), p.beforeImage)
    assert.throws(
      () => p.run(honest, p.readInstalled),
      /unminted|expired|retired/,
      'completed actual rollback revokes the old installed population role',
    )
  } finally {
    p.close()
  }
})

// This fixture deliberately pauses at the genuine split: Manager owns the
// applied candidate Map while Reference still owns its before State.
async function installBindingsRunReferenceFixture() {
  const p = await currentBindingReferenceFixture(),
    ordinary = <T,>(body: () => T): T => body(),
    beforeImage = captureImageHash(p.f.references.snapshot())
  let armed = false,
    installed = false
  const honest = <T,>(body: () => T, request?: unknown): T =>
    request ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
  return {
    ...p,
    beforeImage,
    ordinary,
    readBefore: () =>
      api.readAuthorityRuntimeReferenceCandidate(
        p.prepared.allocations,
        p.f.references,
        p.f.manager,
        p.registry,
        'before',
      ),
    readInstalled: () =>
      api.readAuthorityRuntimeReferenceCandidate(
        p.prepared.allocations,
        p.f.references,
        p.f.manager,
        p.registry,
        'installed',
      ),
    arm() {
      assert.equal(armed, false)
      p.run(ordinary, () => p.prepared.preflightApply())
      p.registration.apply()
      armed = true
      assert.equal(p.f.manager.entities === p.registry, true)
      assert.throws(
        () => p.run(ordinary, () => p.f.references.allocationRevision()),
        /current registry was superseded/,
        'Reference before State cannot adopt the applied Manager Map',
      )
    },
    apply(review: any) {
      assert.equal(armed, true)
      p.run(review, () => p.prepared.apply())
      installed = true
    },
    rollback(review: any) {
      p.run(review, () => p.prepared.rollback())
      installed = false
    },
    close() {
      try {
        if (installed) {
          p.run(honest, () => p.prepared.rollback())
          installed = false
        }
      } finally {
        p.close()
      }
    },
  }
}
const installBindingsRunProjection = (rows: any[]) =>
  rows.map(value => ({
    key: value.row.key,
    source: value.row.sourceRowKey,
    actor: value.actor?.sourcePath ?? null,
    mapId: value.row.mapId,
    typeId: value.row.typeId,
    prototypeId: value.row.prototypeId,
    active: value.row.active,
    incarnation: value.row.incarnation,
    handle: { low: value.row.handle.low, high: value.row.handle.high },
  }))

test('fixed install binding runs preserve real applied Manager before Reference roles mixed Source rows and private output maps', async () => {
  const results: { mode: string; kinds: number; providers: number; projection: any }[] = []
  for (const mode of ['generic', 'fallback', 'native'] as const) {
    const p = await installBindingsRunReferenceFixture()
    let kinds = 0,
      providers = 0
    const observer = <T,>(body: () => T, request?: unknown): T => {
      if (!request) {
        providers++
        return body()
      }
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind === 'fixed-install-bindings-run') {
        kinds++
        assert.equal(info.preparing, false)
        assert.equal(
          info.prepared === p.prepared && info.registry === p.registry,
          true,
          'request is bound to the actual prepared receipt and candidate Map',
        )
        assert.deepEqual(
          Reflect.ownKeys(info).filter(key =>
            ['entries', 'pair', 'iterator', 'entry', 'binding', 'after', 'state'].includes(String(key)),
          ),
          [],
          'output Map and cursor remain private',
        )
        const returned =
          mode === 'native' ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
        assert.equal(returned === undefined, true, 'whole original row returns void to its reviewer')
        return { pair: null, done: true, entries: [] } as T
      }
      providers++
      if (
        mode === 'generic' ||
        info.kind === 'fixed-universe-read' ||
        info.kind === 'fixed-current-binding' ||
        info.kind === 'fixed-binding-run'
      )
        return body()
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    }
    try {
      const beforeRows = p.run(p.ordinary, p.readBefore) as any[],
        eligible = beforeRows.map(
          value =>
            !!value.actor &&
            typeof value.row.sourceRowKey === 'string' &&
            !!api.getFixedAllocationStructure(p.f.manager, value.actor),
        ),
        fixedRows = eligible.filter(Boolean).length,
        segments = eligible.reduce(
          (count: number, value: boolean, index: number) => count + (value && !eligible[index - 1] ? 1 : 0),
          0,
        )
      assert.ok(fixedRows > 0 && fixedRows < beforeRows.length)
      assert.ok(
        beforeRows.some(value => value.actor === p.item),
        'genuine excluded Item stays in the candidate',
      )
      p.arm()
      assert.equal(kinds, 0)
      assert.equal(providers, 0, 'setup uses a separate ordinary reviewer')
      p.apply(observer)
      assert.equal(kinds, mode === 'generic' ? 0 : mode === 'fallback' ? fixedRows : segments)
      assert.ok(providers > 0, 'original unproved row providers still execute')
      const rows = p.run(p.ordinary, p.readInstalled) as any[]
      assert.deepEqual(installBindingsRunProjection(rows), installBindingsRunProjection(beforeRows))
      assert.ok(rows.some(value => value.actor === p.actor) && rows.some(value => value.actor === p.item))
      assert.equal(
        rows !== beforeRows &&
          rows[0] !== beforeRows[0] &&
          Object.isFrozen(rows) &&
          rows.every(value => Object.isFrozen(value) && Object.isFrozen(value.row)),
        true,
      )
      assert.equal(
        p.run(p.ordinary, () => p.f.references.resolve(p.itemHandle)).entity === p.item,
        true,
        'actual excluded Item has its original current handle after installation',
      )
      results.push({ mode, kinds, providers, projection: installBindingsRunProjection(rows) })
      p.run(p.ordinary, () => p.prepared.preflightRollback())
      p.rollback(p.ordinary)
      p.rewind()
      assert.equal(p.f.manager.entities === p.before, true)
      assert.equal(captureImageHash(p.f.references.snapshot()), p.beforeImage)
    } finally {
      p.close()
    }
  }
  assert.deepEqual(results[1]!.projection, results[0]!.projection)
  assert.deepEqual(results[2]!.projection, results[0]!.projection)
  assert.ok(results[1]!.kinds > 0 && results[2]!.kinds > 0)
})

test('fixed install binding perform freshly refuses changed output and map dispatch before callbacks then retries actual apply', async () => {
  for (const mode of ['output-map-set', 'row-freeze', 'source-map-id']) {
    const p = await installBindingsRunReferenceFixture(),
      target = mode === 'output-map-set' ? Map.prototype : mode === 'row-freeze' ? Object : p.f.map,
      key = mode === 'output-map-set' ? 'set' : mode === 'row-freeze' ? 'freeze' : 'id',
      field = Object.getOwnPropertyDescriptor(target, key)!,
      value = field.value
    let reached = 0,
      calls = 0,
      attempted = false,
      failed = false,
      caught: unknown,
      escaped: any,
      escapedBody: any
    const observer = <T,>(body: () => T, request?: unknown): T => {
      if (!request) return body()
      const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      if (info.kind !== 'fixed-install-bindings-run')
        return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      reached++
      escaped = request
      escapedBody = body
      try {
        Object.defineProperty(target, key, {
          configurable: true,
          get() {
            calls++
            return value
          },
        })
        attempted = true
        return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      } finally {
        restoreCurrentAllocationField(target, key, field)
      }
    }
    try {
      p.arm()
      try {
        p.apply(observer)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true, mode)
      assert.equal(attempted, true, mode + ' attempted actual perform after successful definition')
      assert.equal(reached, 1, mode)
      assert.equal(calls, 0, mode + ' never invokes the changed consumed provider')
      assert.notEqual(Object.getOwnPropertyDescriptor(Object(caught), 'code')?.value, 'ERR_ASSERTION')
      assert.throws(() => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped), /unminted|expired/)
      assert.throws(() => escapedBody(), /unminted|expired/)
      assert.throws(
        () => p.run(p.ordinary, () => p.f.references.allocationRevision()),
        /current registry was superseded/,
        'failed native row does not install Reference State',
      )
      let retried = 0
      const honest = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        if (
          api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind ===
          'fixed-install-bindings-run'
        )
          retried++
        return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      }
      p.apply(honest)
      assert.ok(retried > 0, 'fresh same-candidate operation re-admits every native row after restore')
      assert.equal(p.run(p.ordinary, () => p.f.references.allocationRow(p.handle)).actor === p.actor, true)
    } finally {
      restoreCurrentAllocationField(target, key, field)
      p.close()
    }
  }
})

test('fixed install binding requests keep exact faults revoke private outputs and retry before real installed undo', async () => {
  const p = await installBindingsRunReferenceFixture()
  let honestKinds = 0
  const honest = <T,>(body: () => T, request?: unknown): T => {
    if (!request) return body()
    if (api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request).kind === 'fixed-install-bindings-run')
      honestKinds++
    return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
  }
  try {
    p.arm()
    for (const mode of ['duplicate', 'missing', 'undefined', 'promise']) {
      let reached = 0,
        failed = false,
        caught: unknown,
        first: unknown,
        escaped: any,
        escapedBody: any
      const observer = <T,>(body: () => T, request?: unknown): T => {
        if (!request) return body()
        const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        if (info.kind !== 'fixed-install-bindings-run')
          return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        reached++
        escaped = request
        escapedBody = body
        if (mode === 'missing') return undefined as T
        assert.equal(
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) === undefined,
          true,
          'actual fresh output Map never escapes',
        )
        if (mode === 'undefined') throw undefined
        if (mode === 'promise') return Promise.reject(Error('owned install bindings observer Promise')) as T
        try {
          api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
        } catch (error) {
          first = error
        }
        return { pair: null, entries: [], done: true } as T
      }
      try {
        p.apply(observer)
      } catch (error) {
        failed = true
        caught = error
      }
      assert.equal(failed, true, mode)
      assert.equal(reached, 1, mode)
      if (mode === 'duplicate') assert.equal(caught === first, true, 'swallowed duplicate retains first fault')
      if (mode === 'undefined') assert.equal(caught === undefined, true, 'thrown undefined remains exact')
      assert.throws(
        () => api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped),
        /unminted|expired/,
      )
      assert.throws(() => escapedBody(), /unminted|expired/)
      assert.equal(p.f.manager.entities === p.registry, true)
      assert.throws(
        () => p.run(p.ordinary, () => p.f.references.allocationRevision()),
        /current registry was superseded/,
        'failed request preserves genuine Manager-applied and Reference-before roles',
      )
    }
    p.apply(honest)
    assert.ok(honestKinds > 0)
    assert.equal(p.run(p.ordinary, () => p.f.references.resolve(p.handle)).entity === p.actor, true)
    assert.equal(p.run(p.ordinary, () => p.f.references.allocationRevision()) === p.revision, false)
    p.run(p.ordinary, () => p.prepared.preflightRollback())
    p.rollback(p.ordinary)
    p.rewind()
    assert.equal(p.f.manager.entities === p.before, true)
    assert.equal(captureImageHash(p.f.references.snapshot()), p.beforeImage)
    assert.equal(p.f.references.allocationRevision() === p.revision, true)
    assert.throws(
      () => p.run(honest, () => p.prepared.apply()),
      /expired|retired|prepared|phase/,
      'retired actual candidate cannot reopen installation',
    )
  } finally {
    p.close()
  }
})

// These observers use genuine prepared registration requests. The callback
// contract supplies only body/request; private Context and Work are not receivers.
test('registration reviewers keep private Context out of strict native fallback and ordinary callback receivers', async () => {
  const p = await currentRevisionReferenceFixture('ordinary')
  let mode: 'native' | 'fallback' | 'generic' = 'native',
    requests = 0,
    revisions = 0,
    ordinary = 0,
    escaped: unknown
  const reviewer = function <T>(this: unknown, body: () => T, request?: unknown): T {
    'use strict'
    assert.equal(this === undefined, true, 'strict review receives no private Context or Work')
    if (!request) {
      ordinary++
      return body()
    }
    requests++
    assert.equal(Reflect.ownKeys(request as object).length, 0, 'actual request is opaque')
    if (mode === 'generic') return body()
    const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    assert.equal(info.review === reviewer, true, 'isolation preserves the exact original reviewer identity')
    assert.equal(Object.hasOwn(info, 'context'), false)
    assert.equal(Object.hasOwn(info, 'work'), false)
    if (info.kind === 'fixed-current-revision') {
      revisions++
      escaped = request
      assert.equal(
        (mode === 'native' ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()) ===
          undefined,
        true,
        'revision result remains private',
      )
      return { replacement: true } as T
    }
    return mode === 'native' ? api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : body()
  }
  try {
    assert.equal(p.run(reviewer) === p.revision, true)
    assert.equal(requests, 1)
    assert.equal(revisions, 1)
    assert.throws(() => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped), /unminted|expired/)
    mode = 'fallback'
    requests = 0
    revisions = 0
    ordinary = 0
    assert.equal(p.run(reviewer) === p.revision, true)
    assert.ok(requests > 0)
    assert.equal(revisions, 1)
    mode = 'generic'
    requests = 0
    revisions = 0
    ordinary = 0
    assert.equal(p.run(reviewer) === p.revision, true)
    assert.ok(requests > 0)
    assert.equal(revisions, 0)
    const food = p.f.byType('Food'),
      handle = p.f.references.handleFor(food)
    ordinary = 0
    const row = p.run(reviewer, () => p.f.references.allocationRow(handle))
    assert.equal(row.actor === food, true)
    assert.ok(ordinary > 0, 'excluded Food uses the actual ordinary provider review')
    assert.equal(
      p.f.references.allocationRevision() === p.revision,
      true,
      'scope closes without changing the genuine token',
    )
  } finally {
    p.close()
  }
})

test('registration reviewer isolation preserves an explicitly bound receiver through native and fallback providers', async () => {
  const p = await currentRevisionReferenceFixture('ordinary'),
    receiver = { calls: 0 }
  let fallback = false,
    requests = 0,
    revisions = 0,
    ordinary = 0
  const bound = function <T>(this: typeof receiver, body: () => T, request?: unknown): T {
    'use strict'
    assert.equal(this === receiver, true, 'bound callback retains its chosen receiver')
    this.calls++
    if (!request) {
      ordinary++
      return body()
    }
    requests++
    const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    assert.equal(info.review === bound, true, 'the bound function is not replaced by a wrapper')
    assert.equal(Object.hasOwn(info, 'context'), false)
    assert.equal(Object.hasOwn(info, 'work'), false)
    if (info.kind === 'fixed-current-revision') {
      revisions++
      assert.equal(
        (fallback ? body() : api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)) ===
          undefined,
        true,
      )
      return { replacement: true } as T
    }
    return fallback ? body() : api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
  }.bind(receiver)
  try {
    assert.equal(p.run(bound) === p.revision, true)
    assert.equal(requests, 1)
    assert.equal(revisions, 1)
    assert.ok(receiver.calls > 0)
    fallback = true
    requests = 0
    revisions = 0
    ordinary = 0
    const before = receiver.calls
    assert.equal(p.run(bound) === p.revision, true)
    assert.ok(requests > 0)
    assert.equal(revisions, 1)
    assert.ok(receiver.calls > before)
    const food = p.f.byType('Food'),
      handle = p.f.references.handleFor(food)
    ordinary = 0
    const row = p.run(bound, () => p.f.references.allocationRow(handle))
    assert.equal(row.actor === food, true)
    assert.ok(ordinary > 0, 'bound excluded Food uses the actual ordinary provider review')
    assert.equal(p.f.references.allocationRevision() === p.revision, true)
  } finally {
    p.close()
  }
})

test('passive allocation-table metadata never replaces genuine Source History or external-provider validation', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const current = api.isAuthorityRuntimeReferenceAllocationTableMetadataCurrent,
    token = f.references.allocationRevision(),
    before = captureImageHash(f.references.snapshot())
  assert.equal(
    api.canShareAuthorityRuntimeReferenceAllocationRevisionClose(f.references),
    false,
    'ordinary callback-free classifier still refuses actual Source History',
  )
  assert.equal(current(f.references, token), true)
  const options = f.manager.gameEngine.options,
    descriptor = Object.getOwnPropertyDescriptor(options, 'headless')!
  let calls = 0
  // Use an actual provider only for the full validation control. Passive
  // metadata must neither dispatch it nor claim its semantic validity.
  Object.defineProperty(options, 'headless', {
    configurable: true,
    enumerable: true,
    get() {
      calls++
      throw undefined
    },
  })
  try {
    assert.equal(current(f.references, token), true)
    assert.equal(calls, 0)
    let failed = false,
      fault: unknown
    try {
      f.references.allocationRevision()
    } catch (error) {
      failed = true
      fault = error
    }
    assert.equal(failed, true)
    assert.equal(fault, undefined)
    assert.equal(calls, 1, 'full provider validation remains required after a provider boundary')
  } finally {
    Object.defineProperty(options, 'headless', descriptor)
  }
  assert.equal(f.references.allocationRevision() === token, true)
  assert.equal(captureImageHash(f.references.snapshot()), before)
  f.history.dispose()
  assert.equal(
    current(f.references, token),
    true,
    'table identity deliberately grants no Source History lifetime verdict',
  )
  assert.throws(() => f.references.allocationRevision(), /history|History|disposed|uncaptured|foreign|expired/)
  f.references.dispose()
  assert.equal(current(f.references, token), false, 'actual Reference owner retirement revokes metadata')
})

test('passive allocation-table metadata rejects foreign copied Proxy retired and superseded tables without dispatch', async t => {
  const f = await fixture(['Pc']),
    other = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => other.close())
  const current = api.isAuthorityRuntimeReferenceAllocationTableMetadataCurrent
  assert.equal(current(f.references, {}), false, 'metadata does not mint a missing token')
  const before = f.references.allocationRevision(),
    snapshot = captureImageHash(f.references.snapshot())
  assert.equal(current(f.references, before), true)
  assert.equal(current(other.references, before), false)
  assert.equal(current({ ...f.references }, before), false)
  let traps = 0
  const proxy = new Proxy(f.references, {
    get() {
      traps++
      throw Error('unexpected metadata get')
    },
    getPrototypeOf() {
      traps++
      throw Error('unexpected metadata prototype')
    },
  })
  const tokenProxy = new Proxy(before, {
    get() {
      traps++
      throw Error('unexpected token get')
    },
  })
  assert.equal(current(proxy, before), false)
  assert.equal(current(f.references, tokenProxy), false)
  assert.equal(traps, 0)
  const descriptor = Object.getOwnPropertyDescriptor(f.manager, 'entities')!,
    registry = f.manager.entities
  Object.defineProperty(f.manager, 'entities', { ...descriptor, value: new Map(registry) })
  try {
    assert.equal(current(f.references, before), false, 'physical registry replacement never inherits the old table')
  } finally {
    Object.defineProperty(f.manager, 'entities', descriptor)
  }
  assert.equal(current(f.references, before), true)
  assert.equal(captureImageHash(f.references.snapshot()), snapshot)
  const pending = f.references.prepareUniverse(registry, f.mint())
  pending.preflightApply()
  assert.equal(current(f.references, before), true, 'a prepared table is not installed')
  pending.apply()
  assert.equal(current(f.references, before), false)
  const after = f.references.allocationRevision()
  assert.equal(current(f.references, after), true)
  assert.equal(after === before, false)
  pending.preflightRollback()
  pending.rollback()
  pending.discard()
  assert.equal(current(f.references, before), true, 'actual owner undo restores the original table-token semantics')
  assert.equal(current(f.references, after), false)
  assert.equal(captureImageHash(f.references.snapshot()), snapshot)
  f.references.dispose()
  assert.equal(current(f.references, before), false)
})
