// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
async function load(contents: string) {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..'),
    result = await build({
      stdin: {
        contents,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'effect-public-entry-order.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const compiled = new Module(__filename + '.entry.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.entry.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  return compiled.exports
}
test('Script effect facade and base initialize before a later full World import without a circular superclass failure', async () => {
  const api = await load(
    "export {default as Script} from './server/authority/AuthorityScriptEyeCandy';export {default as World} from './server/authority/AuthorityOriginalSpellWorld';export {default as Spell} from './server/authority/AuthoritySpellEyeCandy';export {default as Base} from './server/authority/AuthorityEyeCandyPlayback';",
  )
  assert.equal(Object.getPrototypeOf(api.Script) === api.Base, true)
  assert.equal(Object.getPrototypeOf(api.Spell) === api.Base, true)
  assert.equal(typeof api.World, 'function')
})
test('Spell effect facade initializes independently and retains the same shared base when Script and Server follow it', async () => {
  const api = await load(
    "export {default as Spell} from './server/authority/AuthoritySpellEyeCandy';export {default as Script} from './server/authority/AuthorityScriptEyeCandy';export {default as Base} from './server/authority/AuthorityEyeCandyPlayback';export {createAuthorityServer} from './server/authority/AuthorityServer';",
  )
  assert.equal(Object.getPrototypeOf(api.Spell) === api.Base, true)
  assert.equal(Object.getPrototypeOf(api.Script) === api.Base, true)
  assert.equal(typeof api.createAuthorityServer, 'function')
})
