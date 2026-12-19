// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine raw source history, Manager allocations and maintained loaded lists.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const sourceFixture =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
let api: any
afterEach(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Queries} from './server/authority/AuthorityStaticReferenceQueries';
    export * from './server/authority/AuthorityStaticReferenceQueries';
    export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-static-reference-queries.ts',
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
// These cases reach the real provider bracket through the public scoped-query API.
const point = Object.freeze({ low: 258, high: 131 }),
  define = Object.defineProperty,
  getDescriptor = Object.getOwnPropertyDescriptor
async function world(t: import('node:test').TestContext, groundOptions?: object) {
  const f = await sourceFixture.createAuthoritySourceGroundWorld(api, {}, ['Generic'], { Generic: [140, 280] }),
    order = f.boot(groundOptions)
  let action: (() => void) | undefined
  const queries = new api.Queries({
      references: f.references,
      order,
      currentMap() {
        action?.()
        return f.map.id
      },
    }),
    scope = api.captureAuthorityStaticReferenceRouteScope(queries)
  t.after(() => {
    queries.dispose()
    f.close()
  })
  return {
    ...f,
    order,
    queries,
    scope,
    setAction(value: (() => void) | undefined) {
      action = value
    },
    actor: f.modern.find((row: any) => row.base.type === 'Generic'),
    run() {
      return api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, point, 4)
    },
  }
}
function observe(read: () => unknown): { threw: boolean; value: unknown } {
  try {
    return { threw: false, value: read() }
  } catch (value) {
    return { threw: true, value }
  }
}
function errorList(value: unknown): unknown[] {
  assert.equal(value instanceof AggregateError, true, 'multiple genuine failures retain AggregateError')
  const errors = (value as AggregateError).errors
  assert.equal(Array.isArray(errors), true)
  assert.equal(errors.length <= 3, true)
  return errors
}
function code(value: unknown): unknown {
  return value && typeof value === 'object' ? (value as { code?: unknown }).code : undefined
}
const cases = [
  { name: 'successful provider keeps a usable scope', primary: 'none', pose: false, dispose: false },
  { name: 'provider-only Error retains its exact identity', primary: 'error', pose: false, dispose: false },
  { name: 'provider-only thrown undefined remains a fault', primary: 'undefined', pose: false, dispose: false },
  { name: 'Ground-only pose fault remains the original close error', primary: 'none', pose: true, dispose: false },
  { name: 'provider and Ground pose faults retain their order', primary: 'error', pose: true, dispose: false },
  {
    name: 'real Static disposal still attempts Ground then Static closes',
    primary: 'none',
    pose: false,
    dispose: true,
  },
  {
    name: 'provider Ground and Static faults retain all three identities',
    primary: 'error',
    pose: false,
    dispose: true,
  },
] as const
for (const row of cases)
  test('Static provider allocation: ' + row.name, async t => {
    const f = await world(t),
      x = f.actor.base.location.x,
      primary = new Error('owned provider primary'),
      calls: string[] = []
    f.setAction(() => {
      calls.push('provider')
      f.setAction(undefined)
      if (row.pose) f.actor.base.location.x = x + 1
      if (row.dispose) f.queries.dispose()
      if (row.primary === 'error') throw primary
      if (row.primary === 'undefined') throw undefined
    })
    let result: { threw: boolean; value: unknown }
    try {
      result = observe(() => f.run())
    } finally {
      f.actor.base.location.x = x
    }
    assert.deepEqual(calls, ['provider'], 'the actual map provider executes exactly once')
    if (row.primary === 'none' && !row.pose && !row.dispose) {
      assert.equal(result.threw, false)
      assert.equal(Array.isArray(result.value), true)
    } else {
      assert.equal(result.threw, true)
      if (row.primary === 'undefined') {
        assert.equal(result.value, undefined)
      } else if (!row.pose && !row.dispose) {
        assert.equal(result.value === primary, true, 'single provider error is not wrapped')
      } else if (row.pose && row.primary === 'none') {
        assert.equal(result.value instanceof AggregateError, false)
        assert.equal(code(result.value), 'UNSUPPORTED_RAW_PLANNING_DATA')
      } else {
        const errors = errorList(result.value),
          start = row.primary === 'error' ? 1 : 0
        assert.equal(errors.length, start + (row.dispose ? 2 : 1))
        if (start) assert.equal(errors[0] === primary, true, 'primary keeps first position and identity')
        assert.equal(
          code(errors[start]),
          row.dispose ? 'UNSUPPORTED_SOURCE_GROUND_ORDER' : 'UNSUPPORTED_RAW_PLANNING_DATA',
        )
        if (row.dispose) assert.equal(code(errors[start + 1]), 'UNSUPPORTED_AUTHORITY_STATIC_REFERENCE_QUERY')
      }
    }
    if (row.dispose) assert.equal(f.queries.diagnostics().disposed, true)
    else {
      api.assertAuthorityStaticReferenceRouteScope(f.queries, f.scope)
      assert.equal(
        f.queries.diagnostics().activeQueries,
        1,
        'fault collection grants no replacement capability and leaves the original scope usable after repair',
      )
    }
  })

