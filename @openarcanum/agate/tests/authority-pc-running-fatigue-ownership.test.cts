// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as Coordinator,applyAuthoritySourcePcRunningFatigue} from './server/authority/AuthoritySourcePcScriptDamage'",
        "export {default as World,readAuthorityOriginalPcRunningFatigueClaim} from './server/authority/AuthorityOriginalSpellWorld'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-pc-running-fatigue.ts',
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
test('player running-fatigue writes reject copied or Proxy coordinators before reaching a world or draft supplier', () => {
  let reached = 0
  const supplier = new Proxy(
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
  )
  for (const owner of [null, {}, Object.create(api.Coordinator.prototype), supplier])
    assert.throws(
      () => api.applyAuthoritySourcePcRunningFatigue(owner, supplier, supplier, supplier, supplier),
      /genuine live Source PC/,
    )
  assert.equal(reached, 0)
})
test('a numeric token or copied World cannot authorize the player movement fatigue operation', () => {
  let reached = 0
  const supplier = new Proxy(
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
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier])
    for (const token of [0x430fc0, {}, Object.freeze({ beforeDamage: 0, requestedDamage: 1 })])
      assert.throws(() => api.readAuthorityOriginalPcRunningFatigueClaim(world, supplier, supplier, token, supplier))
  assert.equal(reached, 0)
})
