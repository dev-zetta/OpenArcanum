// SPDX-License-Identifier: GPL-3.0-or-later
// Public opaque DATA recipes; module initialization precedes all hook poison.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/AuthorityRawPlanningData.ts')],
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
for (const kind of ['Raw', 'Lookup'] as const)
  test(kind + ' captures and asserts with post-import native metadata and dispatch hooks unobserved', () => {
    const p = 'Authority' + kind + 'Planning',
      create = api['create' + p + 'Data'],
      own = api['read' + p + 'Own'],
      readMap = api['read' + p + 'Map'],
      review = api['assert' + p + 'Data'],
      dispose = api['dispose' + p + 'Data'],
      define = Object.defineProperty,
      descriptor = Object.getOwnPropertyDescriptor,
      weakGet = WeakMap.prototype.get,
      deref = WeakRef.prototype.deref,
      edits: readonly (readonly [object, PropertyKey])[] = [
        [weakGet, 'name'],
        [weakGet, 'length'],
        [deref, 'name'],
        [deref, 'length'],
        [Function.prototype, 'bind'],
        [Function.prototype, 'call'],
        [Function.prototype, 'apply'],
        [Reflect, 'apply'],
        [WeakMap.prototype, 'get'],
        [WeakRef.prototype, 'deref'],
      ],
      saved = edits.map(([owner, key]) => descriptor(owner, key)!),
      shared = { n: 7 },
      owner = { child: shared },
      map = new Map<any, any>([
        [shared, owner],
        [owner, shared],
      ])
    let calls = 0,
      recipe: any,
      failure: unknown,
      completed = false,
      installed = 0
    const forbidden = () => {
      calls++
      throw Error('late intrinsic or function metadata observation')
    }
    try {
      for (let i = 0; i < edits.length; i++) {
        const row = edits[i]!,
          prior = saved[i]!
        define(
          row[0],
          row[1],
          i < 4
            ? { get: forbidden, configurable: prior.configurable, enumerable: prior.enumerable }
            : {
                value: forbidden,
                writable: prior.writable,
                configurable: prior.configurable,
                enumerable: prior.enumerable,
              },
        )
        installed++
      }
      recipe = create()
      own(recipe, owner, 'child')
      readMap(recipe, map)
      own(recipe, shared, 'n')
      review(recipe)
      review(recipe)
      completed = true
    } catch (error) {
      failure = error
    } finally {
      for (let i = installed - 1; i >= 0; i--) {
        const row = edits[i]!
        define(row[0], row[1], saved[i]!)
      }
    }
    try {
      if (failure) throw failure
      assert.equal(completed, true)
      assert.equal(calls, 0)
      // The adapters leave the fresh DATA and private identity comparisons intact.
      shared.n = 8
      assert.throws(() => review(recipe), /edge changed: n/)
      shared.n = 7
      review(recipe)
      owner.child = { n: 7 }
      assert.throws(() => review(recipe), /edge changed: child/)
      owner.child = shared
      review(recipe)
    } finally {
      if (recipe) dispose(recipe)
    }
  })
