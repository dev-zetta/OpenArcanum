// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: [
          "export {default as World,readAuthorityOriginalDefenderSelectionWordClaim,acceptsAuthorityOriginalDefenderSelectionWordRead} from './server/authority/AuthorityOriginalSpellWorld'",
          "export {default as ActorAnimation,stageAuthorityOriginalActorAttackSelection,acceptsAuthorityOriginalActorAttackSelectionRead} from './server/authority/AuthorityOriginalActorAnimation'",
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
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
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
test('defender selection word claims require the defining World before supplied owner grant or draft access', () => {
  const world = Object.create(api.World.prototype),
    w = watched()
  assert.throws(() => api.readAuthorityOriginalDefenderSelectionWordClaim(world, w.proxy, w.proxy, w.proxy))
  assert.equal(w.calls(), 0)
})
test('defender selection writer refuses a forged World before actor animation or draft suppliers', () => {
  const owner = Object.create(api.ActorAnimation.prototype),
    world = Object.create(api.World.prototype),
    w = watched()
  assert.throws(() => api.stageAuthorityOriginalActorAttackSelection(owner, world, w.proxy, w.proxy))
  assert.equal(w.calls(), 0)
})
test('defender consumed-word exceptions reject forged World and actor owners before supplied state', () => {
  const world = Object.create(api.World.prototype),
    owner = Object.create(api.ActorAnimation.prototype),
    w = watched()
  assert.throws(() =>
    api.acceptsAuthorityOriginalDefenderSelectionWordRead(world, w.proxy, w.proxy, w.proxy, 0xd0300000, 0xd0300501),
  )
  assert.throws(() =>
    api.acceptsAuthorityOriginalActorAttackSelectionRead(owner, w.proxy, w.proxy, w.proxy, 0xd0300000, 0xd0300501),
  )
  assert.equal(w.calls(), 0)
})
