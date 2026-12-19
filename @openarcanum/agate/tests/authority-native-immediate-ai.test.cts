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
          "export {readAuthorityNativeTargetRecoveryBindings} from './server/authority/AuthorityServer';export {readAuthorityOriginalDefenderReleaseReading} from './server/authority/AuthorityOriginalSpellWorld';export {default as ActorAnimation,readAuthorityOriginalActorAnimationPriority} from './server/authority/AuthorityOriginalActorAnimation'",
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
test('Native defender recovery reads reject a foreign Server before World actor or draft suppliers', () => {
  let reads = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('supplier')
      },
      getOwnPropertyDescriptor() {
        reads++
        throw Error('supplier')
      },
    },
  )
  assert.throws(() => api.readAuthorityNativeTargetRecoveryBindings({}, foreign, foreign, foreign, foreign))
  assert.equal(reads, 0)
})
test('actor priority reads require the real animation World before any actor or draft supplier', () => {
  let reads = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('supplier')
      },
      getOwnPropertyDescriptor() {
        reads++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.ActorAnimation.prototype), new api.ActorAnimation({})])
    assert.throws(() => api.readAuthorityOriginalActorAnimationPriority(owner, foreign, foreign))
  assert.equal(reads, 0)
})
test('completed defender release readings reject forged Worlds without inspecting draft suppliers', () => {
  let reads = 0
  const draft = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('supplier')
      },
      getOwnPropertyDescriptor() {
        reads++
        throw Error('supplier')
      },
    },
  )
  for (const world of [{}, Object.create(null)])
    assert.throws(() => api.readAuthorityOriginalDefenderReleaseReading(world, draft))
  assert.equal(reads, 0)
})
export type {}
