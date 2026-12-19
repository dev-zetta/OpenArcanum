// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export {default as Fatigue,isAuthorityNativeRunningFatigueCoordinator,assertAuthorityNativeRunningFatigueCoordinator,applyAuthorityNativeRunningFatigue,assertAuthorityNativeActorHealthCoordinator,applyAuthorityNativeSelfMeleeDamage} from './server/authority/AuthorityNativeRunningFatigue';" +
          "export {AuthorityServer as Server,readAuthorityNativeRunningFatigueOwners,readAuthorityNativeRunningFatigueCoordinator} from './server/authority/AuthorityServer';" +
          "export {default as World,stageAuthorityOriginalNativeRunningFatigue,readAuthorityNativeRunningFatigueClaim} from './server/authority/AuthorityOriginalSpellWorld';" +
          "export {default as Native,readAuthorityOriginalAttackNativeRunningFatigueClaim} from './server/authority/AuthorityOriginalAttackNative'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function poison() {
  let count = 0
  return {
    value: new Proxy(
      {},
      {
        get() {
          count++
          throw Error('foreign supplier')
        },
        getPrototypeOf() {
          count++
          throw Error('foreign supplier')
        },
        ownKeys() {
          count++
          throw Error('foreign supplier')
        },
      },
    ),
    count: () => count,
  }
}
test('Native running fatigue constructor and factory authenticate Server before actor World and coordinator suppliers', () => {
  const p = poison()
  for (const server of [{}, Object.create(api.Server.prototype), p.value]) {
    assert.throws(() => new api.Fatigue(server, p.value, p.value))
    assert.throws(() => api.readAuthorityNativeRunningFatigueOwners(server, p.value, p.value, p.value))
    assert.throws(() => api.readAuthorityNativeRunningFatigueCoordinator(server, p.value, p.value))
  }
  assert.equal(p.count(), 0)
})
test('copied Native fatigue coordinators cannot authorize resource writes or timer dispatch', () => {
  const p = poison()
  for (const owner of [{}, Object.create(api.Fatigue.prototype), p.value]) {
    assert.equal(api.isAuthorityNativeRunningFatigueCoordinator(owner), false)
    assert.throws(() => api.assertAuthorityNativeRunningFatigueCoordinator(owner, p.value, p.value, p.value))
    assert.throws(() => api.applyAuthorityNativeRunningFatigue(owner, p.value, p.value, p.value, p.value))
  }
  const copied = Object.create(api.Fatigue.prototype)
  for (const method of ['initialize', 'recover', 'dispose'])
    assert.throws(() => api.Fatigue.prototype[method].call(copied, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native fatigue World claims reject forged Worlds before Native token draft or damage suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value]) {
    assert.throws(() => api.stageAuthorityOriginalNativeRunningFatigue(world, p.value, p.value, p.value))
    assert.throws(() => api.readAuthorityNativeRunningFatigueClaim(world, p.value, p.value, p.value, p.value))
  }
  assert.equal(p.count(), 0)
})
test('Native running increment claims require the actual private producer before callback or World suppliers', () => {
  const p = poison()
  for (const native of [{}, Object.create(api.Native.prototype), p.value])
    assert.throws(() => api.readAuthorityOriginalAttackNativeRunningFatigueClaim(native, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})

test('primary actor health requires its own private self-hit operation; copied fatigue owners grant no HP Poison or Resting writes', () => {
  const p = poison()
  for (const owner of [{}, Object.create(api.Fatigue.prototype), p.value]) {
    assert.throws(() => api.assertAuthorityNativeActorHealthCoordinator(owner, p.value, p.value, p.value))
    assert.throws(() => api.applyAuthorityNativeSelfMeleeDamage(owner, p.value, p.value, p.value, p.value))
  }
  const copied = Object.create(api.Fatigue.prototype)
  for (const method of ['assertHealthBinding', 'applySelfMelee', 'recoverResting'])
    assert.throws(() => api.Fatigue.prototype[method].call(copied, p.value, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
