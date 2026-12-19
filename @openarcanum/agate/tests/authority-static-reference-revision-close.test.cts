// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Source admission/Manager/Ground/References; no synthetic revision owner.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const sourceFixture =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `
 export {default as Queries} from './server/authority/AuthorityStaticReferenceQueries';
 export * from './server/authority/AuthorityStaticReferenceQueries';
 export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
 export {default as References,canShareAuthorityRuntimeReferenceAllocationRevisionClose as canShare} from './server/authority/AuthorityRuntimeReferences';
 export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
 export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
 export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
 export {default as Manager} from './shared/entity/Manager';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-route-revision-close.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const at = Object.freeze({ low: 258, high: 131 })
async function fixture(t: import('node:test').TestContext) {
  const f = await sourceFixture.createAuthoritySourceGroundWorld(api, { ownedRegistry: true }, ['Scenery'])
  let escaped: any = null
  // Same genuine Source rows and world. Native history readers are deliberately
  // outside the shared topology; the default fixture's history owner stays live.
  const references = new api.References({
      manager: f.manager,
      maps: f.maps,
      universe: f.universe(),
      initialRows: f.initialRows,
      contentIdentity: 'a'.repeat(64),
      namespace: '4'.repeat(32),
      currentMap: function (this: any) {
        escaped = this
        return { mapId: f.map.id, nativeMapId: 1 }
      },
    }),
    order = f.boot({ references }),
    queries = new api.Queries({ references, order, currentMap: () => f.map.id })
  t.after(() => {
    queries.dispose()
    references.dispose()
    f.close()
  })
  references.currentNativeMap()
  assert.equal(escaped !== null, true)
  return { f, references, order, queries, scope: escaped }
}

test('ordinary exact Source revision shares only adjacent validation and reads current row flags', async t => {
  const { f, references, queries } = await fixture(t),
    scope = queries.captureRouteScope(),
    before = JSON.stringify(references.snapshot())
  assert.equal(api.canShare(references), true)
  queries.assertRouteScope(scope)
  assert.equal(queries.routeRevisionDiagnostics().shared, 1)
  assert.equal(queries.routeRevisionDiagnostics().fallback, 0)
  const pc = references.handleFor(f.player),
    same = (row: any) => row.handle.low === pc.low && row.handle.high === pc.high
  assert.equal(queries.routeScopeRows(scope, at, 0x18000).some(same), true)
  const prior = Object.getOwnPropertyDescriptor(f.player, 'scriptOff')
  try {
    f.player.scriptOff = true
    assert.equal(queries.routeScopeRows(scope, at, 0x18000).some(same), false)
  } finally {
    if (prior) Object.defineProperty(f.player, 'scriptOff', prior)
    else Reflect.deleteProperty(f.player, 'scriptOff')
  }
  assert.equal(queries.routeScopeRows(scope, at, 0x18000).some(same), true)
  assert.equal(JSON.stringify(references.snapshot()), before)
  queries.disposeRouteScope(scope)
})

test('shadowed revision methods and getters retain the original fresh provider close', async t => {
  const { f, references, queries } = await fixture(t),
    scope = queries.captureRouteScope(),
    actor = f.modern.find((row: any) => row.base.type === 'Scenery'),
    x = actor.base.location.x,
    method = references.allocationRevision
  let calls = 0,
    getters = 0
  try {
    references.allocationRevision = function () {
      calls++
      actor.base.location.x = x + 1
      return Reflect.apply(method, this, [])
    }
    assert.equal(api.canShare(references), false)
    assert.throws(() => queries.assertRouteScope(scope), /raw DATA edge changed/)
    assert.equal(calls, 1)
    actor.base.location.x = x
    Reflect.deleteProperty(references, 'allocationRevision')
    queries.assertRouteScope(scope)
    Object.defineProperty(references, 'allocationRevision', {
      configurable: true,
      get() {
        getters++
        return function (this: any) {
          calls++
          actor.base.location.x = x + 1
          return Reflect.apply(method, this, [])
        }
      },
    })
    assert.equal(api.canShare(references), false)
    assert.equal(getters, 0)
    assert.throws(() => queries.assertRouteScope(scope), /raw DATA edge changed/)
    assert.equal(getters, 1)
    assert.equal(calls, 2)
  } finally {
    actor.base.location.x = x
    Reflect.deleteProperty(references, 'allocationRevision')
  }
  queries.assertRouteScope(scope)
  assert.equal(queries.routeRevisionDiagnostics().fallback, 2)
  queries.disposeRouteScope(scope)
})

