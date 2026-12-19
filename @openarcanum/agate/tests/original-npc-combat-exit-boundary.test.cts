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
          "export {default as World,leaveAuthorityOriginalDefenderCombatMode,readAuthorityOriginalDefenderCombatExitWordClaim,acceptsAuthorityOriginalDefenderCombatExitWordRead} from './server/authority/AuthorityOriginalSpellWorld'",
          "export {default as ActorAnimation,stageAuthorityOriginalActorCombatExit,acceptsAuthorityOriginalActorCombatExitRead} from './server/authority/AuthorityOriginalActorAnimation'",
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
test('ordinary NPC combat exit authenticates the actual World before Native or Draft suppliers', () => {
  const w = watched()
  for (const world of [{}, Object.create(api.World.prototype), w.proxy])
    assert.throws(() => api.leaveAuthorityOriginalDefenderCombatMode(world, w.proxy, w.proxy))
  assert.equal(w.calls(), 0)
})
test('combat exit cannot obtain word permission from a copied World or caller grant', () => {
  const w = watched()
  for (const world of [{}, Object.create(api.World.prototype), w.proxy])
    assert.throws(() => api.readAuthorityOriginalDefenderCombatExitWordClaim(world, w.proxy, w.proxy, w.proxy))
  assert.equal(w.calls(), 0)
})
test('combat exit writer requires the defining World before any actor animation or Draft supplier', () => {
  const w = watched(),
    owner = Object.create(api.ActorAnimation.prototype)
  for (const world of [{}, Object.create(api.World.prototype), w.proxy])
    assert.throws(() => api.stageAuthorityOriginalActorCombatExit(owner, world, w.proxy, w.proxy))
  assert.equal(w.calls(), 0)
})
test('consumed Source words cannot be relaxed by copied owners or supplied before and after values', () => {
  const w = watched()
  for (const world of [{}, Object.create(api.World.prototype), w.proxy])
    assert.throws(() =>
      api.acceptsAuthorityOriginalDefenderCombatExitWordRead(world, w.proxy, w.proxy, w.proxy, 0xd0308501, 0xd0300000),
    )
  for (const owner of [{}, Object.create(api.ActorAnimation.prototype), w.proxy])
    assert.throws(() =>
      api.acceptsAuthorityOriginalActorCombatExitRead(owner, w.proxy, w.proxy, w.proxy, 0xd0308501, 0xd0300000),
    )
  assert.equal(w.calls(), 0)
})
export type {}
