// SPDX-License-Identifier: GPL-3.0-or-later
// Negative entry boundaries only. Positive effect/completion is verified in
// the actual Source common-event pipeline, never with a fabricated World.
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
          "export {readAuthorityOriginalNpcPickupEffectOperand,reviewAuthorityOriginalNpcPickupEffectSupplier,notifyAuthorityOriginalNpcPickupInsertionCompleted} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
          "export {readAuthorityOriginalNpcEquipmentPickupCompletion} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcEquipment'",
        ].join('\n'),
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
test('unminted goal16 effect permits reject before foreign receiver traps draft calls or supplied execution', () => {
  let traps = 0,
    calls = 0
  const unknown = new Proxy(Object.create(null), {
      get() {
        traps++
        throw Error('unexpected caller read')
      },
      getPrototypeOf() {
        traps++
        throw Error('unexpected caller prototype')
      },
      ownKeys() {
        traps++
        throw Error('unexpected caller keys')
      },
    }),
    refusal = (error: unknown) =>
      error instanceof Error &&
      Reflect.get(error, 'code') === 'UNSUPPORTED_ORIGINAL_NPC_RUN_QUEUE' &&
      /foreign, copied or revoked pickup effect permit/.test(error.message)
  for (const permit of [{}, Object.freeze({}), Object.create(null), unknown]) {
    assert.throws(() => api.readAuthorityOriginalNpcPickupEffectOperand(unknown, unknown, permit, unknown), refusal)
    assert.throws(
      () =>
        api.reviewAuthorityOriginalNpcPickupEffectSupplier(unknown, unknown, permit, unknown, () => {
          calls++
          return 1
        }),
      refusal,
    )
    assert.throws(
      () => api.notifyAuthorityOriginalNpcPickupInsertionCompleted(unknown, unknown, unknown, permit, unknown, unknown),
      refusal,
    )
  }
  assert.equal(traps, 0)
  assert.equal(calls, 0)
})
test('unminted private Equipment completion tokens cannot enter a foreign owner or inspect caller metadata', () => {
  let traps = 0
  const unknown = new Proxy(Object.create(null), {
    get() {
      traps++
      throw Error('unexpected completion caller read')
    },
    getPrototypeOf() {
      traps++
      throw Error('unexpected completion caller prototype')
    },
    ownKeys() {
      traps++
      throw Error('unexpected completion caller keys')
    },
  })
  for (const completion of [{}, Object.freeze({}), Object.create(null), unknown])
    assert.throws(() =>
      api.readAuthorityOriginalNpcEquipmentPickupCompletion(unknown, unknown, unknown, unknown, completion, unknown),
    )
  assert.equal(traps, 0)
})