test('transitive Reference tuple iterators retain fresh physical fences', async t => {
  const { f, references, queries, scope: source } = await fixture(t),
    scope = queries.captureRouteScope(),
    actor = f.modern.find((row: any) => row.base.type === 'Scenery'),
    x = actor.base.location.x,
    pair = source.mapRows[0],
    original = Object.getOwnPropertyDescriptor(pair, Symbol.iterator)
  let iterations = 0
  try {
    Object.defineProperty(pair, Symbol.iterator, {
      configurable: true,
      value: function* () {
        iterations++
        actor.base.location.x = x + 1
        yield pair[0]
        yield pair[1]
      },
    })
    assert.equal(api.canShare(references), false)
    assert.equal(iterations, 0)
    assert.throws(() => queries.assertRouteScope(scope), /raw DATA edge changed/)
    assert.equal(iterations, 1)
  } finally {
    actor.base.location.x = x
    if (original) Object.defineProperty(pair, Symbol.iterator, original)
    else Reflect.deleteProperty(pair, Symbol.iterator)
  }
  assert.equal(api.canShare(references), true)
  queries.assertRouteScope(scope)
  queries.disposeRouteScope(scope)
  let traps = 0
  const foreign = new Proxy(references, {
    get() {
      traps++
      throw Error('unknown owner getter')
    },
  })
  assert.equal(api.canShare(foreign), false)
  assert.equal(
    api.canShare(
      Object.assign(Object.create(api.References.prototype), { allocationRevision: references.allocationRevision }),
    ),
    false,
  )
  assert.equal(traps, 0)
  references.dispose()
  assert.equal(api.canShare(references), false)
})

test('genuine native-history References keep the complete ordinary provider boundary', async t => {
  const { f } = await fixture(t),
    references = f.references,
    order = f.boot(),
    queries = new api.Queries({ references, order, currentMap: () => f.map.id })
  t.after(() => queries.dispose())
  const scope = queries.captureRouteScope(),
    before = JSON.stringify(references.snapshot())
  assert.equal(api.canShare(references), false)
  queries.assertRouteScope(scope)
  assert.deepEqual(queries.routeRevisionDiagnostics(), { shared: 0, fallback: 1, faults: 0 })
  assert.equal(JSON.stringify(references.snapshot()), before)
  queries.disposeRouteScope(scope)
})

test('unknown revision dispatch preserves undefined faults and both independent disposal closes', async t => {
  const { references, queries, scope: source } = await fixture(t),
    scope = queries.captureRouteScope(),
    pair = source.mapRows[0],
    original = Object.getOwnPropertyDescriptor(pair, Symbol.iterator)
  try {
    Object.defineProperty(pair, Symbol.iterator, {
      configurable: true,
      value() {
        queries.dispose()
        throw undefined
      },
    })
    assert.equal(api.canShare(references), false)
    assert.throws(
      () => queries.assertRouteScope(scope),
      (fault: unknown) =>
        fault instanceof AggregateError &&
        fault.errors.length === 3 &&
        fault.errors[0] === undefined &&
        /foreign|expired|superseded/.test(String(fault.errors[1])) &&
        /scope ended/.test(String(fault.errors[2])),
    )
    assert.equal(queries.diagnostics().disposed, true)
  } finally {
    if (original) Object.defineProperty(pair, Symbol.iterator, original)
    else Reflect.deleteProperty(pair, Symbol.iterator)
  }
})

test('shared revision still executes world checks and keeps both closes on constructor disposal', async t => {
  const { references, queries, scope: source } = await fixture(t),
    scope = queries.captureRouteScope(),
    pair = source.mapRows[0],
    id = pair[0]
  try {
    pair[0] = 'not-the-canonical-map'
    assert.equal(api.canShare(references), true)
    assert.throws(() => queries.assertRouteScope(scope), /world map registry was superseded/)
  } finally {
    pair[0] = id
  }
  assert.equal(queries.routeRevisionDiagnostics().faults, 1)
  queries.assertRouteScope(scope)
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'Error')!,
    OriginalError = Error
  let fault: unknown,
    threw = false
  class DisposingError extends OriginalError {
    constructor(message?: string) {
      super(message)
      if (message?.startsWith('Authority runtime references: world map registry was superseded')) queries.dispose()
    }
  }
  try {
    pair[0] = 'not-the-canonical-map'
    Object.defineProperty(globalThis, 'Error', { ...descriptor, value: DisposingError })
    assert.equal(api.canShare(references), true)
    try {
      queries.assertRouteScope(scope)
    } catch (error) {
      threw = true
      fault = error
    }
  } finally {
    Object.defineProperty(globalThis, 'Error', descriptor)
    pair[0] = id
  }
  assert.equal(threw, true)
  assert.equal(fault instanceof AggregateError, true)
  const errors = (fault as AggregateError).errors
  assert.equal(errors.length, 3)
  assert.equal(errors[0].code, 'UNSUPPORTED_RUNTIME_REFERENCE')
  assert.equal(errors[1].code, 'UNSUPPORTED_SOURCE_GROUND_ORDER')
  assert.equal(errors[2].code, 'UNSUPPORTED_AUTHORITY_STATIC_REFERENCE_QUERY')
  assert.equal(queries.routeRevisionDiagnostics().faults, 2)
  assert.equal(queries.diagnostics().disposed, true)
})

