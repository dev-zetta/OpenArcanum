// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalNpcCombatArtContent'",
          "export * from './server/authority/OriginalActorArtContent'",
        ].join('\n'),
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function watched() {
  let calls = 0
  const proxy = new Proxy(
    {},
    Object.fromEntries(
      ['get', 'getPrototypeOf', 'getOwnPropertyDescriptor', 'ownKeys'].map(key => [
        key,
        () => {
          calls++
          throw Error('untrusted supplier touched')
        },
      ]),
    ),
  )
  return { proxy, calls: () => calls }
}
function fake() {
  return {
    profile: 'source-npc-combat-art-v1',
    identity: 'a'.repeat(64),
    sourcePath: 'target',
    sourceAid: 0xd0300000,
    resourcePath: 'UniqueNpc/GnomeVillager/None/Unarmed/Stand',
    palette: 0,
    dispose() {},
  }
}
test('a copied combat reader cannot access Source metadata or asset suppliers', async () => {
  const w = watched(),
    reader = { profile: 'active-npc-rotation-art-reader-v1', dispose() {} }
  await assert.rejects(
    api.loadOriginalNpcCombatArtContent({
      reader,
      sources: w.proxy,
      manager: w.proxy,
      map: w.proxy,
      actor: w.proxy,
      metadata: w.proxy,
    }),
    /genuine active rotation reader/,
  )
  assert.equal(w.calls(), 0)
})
test('combat admission rejects option accessors without invoking them', async () => {
  let calls = 0
  const input = { sources: {}, manager: {}, map: {}, actor: {}, metadata: {} }
  Object.defineProperty(input, 'reader', {
    enumerable: true,
    get() {
      calls++
      throw Error('reader getter called')
    },
  })
  await assert.rejects(api.loadOriginalNpcCombatArtContent(input), /own DATA field/)
  assert.equal(calls, 0)
})
test('a copied combat profile cannot inspect expected actors or grant clip queries', () => {
  const content = fake(),
    w = watched()
  assert.throws(() => api.assertOriginalNpcCombatArtBindings(content, w.proxy), /genuine active combat content/)
  assert.throws(() => api.assertOriginalNpcCombatArtActor(content, w.proxy), /genuine active combat content/)
  assert.throws(() => api.readOriginalNpcCombatArtClip(content, 0xd0300501), /genuine active combat content/)
  assert.throws(() => api.validateOriginalNpcCombatArt(content, 0xd0300501), /genuine active combat content/)
  assert.equal(w.calls(), 0)
})
test('combat dispatch authenticates its private brand without consulting profile getters', () => {
  const w = watched()
  assert.equal(api.isOriginalNpcCombatArtContent(w.proxy), false)
  let calls = 0
  const content = {
    get profile() {
      calls++
      throw Error('profile getter called')
    },
  }
  assert.equal(api.isOriginalNpcCombatArtContent(content), false)
  assert.throws(() => api.assertOriginalNpcCombatArtWord(content, 0xd0300501), /genuine active combat content/)
  assert.equal(calls, 0)
  assert.equal(w.calls(), 0)
})
test('combined actor-art dispatch rejects copied combat declarations', () => {
  const content = fake(),
    w = watched()
  assert.throws(() => api.assertOriginalActorRotationWord(content, 0xd0300501))
  assert.throws(() => api.assertOriginalNativeNpcArtActor(content, w.proxy))
  assert.equal(w.calls(), 0)
})
