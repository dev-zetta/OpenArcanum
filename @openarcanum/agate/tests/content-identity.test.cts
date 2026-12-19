// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let captureContentIdentity: typeof import('../dist-types/server/authority/ContentIdentity').captureContentIdentity
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/ContentIdentity.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  captureContentIdentity = compiled.exports.captureContentIdentity
})

test('an initial-world content prefix remains immutable while startup content joins the final identity', async () => {
  const documents = new Map<string, unknown>([
    ['world.json', { b: 2, a: 1 }],
    ['startup.json', { birth: 7 }],
  ])
  const original = async (filename: string) => documents.get(filename)
  const loader = { loadJsonFile: original },
    capture = captureContentIdentity(loader)
  await loader.loadJsonFile('world.json')
  const initial = capture.snapshotIdentity('owned-world')
  assert.match(initial, /^[a-f0-9]{64}$/)
  assert.equal(capture.snapshotIdentity('owned-world'), initial)
  assert.equal(loader.loadJsonFile === original, false)
  await loader.loadJsonFile('startup.json')
  const finished = capture.finish('owned-world')
  assert.notEqual(finished, initial)
  assert.equal(loader.loadJsonFile === original, true)
  assert.throws(() => capture.snapshotIdentity('owned-world'), /not ready/)
  // Canonical JSON and load order determine identity, never mutable references.
  const other = {
    loadJsonFile: async (filename: string): Promise<unknown> =>
      filename === 'world.json' ? { a: 1, b: 2 } : { birth: 7 },
  }
  const second = captureContentIdentity(other)
  await other.loadJsonFile('startup.json')
  await other.loadJsonFile('world.json')
  assert.equal(second.finish('owned-world'), finished)
})

test('a pending load cannot mint a partial prefix or close the content capture', async () => {
  let complete!: (value: unknown) => void
  const loader = {
    loadJsonFile: (_filename: string): Promise<unknown> =>
      new Promise(resolve => {
        complete = resolve
      }),
  }
  const capture = captureContentIdentity(loader)
  assert.throws(() => capture.snapshotIdentity('owned-world'), /not ready/)
  const pending = loader.loadJsonFile('world.json')
  assert.throws(() => capture.snapshotIdentity('owned-world'), /not ready/)
  assert.throws(() => capture.finish('owned-world'), /not ready/)
  complete({ original: true })
  await pending
  assert.equal(capture.snapshotIdentity('owned-world'), capture.finish('owned-world'))
})
