// SPDX-License-Identifier: GPL-3.0-or-later
// Negative defining-owner entry tests only; no Source role or true result is
// fabricated. Root's actual Host/Source scenario covers genuine metadata reads.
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
          "export {default as Equipment,probeAuthorityOriginalNpcEquipmentInsertion} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcEquipment'",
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
test('native66510 NULL-output entry rejects foreign copied-prototype and shadow-method owners before caller suppliers', () => {
  let traps = 0,
    shadowCalls = 0
  const unknown = new Proxy(Object.create(null), {
      get() {
        traps++
        throw Error('foreign insertion metadata read')
      },
      getPrototypeOf() {
        traps++
        throw Error('foreign insertion prototype read')
      },
      ownKeys() {
        traps++
        throw Error('foreign insertion enumeration')
      },
    }),
    lookalike = {
      probeInsertion() {
        shadowCalls++
        return 0
      },
    }
  for (const owner of [null, {}, Object.freeze({ ...lookalike }), Object.create(api.Equipment.prototype), unknown])
    assert.throws(() => api.probeAuthorityOriginalNpcEquipmentInsertion(owner, 'owned:item', 'owned:npc', unknown))
  assert.equal(traps, 0)
  assert.equal(shadowCalls, 0)
})
export type {}
