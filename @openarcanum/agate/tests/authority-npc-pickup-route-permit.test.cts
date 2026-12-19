// SPDX-License-Identifier: GPL-3.0-or-later
// No Source world is fabricated here. Actual positive Source approach lives
// in the separately optional native-equipment harness.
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
        contents:
          "export {readAuthorityOriginalNpcPickupRouteOperand,readAuthorityOriginalNpcPickupRouteCollisionFlags,reviewAuthorityOriginalNpcPickupRouteSupplier} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
        resolveDir: root,
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    }),
    compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(text: string, file: string): void
    }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
test('unminted pickup Route permits fail before receiver getters Proxy traps draft calls or supplier execution', () => {
  let traps = 0,
    bodies = 0
  const unknown = new Proxy(Object.create(null), {
      get() {
        traps++
        throw Error('unexpected caller field read')
      },
      getPrototypeOf() {
        traps++
        throw Error('unexpected caller prototype read')
      },
      ownKeys() {
        traps++
        throw Error('unexpected caller keys read')
      },
    }),
    rejects = (error: unknown) =>
      error instanceof Error &&
      Reflect.get(error, 'code') === 'UNSUPPORTED_ORIGINAL_NPC_RUN_QUEUE' &&
      /foreign, copied or revoked pickup Route permit/.test(error.message)
  for (const token of [{}, Object.freeze({}), Object.create(null), unknown]) {
    assert.throws(() => api.readAuthorityOriginalNpcPickupRouteOperand(unknown, token, unknown), rejects)
    assert.throws(() => api.readAuthorityOriginalNpcPickupRouteCollisionFlags(unknown, token, unknown), rejects)
    assert.throws(
      () =>
        api.reviewAuthorityOriginalNpcPickupRouteSupplier(unknown, token, unknown, () => {
          bodies++
          return 1
        }),
      rejects,
    )
  }
  assert.equal(traps, 0)
  assert.equal(bodies, 0)
})
