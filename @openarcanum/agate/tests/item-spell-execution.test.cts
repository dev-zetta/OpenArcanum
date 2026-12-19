// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let load: (value: unknown) => any, loadOwned: (value: unknown) => any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {loadItemSpellExecution} from './server/authority/ItemSpellExecution'; export {loadOwnedItemSpellExecution} from './server/authority/OwnedItemSpellExecution'",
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
  load = compiled.exports.loadItemSpellExecution
  loadOwned = compiled.exports.loadOwnedItemSpellExecution
})
const target = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const owned = () => ({
  format: 'openarcanum-item-spell-execution',
  version: 1,
  profile: 'owned-realtime-salve-v1',
  actorId: 'owned-player.json',
  spellStorage: 'absent',
})
const source = () => ({
  format: 'openarcanum-item-spell-execution',
  version: 1,
  profile: 'selected-source-realtime-salve-v1',
  actorId: '16086.json',
  targetId: target,
})
const editorSource = () => ({ ...source(), profile: 'selected-editor-source-realtime-salve-v1' })
const aggregateSource = () => ({ ...source(), profile: 'selected-alpha-aggregate-realtime-salve-v1' })
test('missing execution remains disabled and generic owned results preserve the exact legacy identity and storage', () => {
  assert.equal(load(null), null)
  assert.equal(load(undefined), null)
  for (const spellStorage of ['absent', 'empty-current-component']) {
    const raw = { ...owned(), spellStorage },
      legacy = loadOwned(raw),
      actual = load(raw)
    assert.deepEqual(actual, { kind: 'owned', ...legacy })
    assert.equal(Object.isFrozen(actual), true)
    raw.actorId = 'later.json'
    raw.spellStorage = 'later'
    assert.equal(actual.actorId, 'owned-player.json')
    assert.equal(actual.spellStorage, spellStorage)
  }
  assert.throws(() => loadOwned(source()), /owned|profile|fields/)
  assert.throws(() => loadOwned(editorSource()), /owned|profile|fields/)
})
test('selected source declaration binds only the actual PC and exact source NPC path, with no owned storage policy', () => {
  const raw = source(),
    actual = load(raw)
  const identity = createHash('sha256').update(JSON.stringify(raw)).digest('hex')
  assert.deepEqual(actual, { kind: 'source', admission: 'native', identity, actorId: '16086.json', targetId: target })
  assert.equal(Object.isFrozen(actual), true)
  assert.equal(Object.hasOwn(actual, 'spellStorage'), false)
  raw.targetId = 'other.json'
  assert.equal(actual.targetId, target)
  const reordered = {
    targetId: target,
    actorId: '16086.json',
    profile: 'selected-source-realtime-salve-v1',
    version: 1,
    format: 'openarcanum-item-spell-execution',
  }
  assert.equal(load(reordered).identity, identity)
  assert.equal(load(Object.assign(Object.create(null), source())).identity, identity)
})
test('editor source occupancy has a distinct actual-document identity without broadening the selected actor pair', () => {
  const raw = editorSource(),
    actual = load(raw),
    native = load(source())
  const identity = createHash('sha256').update(JSON.stringify(raw)).digest('hex')
  assert.deepEqual(actual, {
    kind: 'source',
    admission: 'editor-occupancy',
    identity,
    actorId: '16086.json',
    targetId: target,
  })
  assert.equal(Object.isFrozen(actual), true)
  assert.notEqual(actual.identity, native.identity)
  assert.equal(Object.hasOwn(actual, 'spellStorage'), false)
  assert.equal(load(Object.assign(Object.create(null), raw)).identity, identity)
  raw.profile = 'selected-source-realtime-salve-v1'
  assert.equal(actual.admission, 'editor-occupancy')
  assert.equal(actual.identity, identity)
  for (const altered of [
    { ...editorSource(), actorId: 'other.json' },
    { ...editorSource(), targetId: '17190.json' },
    { ...editorSource(), admission: 'native' },
    { ...source(), admission: 'editor-occupancy' },
    { ...editorSource(), spellStorage: 'absent' },
  ])
    assert.throws(() => load(altered), /declaration|profile|fields/)
})
test('foreign or broadened source declarations cannot grant execution', () => {
  const rows: unknown[] = [
    { ...source(), profile: 'source' },
    { ...source(), version: 2 },
    { ...source(), format: 'other' },
    { ...source(), actorId: 'owned-player.json' },
    { ...source(), actorId: './16086.json' },
    { ...source(), targetId: target.toLowerCase() },
    { ...source(), targetId: '17190.json' },
    { ...source(), targetId: '../' + target },
    { ...source(), targetId: null },
    { ...source(), spellStorage: 'absent' },
    { ...source(), extra: true },
    { ...source(), [Symbol('extra')]: 1 },
    { ...owned(), spellStorage: 'auto' },
    { ...owned(), targetId: target },
    { ...owned(), profile: 'selected-source-realtime-salve-v1' },
    [],
    Object.assign(Object.create({}), source()),
  ]
  const missing: any = source()
  delete missing.targetId
  rows.push(missing)
  for (const raw of rows) assert.throws(() => load(raw), /declaration|profile|fields/)
})
test('the alpha aggregate occupancy declaration has a distinct identity and keeps the original selected pair', () => {
  const raw = aggregateSource(),
    actual = load(raw)
  assert.deepEqual(actual, {
    kind: 'source',
    admission: 'aggregate-occupancy',
    identity: createHash('sha256').update(JSON.stringify(raw)).digest('hex'),
    actorId: '16086.json',
    targetId: target,
  })
  assert.notEqual(actual.identity, load(editorSource()).identity)
  assert.throws(() => load({ ...raw, targetId: 'other.json' }), /declaration/)
})
test('source and owned declarations reject accessors and proxies without invoking traps', () => {
  let calls = 0
  for (const make of [source, editorSource, aggregateSource, owned]) {
    for (const field of Object.keys(make())) {
      const raw = make()
      Object.defineProperty(raw, field, {
        get() {
          calls++
          return null
        },
        enumerable: true,
      })
      assert.throws(() => load(raw), /data fields/)
    }
    const raw = new Proxy(make(), {
      get() {
        calls++
        throw Error('get trap')
      },
      getPrototypeOf() {
        calls++
        throw Error('prototype trap')
      },
      ownKeys() {
        calls++
        throw Error('keys trap')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('descriptor trap')
      },
    })
    assert.throws(() => load(raw), /declaration/)
  }
  assert.equal(calls, 0)
})
