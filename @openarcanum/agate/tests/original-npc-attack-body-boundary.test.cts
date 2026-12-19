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
          "export {default as World,readAuthorityNpcCombatScriptClaim,readAuthorityOriginalDefenderAttackBodyWordClaim,acceptsAuthorityOriginalDefenderAttackBodyWordRead} from './server/authority/AuthorityOriginalSpellWorld'",
          "export {default as ActorAnimation,stageAuthorityOriginalActorAttackBody,acceptsAuthorityOriginalActorAttackBodyRead} from './server/authority/AuthorityOriginalActorAnimation'",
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
test('defender attack-body word claims require the defining World before supplied owner grant or draft access', () => {
  const world = Object.create(api.World.prototype),
    w = watched()
  assert.throws(() => api.readAuthorityOriginalDefenderAttackBodyWordClaim(world, w.proxy, w.proxy, w.proxy))
  assert.equal(w.calls(), 0)
})
test('defender attack-body writer refuses a forged World before actor animation or draft suppliers', () => {
  const owner = Object.create(api.ActorAnimation.prototype),
    world = Object.create(api.World.prototype),
    w = watched()
  assert.throws(() => api.stageAuthorityOriginalActorAttackBody(owner, world, w.proxy, w.proxy))
  assert.equal(w.calls(), 0)
})
test('defender consumed-word exceptions reject forged World and actor owners before supplied state', () => {
  const world = Object.create(api.World.prototype),
    owner = Object.create(api.ActorAnimation.prototype),
    w = watched()
  assert.throws(() =>
    api.acceptsAuthorityOriginalDefenderAttackBodyWordRead(world, w.proxy, w.proxy, w.proxy, 0xd0300000, 0xd0300501),
  )
  assert.throws(() =>
    api.acceptsAuthorityOriginalActorAttackBodyRead(owner, w.proxy, w.proxy, w.proxy, 0xd0300000, 0xd0300501),
  )
  assert.equal(w.calls(), 0)
})

test('immediate-AI combat script claims require the genuine World before script or draft suppliers', () => {
  const world = Object.create(api.World.prototype),
    w = watched()
  assert.throws(() => api.readAuthorityNpcCombatScriptClaim(world, w.proxy, w.proxy))
  assert.equal(w.calls(), 0)
})
test('public catalog bodies authenticate their actual World before consulting actor or content suppliers', () => {
  const w = watched()
  for (const world of [{}, Object.create(api.World.prototype), w.proxy])
    assert.throws(() => api.World.prototype.readActorAnimationBody.call(world, w.proxy))
  assert.equal(w.calls(), 0)
})
