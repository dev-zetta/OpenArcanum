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
          "export {default as World,readAuthorityOriginalDefenderDeathWordClaim,acceptsAuthorityOriginalDefenderDeathWordRead,readAuthorityOriginalNpcDeathLeaderClaim,validateAuthorityOriginalNpcDeathQueues,dispatchAuthorityOriginalNpcCombatFocus,readAuthorityOriginalNpcDeathStatus,readAuthorityOriginalNpcDeathTurnClaim,acceptsAuthorityOriginalNpcDeathTurnRead,readAuthorityOriginalActorAnimationLifecycle,snapshotAuthorityOriginalNpcDeath,readAuthorityOriginalNpcDeathResourceRestore} from './server/authority/AuthorityOriginalSpellWorld'",
          "export {default as ActorAnimation,stageAuthorityOriginalActorDeath,acceptsAuthorityOriginalActorDeathRead,readAuthorityOriginalActorOwnedTurn,interruptAuthorityOriginalActorDeathTurn,acceptsAuthorityOriginalActorDeathTurnRead} from './server/authority/AuthorityOriginalActorAnimation'",
          "export {default as Social,stageOriginalSocialNativeDeathLeader} from './server/authority/OriginalConversationState'",
          "export {default as Resources,readAuthorityResourceFinalizingOriginalNpcDeath,readAuthorityResourcePreparedNpcDeath,prepareAuthorityResourceNativeNpcDeathRestore} from './server/authority/AuthorityResources'",
          "export {default as NativeDamage,setAuthorityNativeNpcHitPointDamage} from './server/authority/AuthorityNativeNpcDamage'",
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
test('NPC death body claims require the defining World before any owner grant or Draft supplier', () => {
  const w = watched()
  for (const world of [{}, Object.create(api.World.prototype), w.proxy])
    assert.throws(() => api.readAuthorityOriginalDefenderDeathWordClaim(world, w.proxy, w.proxy, w.proxy))
  assert.equal(w.calls(), 0)
})
test('NPC public lifecycle requires its actual World before any actor supplier is read', () => {
  const w = watched()
  for (const world of [{}, Object.create(api.World.prototype), w.proxy])
    assert.throws(() => api.readAuthorityOriginalActorAnimationLifecycle(world, w.proxy))
  assert.equal(w.calls(), 0)
})
test('NPC death cannot borrow an actor word writer through a copied World or actor owner', () => {
  const w = watched(),
    actor = Object.create(api.ActorAnimation.prototype)
  for (const world of [{}, Object.create(api.World.prototype), w.proxy])
    assert.throws(() => api.stageAuthorityOriginalActorDeath(actor, world, w.proxy, w.proxy))
  for (const owner of [{}, Object.create(api.ActorAnimation.prototype), w.proxy])
    assert.throws(() =>
      api.acceptsAuthorityOriginalActorDeathRead(owner, w.proxy, w.proxy, w.proxy, 0xd0300000, 0xd03001c0),
    )
  assert.equal(w.calls(), 0)
})
test('consumed NPC death words require their actual Input World and preparing work', () => {
  const w = watched()
  for (const world of [{}, Object.create(api.World.prototype), w.proxy])
    assert.throws(() =>
      api.acceptsAuthorityOriginalDefenderDeathWordRead(world, w.proxy, w.proxy, w.proxy, 0xd0300000, 0xd03001c0),
    )
  assert.equal(w.calls(), 0)
})
test('equal-null NPC leader writes authenticate the real death invocation before Social or party suppliers', () => {
  const w = watched(),
    social = Object.create(api.Social.prototype)
  for (const world of [{}, Object.create(api.World.prototype), w.proxy]) {
    assert.throws(() => api.readAuthorityOriginalNpcDeathLeaderClaim(world, w.proxy, w.proxy, w.proxy))
    assert.throws(() => api.stageOriginalSocialNativeDeathLeader(social, world, w.proxy, w.proxy))
  }
  assert.equal(w.calls(), 0)
})
test('NPC focus queue checks dispatch and status reject copied Worlds before supplied event fields', () => {
  const w = watched()
  for (const world of [{}, Object.create(api.World.prototype), w.proxy]) {
    assert.throws(() => api.validateAuthorityOriginalNpcDeathQueues(world, w.proxy))
    assert.throws(() => api.dispatchAuthorityOriginalNpcCombatFocus(world, w.proxy, w.proxy))
    assert.throws(() => api.readAuthorityOriginalNpcDeathStatus(world, w.proxy))
  }
  assert.equal(w.calls(), 0)
})
test('finalizing NPC death Resources and ordinary absolute HP require genuine owners before input access', () => {
  const w = watched()
  for (const resources of [{}, Object.create(api.Resources.prototype), w.proxy])
    assert.throws(() => api.readAuthorityResourceFinalizingOriginalNpcDeath(resources, w.proxy, w.proxy))
  for (const owner of [{}, Object.create(api.NativeDamage.prototype), w.proxy])
    assert.throws(() => api.setAuthorityNativeNpcHitPointDamage(owner, w.proxy, w.proxy, w.proxy))
  assert.equal(w.calls(), 0)
})
test('NPC death turn reads and cancellation authenticate the actual owner before supplied grants or slot keys', () => {
  const w = watched(),
    owner = Object.create(api.ActorAnimation.prototype)
  for (const world of [{}, Object.create(api.World.prototype), w.proxy]) {
    assert.throws(() => api.readAuthorityOriginalNpcDeathTurnClaim(world, w.proxy, w.proxy, w.proxy))
    assert.throws(() => api.interruptAuthorityOriginalActorDeathTurn(owner, world, w.proxy, w.proxy))
    assert.throws(() => api.acceptsAuthorityOriginalNpcDeathTurnRead(world, w.proxy, w.proxy, w.proxy, 0, 0))
  }
  for (const actor of [{}, owner, w.proxy]) {
    assert.throws(() => api.readAuthorityOriginalActorOwnedTurn(actor, w.proxy, w.proxy, w.proxy))
    assert.throws(() => api.acceptsAuthorityOriginalActorDeathTurnRead(actor, w.proxy, w.proxy, w.proxy, 0, 0))
  }
  assert.equal(w.calls(), 0)
})
export type {}

test('NPC death checkpoint and Resource restore authenticate private owners before supplied DATA', () => {
  const w = watched()
  for (const world of [{}, Object.create(api.World.prototype), w.proxy]) {
    assert.throws(() => api.snapshotAuthorityOriginalNpcDeath(world, w.proxy))
    assert.throws(() => api.readAuthorityOriginalNpcDeathResourceRestore(world, w.proxy, w.proxy, 0, w.proxy))
  }
  for (const resources of [{}, Object.create(api.Resources.prototype), w.proxy]) {
    assert.throws(() => api.readAuthorityResourcePreparedNpcDeath(resources, w.proxy, w.proxy))
    assert.throws(() => api.prepareAuthorityResourceNativeNpcDeathRestore(resources, w.proxy, w.proxy, 0, w.proxy))
  }
  assert.equal(w.calls(), 0)
})