test('actual acquired Source Route scope borrows identities while all provider pose and lifetime fences remain fresh', async t => {
  const { f, references, queries } = await fixture(t),
    scope = queries.captureRouteScope(),
    actor = f.modern.find((row: any) => row.base.type === 'Scenery'),
    x = actor.base.location.x,
    before = JSON.stringify(references.snapshot()),
    prior = queries.routeRevisionDiagnostics().shared
  let copiedCalls = 0,
    caught = false,
    fault: unknown = 7
  try {
    assert.throws(
      () =>
        api.withAuthorityStaticReferenceRouteIdentityBorrow(queries, { ...scope }, () => {
          copiedCalls++
        }),
      /foreign|disposed|forged/,
    )
    api.withAuthorityStaticReferenceRouteIdentityBorrow(queries, scope, () => {
      queries.assertRouteScope(scope)
      assert.equal(queries.routeScopeRows(scope, at, 0x18000).length > 0, true)
      api.withAuthorityStaticReferenceRouteIdentityBorrow(queries, scope, () => queries.assertRouteScope(scope))
      const method = references.allocationRevision
      try {
        references.allocationRevision = function () {
          actor.base.location.x = x + 1
          return Reflect.apply(method, this, [])
        }
        assert.throws(
          () => queries.assertRouteScope(scope),
          /raw DATA edge changed/,
          'cached identity cannot hide an unrelated actual provider pose write',
        )
      } finally {
        actor.base.location.x = x
        Reflect.deleteProperty(references, 'allocationRevision')
      }
      queries.assertRouteScope(scope)
      const off = Object.getOwnPropertyDescriptor(f.player, 'scriptOff')
      try {
        f.player.scriptOff = true
        const pc = references.handleFor(f.player)
        assert.equal(
          queries
            .routeScopeRows(scope, at, 0x18000)
            .some((row: any) => row.handle.low === pc.low && row.handle.high === pc.high),
          false,
          'current flag filtering stays fresh inside the identity borrow',
        )
      } finally {
        if (off) Object.defineProperty(f.player, 'scriptOff', off)
        else Reflect.deleteProperty(f.player, 'scriptOff')
      }
      const first = { low: at.low - 1, high: at.high - 1 },
        last = { low: at.low + 1, high: at.high + 1 }
      assert.equal(queries.routeScopeRectangleRows(scope, first, last, 0x18000).length > 0, true)
    })
    try {
      api.withAuthorityStaticReferenceRouteIdentityBorrow(queries, scope, () => {
        queries.assertRouteScope(scope)
        throw undefined
      })
    } catch (error) {
      caught = true
      fault = error
    }
    assert.equal(caught, true)
    assert.equal(fault, undefined)
    assert.equal(copiedCalls, 0)
    queries.assertRouteScope(scope)
    assert.equal(queries.routeRevisionDiagnostics().shared > prior, true)
    assert.equal(JSON.stringify(references.snapshot()), before, 'real Reference/Source state is unchanged')
    assert.equal(
      api.withAuthorityStaticReferenceRouteIdentityBorrow(queries, scope, () => {
        queries.assertRouteScope(scope)
        queries.dispose()
        return 31
      }),
      31,
      'metadata wrapper adds no return fault after genuine owner disposal',
    )
  } finally {
    actor.base.location.x = x
    queries.disposeRouteScope(scope)
  }
  assert.equal(queries.diagnostics().disposed, true)
  assert.throws(
    () =>
      api.withAuthorityStaticReferenceRouteIdentityBorrow(queries, scope, () => {
        copiedCalls++
      }),
    /disposed/,
  )
  assert.equal(copiedCalls, 0)
})
