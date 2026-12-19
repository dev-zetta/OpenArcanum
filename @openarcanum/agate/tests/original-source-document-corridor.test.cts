// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {matchesOriginalSourceEntity} from './server/authority/OriginalSourceEntity';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-document-corridor-owned.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
// This small matcher fixture owns comparison data only. Genuine ECS/Source
// reviewSource integration is covered by the staged Births fixture separately.
function actual() {
  return { components: [{ componentName: 'Base' }], base: { value: 7 } }
}
function expected() {
  return Object.freeze({ Base: Object.freeze({ value: 7 }) })
}

test('source matcher owns one full review for frozen ordinary documents and preserves mutable fallback', () => {
  const entity = actual(),
    raw = expected()
  let nativeCalls = 0,
    ordinaryCalls = 0,
    returned: any,
    escaped: any
  const native = <T,>(body: () => T): T => {
    nativeCalls++
    escaped = body
    const result = body()
    returned = result
    return { replacement: true } as T
  }
  assert.equal(api.matchesOriginalSourceEntity(entity, raw, native), true)
  assert.equal(nativeCalls, 1, 'the same original matcher reads only fresh actual DATA inside one owned review')
  assert.equal(returned, undefined, 'the owned matcher body never exposes its semantic result to the reviewer')
  assert.throws(() => escaped(), /exactly once synchronously/)
  assert.equal(
    api.matchesOriginalSourceEntity(entity, { Base: { value: 7 } }, <T,>(body: () => T): T => {
      ordinaryCalls++
      return body()
    }),
    true,
  )
  assert.ok(ordinaryCalls > nativeCalls, 'mutable expected documents retain the original per-provider path')
  assert.equal(
    api.matchesOriginalSourceEntity({ ...entity, base: { value: 8 } }, raw, <T,>(body: () => T): T => body()),
    false,
    'the original value comparison remains authoritative',
  )
  assert.equal(api.matchesOriginalSourceEntity(entity, raw), true, 'the no-review matcher remains available')
})

test('source matcher admits no expected getter and freshly reviews inherited capability changes', () => {
  const entity = actual(),
    raw = expected()
  let depth = 0,
    calls = 0,
    expectedReads = 0,
    expectedDepth = -1
  const custom = Object.freeze({
    get Base() {
      expectedReads++
      expectedDepth = depth
      return raw.Base
    },
  })
  const review = <T,>(body: () => T): T => {
    calls++
    depth++
    try {
      return body()
    } finally {
      depth--
    }
  }
  assert.equal(api.matchesOriginalSourceEntity(entity, custom, review), true)
  assert.equal(expectedReads, 1, 'the admission scan never invokes the expected accessor')
  assert.equal(expectedDepth, 0, 'an initially custom expected document retains the original matcher branch')
  const ordinaryCalls = calls
  calls = 0
  assert.equal(api.matchesOriginalSourceEntity(entity, { Base: { value: 7 } }, review), true)
  assert.equal(calls, ordinaryCalls, 'custom expected admission adds no wrapper to the old provider sequence')
  const prior = Object.getOwnPropertyDescriptor(Object.prototype, 'Item')
  assert.equal(prior, undefined)
  let first = true,
    inheritedReads = 0,
    inheritedDepth = -1
  try {
    const changing = <T,>(body: () => T): T => {
      calls++
      if (first) {
        first = false
        Object.defineProperty(Object.prototype, 'Item', {
          configurable: true,
          get() {
            inheritedReads++
            inheritedDepth = depth
            return undefined
          },
        })
      }
      depth++
      try {
        return body()
      } finally {
        depth--
      }
    }
    assert.equal(api.matchesOriginalSourceEntity(entity, raw, changing), true)
    assert.equal(inheritedReads, 1, 'the same optional expected capability lookup still executes exactly once')
    assert.equal(inheritedDepth, 2, 'the inherited provider has a distinct full review inside the matcher review')
  } finally {
    if (prior) Object.defineProperty(Object.prototype, 'Item', prior)
    else Reflect.deleteProperty(Object.prototype, 'Item')
  }
  assert.equal(
    api.matchesOriginalSourceEntity(entity, raw, review),
    true,
    'fresh retry has no retained document context',
  )
})
