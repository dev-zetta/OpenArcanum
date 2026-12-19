// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export {default as NativeDamage,isAuthorityNativeNpcDamageCoordinator,assertAuthorityNativeNpcDamageCoordinator,applyAuthorityNativeNpcProjectileDamage,healAuthorityNativeNpcHp,assertAuthorityNativeNpcDyingStage,assertAuthorityNativeNpcDeathResult,readAuthorityNativeNpcDeathClaim} from './server/authority/AuthorityNativeNpcDamage';" +
          "export {AuthorityServer as Server,readAuthorityNativeNpcDamageOwners,readAuthorityNativeNpcDamageCoordinator} from './server/authority/AuthorityServer';" +
          "export {default as World,readAuthorityNativeNpcDamageClaim,readAuthorityOriginalSourceNpcExperience} from './server/authority/AuthorityOriginalSpellWorld'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    module = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, module, module.exports)
  api = module.exports
})
function poison() {
  let calls = 0
  return {
    value: new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('foreign supplier')
        },
        getPrototypeOf() {
          calls++
          throw Error('foreign supplier')
        },
        ownKeys() {
          calls++
          throw Error('foreign supplier')
        },
      },
    ),
    calls: () => calls,
  }
}
test('Native defender damage constructor and factory reads authenticate the private Server before actor or World suppliers', () => {
  const p = poison()
  for (const server of [{}, Object.create(api.Server.prototype), p.value]) {
    assert.throws(() => new api.NativeDamage(server, p.value, p.value))
    assert.throws(() => api.readAuthorityNativeNpcDamageOwners(server, p.value, p.value, p.value))
    assert.throws(() => api.readAuthorityNativeNpcDamageCoordinator(server, p.value, p.value))
  }
  assert.equal(p.calls(), 0)
})
test('Copied or Proxy Native damage owners cannot grant Resource healing projectile or recovery operations', () => {
  const p = poison()
  for (const owner of [{}, Object.create(api.NativeDamage.prototype), p.value]) {
    assert.equal(api.isAuthorityNativeNpcDamageCoordinator(owner), false)
    assert.throws(() => api.assertAuthorityNativeNpcDamageCoordinator(owner, p.value, p.value, p.value))
    assert.throws(() => api.healAuthorityNativeNpcHp(owner, p.value, p.value, p.value))
    assert.throws(() => api.applyAuthorityNativeNpcProjectileDamage(owner, p.value, p.value, p.value, p.value, p.value))
  }
  const copied = Object.create(api.NativeDamage.prototype)
  for (const method of ['initialize', 'recoverResting', 'recoverFatigue', 'dispose'])
    assert.throws(() => api.NativeDamage.prototype[method].call(copied, p.value, p.value))
  assert.equal(p.calls(), 0)
})
test('Native defender projectile Resource claim rejects foreign World before inspecting mutable context or preparation', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.readAuthorityNativeNpcDamageClaim(world, p.value, p.value, p.value, p.value, p.value))
  assert.equal(p.calls(), 0)
})
test('Native NPC experience reads authenticate the private World before input actor or draft suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.readAuthorityOriginalSourceNpcExperience(world, p.value, p.value, p.value))
  assert.equal(p.calls(), 0)
})
export type {}
test('NPC lethal setters death outcomes and private death claims reject forged owners before any supplied state', () => {
  const p = poison()
  for (const owner of [{}, Object.create(api.NativeDamage.prototype), p.value]) {
    assert.throws(() => api.assertAuthorityNativeNpcDyingStage(owner, p.value, p.value, p.value, 'hp', 1, 0))
    assert.throws(() => api.assertAuthorityNativeNpcDeathResult(owner, p.value, p.value, p.value, p.value, 32000, 1))
    assert.throws(() => api.readAuthorityNativeNpcDeathClaim(owner, p.value, p.value, p.value, p.value))
  }
  assert.equal(p.calls(), 0)
})
