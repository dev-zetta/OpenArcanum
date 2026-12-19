// SPDX-License-Identifier: GPL-3.0-or-later
// Owned declaration/byte witnesses only; no Source enrollment or public H claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/authority/OriginalNpcHealingModule')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalNpcHealingModule'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-npc-healing-module-tests.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex'),
  invalid = { code: 'UNSUPPORTED_ORIGINAL_NPC_HEALING_MODULE' },
  actor = 'Owned/Sector/1/2/Npc/11111111-2222-4333-8444-555555555555.json',
  declaration = () => ({
    format: 'openarcanum-original-npc-healing',
    version: 1,
    profile: 'source-npc17102-heal10-v1',
    actorId: actor,
    inventoryArt: { path: 'rules/OriginalNpcHealingInventoryArt.json', sha256: 'a'.repeat(64) },
    animation: { path: 'rules/OriginalNpcHealingAnimation.json', sha256: 'b'.repeat(64) },
  })

test('healing is explicit and detached declaration selects both exact hashed descriptors', () => {
  assert.equal(api.readOriginalNpcHealingModule(null), null)
  assert.equal(api.readOriginalNpcHealingModule(undefined), null)
  const source = declaration(),
    value = api.readOriginalNpcHealingModule(source)!
  assert.deepEqual(value, source)
  assert.equal(Object.isFrozen(value), true)
  assert.equal(Object.isFrozen(value.inventoryArt), true)
  assert.equal(Object.isFrozen(value.animation), true)
  source.inventoryArt.path = 'rules/replaced.json'
  source.animation.sha256 = 'c'.repeat(64)
  source.actorId = 'foreign.json'
  assert.deepEqual(
    [value.actorId, value.inventoryArt.path, value.animation.sha256],
    [actor, 'rules/OriginalNpcHealingInventoryArt.json', 'b'.repeat(64)],
  )
})
test('strict module profile and actual fixed animation file cannot drift to an unhashed alternative', () => {
  const bad: any[] = [
    {},
    [],
    { ...declaration(), version: 2 },
    { ...declaration(), profile: 'owned-healing' },
    { ...declaration(), extra: true },
    { ...declaration(), actorId: '../foreign.json' },
    { ...declaration(), actorId: 'source\\foreign.json' },
    { ...declaration(), inventoryArt: { path: '../art.json', sha256: 'a'.repeat(64) } },
    { ...declaration(), inventoryArt: { path: 'art.ART', sha256: 'a'.repeat(64) } },
    { ...declaration(), inventoryArt: { path: 'art.json', sha256: 'A'.repeat(64) } },
    { ...declaration(), animation: { path: 'rules/OtherAnimation.json', sha256: 'b'.repeat(64) } },
    { ...declaration(), inventoryArt: { ...declaration().animation } },
  ]
  for (const value of bad) assert.throws(() => api.readOriginalNpcHealingModule(value), invalid)
})
test('module admission refuses getters and Proxies without invoking their user code', () => {
  let calls = 0
  const top = declaration(),
    nested = declaration()
  Object.defineProperty(top, 'actorId', {
    get() {
      calls++
      return actor
    },
    enumerable: true,
  })
  Object.defineProperty(nested.inventoryArt, 'sha256', {
    get() {
      calls++
      return 'a'.repeat(64)
    },
    enumerable: true,
  })
  assert.throws(() => api.readOriginalNpcHealingModule(top), invalid)
  assert.throws(() => api.readOriginalNpcHealingModule(nested), invalid)
  assert.throws(
    () =>
      api.readOriginalNpcHealingModule(
        new Proxy(declaration(), {
          get() {
            calls++
            throw Error('unreachable')
          },
          getPrototypeOf() {
            calls++
            throw Error('unreachable')
          },
          ownKeys() {
            calls++
            throw Error('unreachable')
          },
        }),
      ),
    invalid,
  )
  assert.equal(calls, 0)
})
test('selected descriptor requires genuine bounded bytes exact hash strict UTF8 JSON and no custom iterator', () => {
  const bytes = Buffer.from('{"owned":true,"id":17}'),
    ref = { path: 'rules/Owned.json', sha256: hash(bytes) }
  assert.deepEqual(api.readOriginalNpcHealingDescriptor(ref, bytes), { owned: true, id: 17 })
  for (const value of [
    new Uint8Array(),
    new Uint8Array(65537),
    new Proxy(bytes, {
      get() {
        throw Error('unreachable')
      },
    }),
    {},
    Buffer.from('{}'),
  ])
    assert.throws(() => api.readOriginalNpcHealingDescriptor(ref, value), invalid)
  const malformed = Buffer.from('{"x":"\xff"}', 'latin1')
  assert.throws(
    () => api.readOriginalNpcHealingDescriptor({ path: ref.path, sha256: hash(malformed) }, malformed),
    invalid,
  )
  const notJson = Buffer.from('not JSON')
  assert.throws(() => api.readOriginalNpcHealingDescriptor({ path: ref.path, sha256: hash(notJson) }, notJson), invalid)
  let calls = 0
  class NativeBytes extends Uint8Array {
    [Symbol.iterator](): ArrayIterator<number> {
      calls++
      throw Error('unreachable')
    }
  }
  const genuine = new NativeBytes(bytes)
  assert.deepEqual(api.readOriginalNpcHealingDescriptor(ref, genuine), { owned: true, id: 17 })
  assert.equal(calls, 0)
})
