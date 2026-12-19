// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let reasons: typeof import('../src/server/authority/AuthorityFault').authorityFaultReasons
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/AuthorityFault.ts')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(out.outputFiles[0]!.text, m.filename)
  reasons = m.exports.authorityFaultReasons
})
test('authority fault diagnostics retain nested reasons with bounded cycles and messages', () => {
  const leaf = new Error('native combat flags required'),
    aggregate = new AggregateError([leaf], 'Fidget callback failed'),
    wrapped = new Error('Script failed', { cause: aggregate })
  Object.defineProperty(leaf, 'cause', { value: wrapped })
  assert.equal(reasons(wrapped), 'Script failed -> Fidget callback failed -> native combat flags required')
  const huge = new AggregateError(
    Array.from({ length: 1000 }, () => new Error('x'.repeat(10000))),
    'outer',
  )
  assert.ok(reasons(huge).length <= 8 * 512 + 7 * 4)
})
test('authority fault diagnostics never traverse supplied getters proxies or unrelated graphs', () => {
  let reads = 0
  const trap = () => {
      reads++
      throw Error('supplier must not run')
    },
    proxy = new Proxy({}, { get: trap, getOwnPropertyDescriptor: trap, getPrototypeOf: trap, ownKeys: trap }),
    error = Object.defineProperties(
      { unrelated: proxy },
      { message: { get: trap }, cause: { get: trap }, errors: { get: trap }, stack: { get: trap } },
    )
  assert.equal(reasons(error), 'Unknown authoritative fault')
  assert.equal(reasons(proxy), 'Unknown authoritative fault')
  assert.equal(reads, 0)
})