test('Static provider allocation: closing thrown undefined is preserved alone and after a primary', async t => {
  let escaped: any
  const f = await world(t, {
    sourceOffset: function (this: any) {
      escaped = this
      return null
    },
  })
  f.order.queryLoadedRows({ mapId: f.map.id, location: [131, 258] }, 0x1800c, 3)
  assert.equal(
    !!escaped && getDescriptor(escaped, 'manager')?.value === f.manager,
    true,
    'the genuine Ground provider exposes its actual receiver',
  )
  const manager = getDescriptor(escaped, 'manager')!,
    primary = new Error('owned primary before undefined close')
  let armed = false,
    closingCalls = 0
  define(escaped, 'manager', {
    configurable: true,
    get() {
      if (armed) {
        armed = false
        closingCalls++
        throw undefined
      }
      return manager.value
    },
  })
  try {
    for (const withPrimary of [false, true]) {
      f.setAction(() => {
        f.setAction(undefined)
        armed = true
        if (withPrimary) throw primary
      })
      const result = observe(() => f.run())
      assert.equal(result.threw, true)
      if (withPrimary) {
        const errors = errorList(result.value)
        assert.equal(errors.length, 2)
        assert.equal(errors[0] === primary, true)
        assert.equal(errors[1], undefined)
      } else assert.equal(result.value, undefined)
      api.assertAuthorityStaticReferenceRouteScope(f.queries, f.scope)
    }
    assert.equal(closingCalls, 2, 'each failed Ground read still reaches the actual bracket once')
  } finally {
    define(escaped, 'manager', manager)
  }
})

test('Static provider allocation: closing error construction may reenter without replacing primary or final lifetime fault', async t => {
  const f = await world(t),
    descriptor = getDescriptor(globalThis, 'Error')!,
    nativeError = Error
  let injected = 0,
    nested: unknown,
    ground: unknown
  const replacement = function (this: unknown, message?: string) {
    const error = new nativeError(message)
    if (injected === 0 && message === 'Authority source ground order: foreign, expired or superseded Route query') {
      injected++
      ground = error
      nested = observe(() => api.assertAuthorityStaticReferenceRouteScope(f.queries, f.scope)).value
    }
    return error
  }
  replacement.prototype = nativeError.prototype
  f.setAction(() => {
    f.setAction(undefined)
    f.queries.dispose()
    throw undefined
  })
  try {
    define(globalThis, 'Error', { ...descriptor, value: replacement })
    const result = observe(() => f.run())
    assert.equal(result.threw, true)
    const errors = errorList(result.value)
    assert.equal(errors.length, 3)
    assert.equal(errors[0], undefined)
    assert.equal(errors[1] === ground, true, 'the closing Error keeps identity across reentry')
    assert.equal(code(errors[1]), 'UNSUPPORTED_SOURCE_GROUND_ORDER')
    assert.equal(code(errors[2]), 'UNSUPPORTED_AUTHORITY_STATIC_REFERENCE_QUERY')
    assert.equal(code(nested), 'UNSUPPORTED_AUTHORITY_STATIC_REFERENCE_QUERY')
    assert.equal(injected, 1)
  } finally {
    define(globalThis, 'Error', descriptor)
  }
})
