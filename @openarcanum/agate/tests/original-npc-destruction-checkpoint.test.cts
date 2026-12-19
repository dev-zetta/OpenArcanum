// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {readOriginalNpcDestructionCheckpoint} from './server/authority/OriginalNpcDestructionCheckpoint'; export {default as Owner,readAuthorityNpcDestructionOperation,readAuthorityNpcDestructionScriptObject,readAuthorityNpcDestructionInputFlags} from './server/authority/AuthorityOriginalNpcDestruction'; export {AuthorityServer,createAuthorityServer,readAuthorityNpcDestructionFactory} from './server/authority/AuthorityServer'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const image = () => ({
  version: 1,
  profile: 'original-source-npc-destruction-v1',
  actors: [{ actorId: 'source/npc.json', destroyedAtMs: 123 }],
})
test('direct NPC lifetime image is independent immutable data and detached from its input', () => {
  assert.equal(api.readOriginalNpcDestructionCheckpoint(null), null)
  const input = image(),
    saved = api.readOriginalNpcDestructionCheckpoint(input)
  input.actors[0]!.actorId = 'changed'
  input.actors.push({ actorId: 'other', destroyedAtMs: 234 })
  assert.deepEqual(saved, image())
  assert.ok(Object.isFrozen(saved) && Object.isFrozen(saved.actors) && Object.isFrozen(saved.actors[0]))
})
test('lifetime parser rejects invalid clocks identities duplicates and unrecognized fields', () => {
  for (const change of [
    (v: any) => (v.version = 2),
    (v: any) => (v.profile = 'corpse'),
    (v: any) => (v.health = 0),
    (v: any) => (v.actors[0].destroyedAtMs = -1),
    (v: any) => (v.actors[0].destroyedAtMs = 0.5),
    (v: any) => (v.actors[0].destroyedAtMs = Number.MAX_SAFE_INTEGER + 1),
    (v: any) => (v.actors[0].actorId = ''),
    (v: any) => (v.actors[0].actorId = 'bad\nname'),
    (v: any) => v.actors.push({ ...v.actors[0] }),
    (v: any) => (v.actors[0].corpseApplied = true),
  ]) {
    const value = image()
    change(value)
    assert.throws(() => api.readOriginalNpcDestructionCheckpoint(value), {
      code: 'INVALID_ORIGINAL_NPC_DESTRUCTION_CHECKPOINT',
    })
  }
})
test('lifetime parser rejects proxies getters sparse arrays and excess entries without supplier calls', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier keys')
      },
    },
  )
  const getter = image()
  Object.defineProperty(getter.actors[0], 'destroyedAtMs', {
    enumerable: true,
    get() {
      calls++
      throw Error('clock getter')
    },
  })
  const sparse = image()
  delete (sparse.actors as any)[0]
  const arrayGetter = image()
  Object.defineProperty(arrayGetter.actors, '0', {
    enumerable: true,
    get() {
      calls++
      throw Error('entry getter')
    },
  })
  for (const value of [
    supplier,
    { ...image(), actors: supplier },
    { ...image(), actors: [supplier] },
    getter,
    sparse,
    arrayGetter,
    { ...image(), actors: Array.from({ length: 129 }, (_, i) => ({ actorId: String(i), destroyedAtMs: 0 })) },
  ])
    assert.throws(() => api.readOriginalNpcDestructionCheckpoint(value), {
      code: 'INVALID_ORIGINAL_NPC_DESTRUCTION_CHECKPOINT',
    })
  assert.equal(calls, 0)
})
test('direct lifetime requires genuine factory owners before reading foreign World Input or Script suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('foreign lifetime supplier')
      },
      ownKeys() {
        calls++
        throw Error('foreign lifetime keys')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Owner.prototype), supplier]) {
    assert.throws(() => api.readAuthorityNpcDestructionOperation(owner, supplier, supplier, 'animations'))
    assert.throws(() => api.readAuthorityNpcDestructionInputFlags(owner, supplier, supplier))
    assert.throws(() => api.readAuthorityNpcDestructionScriptObject(owner, supplier, supplier))
  }
  const server = api.createAuthorityServer({
    dataPath: path.resolve(__dirname, '../../../examples/creation-workshop/data'),
  })
  for (const root of [{}, Object.create(api.AuthorityServer.prototype), server]) {
    assert.throws(() => new api.Owner(root, supplier))
    assert.throws(() => api.readAuthorityNpcDestructionFactory(root, supplier))
  }
  assert.equal(calls, 0)
})
