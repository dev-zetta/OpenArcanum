// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let load: (value: unknown) => any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export {loadOwnedItemSpellExecution} from './server/authority/OwnedItemSpellExecution'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  load = compiled.exports.loadOwnedItemSpellExecution
})
const declaration = () => ({
  format: 'openarcanum-item-spell-execution',
  version: 1,
  profile: 'owned-realtime-salve-v1',
  actorId: '16086.json',
  spellStorage: 'absent',
})
test('spell metadata alone does not enable gameplay, and the declared owned storage changes content identity', () => {
  assert.equal(load(null), null)
  assert.equal(load(undefined), null)
  const raw = declaration(),
    absent = load(raw),
    empty = load({ ...raw, spellStorage: 'empty-current-component' })
  assert.equal(Object.isFrozen(absent), true)
  assert.notEqual(absent.identity, empty.identity)
  raw.spellStorage = 'anything'
  assert.equal(absent.spellStorage, 'absent')
  assert.equal(load({ ...declaration(), actorId: 'owned-player.json' }).actorId, 'owned-player.json')
})
test('unknown execution profiles and storage modes cannot silently broaden the admitted runtime', () => {
  for (const raw of [
    { ...declaration(), profile: 'retail' },
    { ...declaration(), version: 2 },
    { ...declaration(), spellStorage: 'auto' },
    { ...declaration(), extra: true },
    { ...declaration(), actorId: '../player.json' },
    { ...declaration(), actorId: 'source\\player.json' },
  ])
    assert.throws(() => load(raw), /declaration|profile/)
  const raw: any = declaration()
  delete raw.spellStorage
  assert.throws(() => load(raw), /declaration|fields/)
})
test('execution declarations are data and reject accessors or proxies before reading them', () => {
  const raw = declaration(),
    field = { ...raw }
  let calls = 0
  Object.defineProperty(field, 'spellStorage', {
    get() {
      calls++
      return 'absent'
    },
    enumerable: true,
  })
  assert.throws(() => load(field), /data fields/)
  assert.equal(calls, 0)
  const proxy = new Proxy(raw, {
    get() {
      calls++
      throw Error('proxy read')
    },
  })
  assert.throws(() => load(proxy), /declaration/)
  assert.equal(calls, 0)
})
