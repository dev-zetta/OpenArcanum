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
          "export {readAuthorityOriginalDefenderRayScene,readAuthorityOriginalPcItemLightScene,readAuthorityOriginalPcItemUseReading} from './server/authority/AuthorityOriginalSpellWorld';export {readAuthorityEditorDefenderPointLightInputs,readAuthorityEditorPcItemPointLightInputs} from './server/authority/AuthorityEditorSpellAdmissionWorld';export {readAuthorityServerPcItemSkillServices} from './server/authority/AuthorityServer'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
test('defender skill light inputs reject forged Editor owners before World grant and draft suppliers', () => {
  let calls = 0
  const supplied = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(null)])
    assert.throws(() => api.readAuthorityEditorDefenderPointLightInputs(owner, supplied, supplied, supplied))
  assert.equal(calls, 0)
})
test('defender skill light scene reads reject forged Worlds before Editor or grant suppliers', () => {
  let calls = 0
  const supplied = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(null)])
    assert.throws(() => api.readAuthorityOriginalDefenderRayScene(owner, supplied, supplied, supplied))
  assert.equal(calls, 0)
})
test('PC item lighting and skill services authenticate private owners before supplied operands', () => {
  let calls = 0
  const supplied = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(null)]) {
    assert.throws(() => api.readAuthorityOriginalPcItemLightScene(owner, supplied, supplied, supplied))
    assert.throws(() => api.readAuthorityOriginalPcItemUseReading(owner, supplied))
    assert.throws(() => api.readAuthorityEditorPcItemPointLightInputs(owner, supplied, supplied, supplied))
    assert.throws(() => api.readAuthorityServerPcItemSkillServices(owner, supplied, supplied, supplied))
  }
  assert.equal(calls, 0)
})
