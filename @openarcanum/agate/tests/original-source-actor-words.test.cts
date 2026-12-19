// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/authority/OriginalSourceActorWords'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'source-word-boundaries.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    }),
    m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(s: string, p: string): void
    }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(r.outputFiles[0]!.text, m.filename)
  api = m.exports
})
test('Source actor word binding requires the defining private World before observing supplied providers', () => {
  let traps = 0
  const fake = new Proxy(
    {},
    {
      get() {
        traps++
        throw Error('supplied getter must not run')
      },
      getPrototypeOf() {
        traps++
        throw Error('supplied prototype must not run')
      },
    },
  )
  assert.throws(() => api.bindOriginalSourceActorWordWorld(fake, fake))
  assert.equal(traps, 0)
})
test('an unbound word registry returns no actor fact and never interprets a supplied actor or provider', () => {
  let traps = 0
  const actor = new Proxy(
    {},
    {
      get() {
        traps++
        throw Error('supplied actor must not run')
      },
      getPrototypeOf() {
        traps++
        throw Error('supplied actor must not run')
      },
    },
  )
  assert.equal(api.readBoundOriginalSourceActorWords({}, actor), undefined)
  assert.equal(traps, 0)
})
