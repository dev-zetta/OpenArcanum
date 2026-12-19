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
        contents: [
          "export {default as Coordinator,performAuthoritySourcePcFatigueOperation,readAuthoritySourcePcFatigueClaim,readAuthoritySourcePcRecoveryWakeClaim,healAuthoritySourcePcFatigue,readAuthoritySourcePcHealingClaim} from './server/authority/AuthoritySourcePcScriptDamage'",
          "export {default as World,performAuthorityOriginalPcFatigueOperation,readAuthorityOriginalPcUnconsciousResourceRestore,requestAuthorityOriginalPcRecoveryGetUp,assertAuthorityOriginalPcHealingTail,assertAuthorityOriginalPcDamageWakeBody,readAuthorityOriginalPcDeathHandoffClaim} from './server/authority/AuthorityOriginalSpellWorld'",
          "export {hasAuthorityResourceOriginalPcUnconscious,prepareAuthorityResourceNativePcUnconsciousRestore} from './server/authority/AuthorityResources'",
          "export {readAuthorityServerPcUnconsciousResourceRestore} from './server/authority/AuthorityServer'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-pc-exhaustion-ownership.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function foreign() {
  let reached = 0
  return {
    supplier: new Proxy(
      {},
      {
        get() {
          reached++
          throw Error('foreign supplier reached')
        },
        getPrototypeOf() {
          reached++
          throw Error('foreign prototype reached')
        },
      },
    ),
    count: () => reached,
  }
}
test('unconsciousness operations and claims reject copied coordinators before World, actor or draft suppliers', () => {
  const f = foreign()
  for (const owner of [null, {}, Object.create(api.Coordinator.prototype), f.supplier]) {
    assert.throws(
      () => api.performAuthoritySourcePcFatigueOperation(owner, f.supplier, f.supplier, 30, 29, 'spells', f.supplier),
      /genuine live Source PC/,
    )
    assert.throws(
      () => api.readAuthoritySourcePcFatigueClaim(owner, f.supplier, f.supplier, {}, 'knockdown', f.supplier),
      /genuine live Source PC/,
    )
    assert.throws(
      () => api.readAuthoritySourcePcRecoveryWakeClaim(owner, f.supplier, f.supplier, {}, f.supplier),
      /genuine live Source PC/,
    )
    assert.throws(
      () => api.healAuthoritySourcePcFatigue(owner, f.supplier, f.supplier, 1, f.supplier),
      /genuine live Source PC/,
    )
    assert.throws(
      () => api.readAuthoritySourcePcHealingClaim(owner, f.supplier, f.supplier, {}, f.supplier),
      /genuine live Source PC/,
    )
  }
  assert.equal(f.count(), 0)
})
test('numeric callbacks and copied Worlds grant no exhaustion animation or Resource restore authority', () => {
  const f = foreign()
  for (const world of [{}, Object.create(api.World.prototype), f.supplier]) {
    assert.throws(() =>
      api.performAuthorityOriginalPcFatigueOperation(world, f.supplier, f.supplier, 0x45d5a0, 'knockdown', f.supplier),
    )
    assert.throws(() =>
      api.readAuthorityOriginalPcUnconsciousResourceRestore(world, f.supplier, f.supplier, f.supplier, 0, f.supplier),
    )
    assert.throws(() => api.requestAuthorityOriginalPcRecoveryGetUp(world, f.supplier, f.supplier, {}, f.supplier))
    assert.throws(() => api.assertAuthorityOriginalPcHealingTail(world, f.supplier, f.supplier, {}, f.supplier))
    assert.throws(() => api.assertAuthorityOriginalPcDamageWakeBody(world, f.supplier, f.supplier, f.supplier))
    assert.throws(() => api.readAuthorityOriginalPcDeathHandoffClaim(world, f.supplier, f.supplier, f.supplier))
  }
  assert.equal(f.count(), 0)
})
test('unconscious Resource observations and loads require the actual private Resource and Server owners', () => {
  const f = foreign()
  for (const owner of [{}, f.supplier]) {
    assert.throws(() => api.hasAuthorityResourceOriginalPcUnconscious(owner, f.supplier, f.supplier))
    assert.throws(() =>
      api.prepareAuthorityResourceNativePcUnconsciousRestore(owner, f.supplier, f.supplier, 0, f.supplier),
    )
    assert.throws(() =>
      api.readAuthorityServerPcUnconsciousResourceRestore(
        owner,
        f.supplier,
        f.supplier,
        f.supplier,
        f.supplier,
        f.supplier,
        0,
        f.supplier,
      ),
    )
  }
  assert.equal(f.count(), 0)
})
