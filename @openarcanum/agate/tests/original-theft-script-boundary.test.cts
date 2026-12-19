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
          "export {readAuthorityPcTheftScriptClaim} from './server/authority/AuthorityOriginalSpellWorld';export {invokeAuthorityPcTheftWitnessEvent} from './server/authority/AuthorityScripts'",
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
test('theft hook and World claim authenticate private owners before any supplied operand', () => {
  let calls = 0
  const foreign = new Proxy(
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
    assert.throws(() => api.readAuthorityPcTheftScriptClaim(owner, foreign, foreign))
    assert.throws(() => api.invokeAuthorityPcTheftWitnessEvent(owner, foreign, foreign))
  }
  assert.equal(calls, 0)
})
