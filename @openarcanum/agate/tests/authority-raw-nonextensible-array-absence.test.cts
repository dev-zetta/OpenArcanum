// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine opaque Raw/Lookup recipes. The test-only lexical export returns
// bounded edge counts, never validation or Source/allocation permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs') as typeof import('node:fs')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
interface RawRecipeForTest {
  readonly profile: 'authority-raw-planning-data-v1'
  readonly version: 1
}
interface LookupRecipeForTest {
  readonly profile: 'authority-lookup-planning-data-v1'
  readonly version: 1
}
interface Api {
  createAuthorityRawPlanningData(): RawRecipeForTest
  readAuthorityRawPlanningOwn(recipe: RawRecipeForTest, value: unknown, key: PropertyKey): unknown
  readAuthorityRawPlanningField(recipe: RawRecipeForTest, value: unknown, key: PropertyKey): unknown
  readAuthorityRawPlanningArray(recipe: RawRecipeForTest, value: unknown): readonly unknown[]
  assertAuthorityRawPlanningData(recipe: RawRecipeForTest): void
  disposeAuthorityRawPlanningData(recipe: RawRecipeForTest): void
  createAuthorityLookupPlanningData(): LookupRecipeForTest
  readAuthorityLookupPlanningOwn(recipe: LookupRecipeForTest, value: unknown, key: PropertyKey): unknown
  readAuthorityLookupPlanningField(recipe: LookupRecipeForTest, value: unknown, key: PropertyKey): unknown
  readAuthorityLookupPlanningArray(recipe: LookupRecipeForTest, value: unknown): readonly unknown[]
  assertAuthorityLookupPlanningData(recipe: LookupRecipeForTest): void
  disposeAuthorityLookupPlanningData(recipe: LookupRecipeForTest): void
  Prototype: {
    wrapComponentToProxy<T extends object>(name: string, raw: unknown, target: T, prototype: object, parent?: object): T
    componentStructureTarget(value: object): object | null
  }
  edgeCountsForTest(
    recipe: unknown,
    target: object,
    key: PropertyKey,
  ): { missing: number; present: number; nodes: number; aliases: number }
}
let api: Api
const root = path.resolve(__dirname, '../../..'),
  rawFile = path.join(root, '@openarcanum/agate/src/server/authority/AuthorityRawPlanningData.ts')
before(async () => {
  const { build } = await import('esbuild'),
    extra = `
 export function edgeCountsForTest(recipe:unknown,target:object,key:PropertyKey){
  const s=(apply(weakGet,bindings,[recipe])??apply(weakGet,lookupBindings,[recipe])) as Scope|undefined;check(s,'genuine test recipe required')
  let missing=0,present=0,nodes=0
  for(let i=0;i<s.edges.length;i++){const row=s.edges[i]!;if(row.kind==='data'&&row.key===key&&apply(weakDeref,row.target.weak,[])===target){if(row.descriptor===null)missing++;else present++}}
  for(let i=0;i<s.nodes.length;i++)if(apply(weakDeref,s.nodes[i]!.target.weak,[])===target)nodes++
  return{missing,present,nodes,aliases:s.aliases.length}
 }`,
    built = await build({
      stdin: {
        contents:
          "export * from './server/authority/AuthorityRawPlanningData';export {default as Prototype} from './shared/entity/Prototype'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
      plugins: [
        {
          name: 'read-only-recipe-counts',
          setup(builder) {
            builder.onLoad({ filter: /AuthorityRawPlanningData\.ts$/ }, args =>
              args.path === rawFile
                ? {
                    contents: fs.readFileSync(args.path, 'utf8') + extra,
                    loader: 'ts',
                    resolveDir: path.dirname(args.path),
                  }
                : undefined,
            )
          },
        },
      ],
    })
  const loaded = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  loaded.filename = __filename + '.bundle.cjs'
  loaded.paths = Module._nodeModulePaths(root)
  loaded._compile(built.outputFiles[0]!.text, loaded.filename)
  api = loaded.exports as Api
})
function fixture(kind: 'Raw' | 'Lookup') {
  if (kind === 'Raw') {
    const recipe = api.createAuthorityRawPlanningData()
    return {
      recipe,
      own: (value: unknown, key: PropertyKey) => api.readAuthorityRawPlanningOwn(recipe, value, key),
      field: (value: unknown, key: PropertyKey) => api.readAuthorityRawPlanningField(recipe, value, key),
      array: (value: unknown) => api.readAuthorityRawPlanningArray(recipe, value),
      review: () => api.assertAuthorityRawPlanningData(recipe),
      dispose: () => api.disposeAuthorityRawPlanningData(recipe),
    }
  }
  const recipe = api.createAuthorityLookupPlanningData()
  return {
    recipe,
    own: (value: unknown, key: PropertyKey) => api.readAuthorityLookupPlanningOwn(recipe, value, key),
    field: (value: unknown, key: PropertyKey) => api.readAuthorityLookupPlanningField(recipe, value, key),
    array: (value: unknown) => api.readAuthorityLookupPlanningArray(recipe, value),
    review: () => api.assertAuthorityLookupPlanningData(recipe),
    dispose: () => api.disposeAuthorityLookupPlanningData(recipe),
  }
}

test('Raw and Lookup elide first frozen-array absences while retaining inherited methods aliases contents and nonarray observations', () => {
  for (const kind of ['Raw', 'Lookup'] as const) {
    const f = fixture(kind),
      target = [1, 2],
      alias = api.Prototype.wrapComponentToProxy('owned-array', {}, target, {}),
      method = Object.getOwnPropertyDescriptor(Array.prototype, 'map')!,
      mutable = Object.preventExtensions([7]),
      ordinary = Object.freeze({})
    Object.freeze(target)
    try {
      assert.equal(api.Prototype.componentStructureTarget(alias), target)
      assert.equal(f.field(alias, 'map'), method.value)
      assert.equal(f.own(target, 'absent'), undefined)
      assert.equal(api.edgeCountsForTest(f.recipe, target, 'map').missing, 0)
      assert.equal(api.edgeCountsForTest(f.recipe, target, 'absent').missing, 0)
      assert.equal(api.edgeCountsForTest(f.recipe, target, 'map').nodes, 1)
      assert.equal(api.edgeCountsForTest(f.recipe, target, 'map').aliases > 0, true)
      assert.equal(api.edgeCountsForTest(f.recipe, Array.prototype, 'map').present, 1)
      f.own(ordinary, 'absent')
      assert.equal(api.edgeCountsForTest(f.recipe, ordinary, 'absent').missing, 1, 'the elision is native Array only')
      assert.equal(f.field(mutable, 'map'), method.value)
      assert.deepEqual(f.array(mutable), [7])
      f.review()
      let refused = false,
        error: unknown
      try {
        Object.defineProperty(Array.prototype, 'map', {
          ...method,
          value: function () {
            throw Error('changed inherited method must not execute')
          },
        })
        try {
          f.review()
        } catch (value) {
          refused = true
          error = value
        }
      } finally {
        Object.defineProperty(Array.prototype, 'map', method)
      }
      assert.equal(refused, true)
      assert.match(String(error), /raw DATA edge changed: map/)
      f.review()
      mutable[0] = 8
      assert.throws(() => f.review(), /raw DATA edge changed: 0/)
      mutable[0] = 7
      f.review()
    } finally {
      Object.defineProperty(Array.prototype, 'map', method)
      f.dispose()
    }
  }
})

test('Raw and Lookup retain earlier mutable-array absence and descriptor facts after preventing extensions and rereading', () => {
  for (const kind of ['Raw', 'Lookup'] as const) {
    const f = fixture(kind),
      target: number[] = [],
      present = fixture(kind),
      values = [3]
    try {
      assert.equal(f.own(target, 'sentinel'), undefined)
      assert.equal(api.edgeCountsForTest(f.recipe, target, 'sentinel').missing, 1)
      Object.defineProperty(target, 'sentinel', { value: 7, writable: true, configurable: true })
      Object.preventExtensions(target)
      assert.equal(f.own(target, 'sentinel'), 7)
      assert.equal(api.edgeCountsForTest(f.recipe, target, 'sentinel').missing, 1)
      assert.throws(() => f.review(), /raw DATA edge changed: sentinel/)
      assert.equal(Reflect.deleteProperty(target, 'sentinel'), true)
      f.review()
      assert.equal(api.edgeCountsForTest(f.recipe, target, 'sentinel').missing, 1)
      assert.equal(present.own(values, '0'), 3)
      Object.freeze(values)
      assert.equal(present.own(values, '0'), 3)
      assert.equal(api.edgeCountsForTest(present.recipe, values, '0').present, 1)
      assert.throws(() => present.review(), /raw DATA edge changed: 0/)
    } finally {
      f.dispose()
      present.dispose()
    }
  }
})
function expiredArray(kind: 'Raw' | 'Lookup') {
  const f = fixture(kind),
    target = Object.freeze([])
  assert.equal(f.own(target, 'absent'), undefined)
  assert.equal(api.edgeCountsForTest(f.recipe, target, 'absent').missing, 0)
  f.review()
  return { f, weak: new WeakRef<object>(target) }
}
async function collected(weak: WeakRef<object>) {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'Root must use --expose-gc; no skipped lifetime proof')
  let gone = false
  for (let i = 0; i < 20; i++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    gc!()
    await new Promise<void>(resolve => setImmediate(resolve))
    if (weak.deref() === undefined) {
      gone = true
      break
    }
  }
  assert.equal(gone, true, 'actual receiver must be collected within20 bounded jobs')
}
test('Raw and Lookup still refuse genuinely collected frozen-array receivers after the creating job ends', async () => {
  for (const kind of ['Raw', 'Lookup'] as const) {
    const { f, weak } = expiredArray(kind)
    try {
      await collected(weak)
      assert.throws(() => f.review(), kind === 'Raw' ? /raw DATA prototype changed/ : /lookup DATA object expired/)
    } finally {
      f.dispose()
    }
  }
})

test('Raw and Lookup refuse frozen-array accessors and unknown proxies before getter or metadata traps', () => {
  const key = Symbol('unknown inherited array getter')
  let getters = 0,
    traps = 0
  try {
    Object.defineProperty(Array.prototype, key, {
      configurable: true,
      get() {
        getters++
        return 7
      },
    })
    for (const kind of ['Raw', 'Lookup'] as const) {
      const f = fixture(kind),
        target = Object.freeze([]),
        proxy = new Proxy(target, {
          get() {
            traps++
            throw Error('unknown get')
          },
          getPrototypeOf() {
            traps++
            throw Error('unknown prototype')
          },
          getOwnPropertyDescriptor() {
            traps++
            throw Error('unknown descriptor')
          },
          ownKeys() {
            traps++
            throw Error('unknown keys')
          },
          isExtensible() {
            traps++
            throw Error('unknown extensibility')
          },
        })
      try {
        assert.throws(() => f.field(target, key), /accessor refused before invocation/)
        assert.throws(() => f.own(proxy, 'absent'), /unbranded proxy refused before DATA access/)
      } finally {
        f.dispose()
      }
    }
  } finally {
    Reflect.deleteProperty(Array.prototype, key)
  }
  assert.equal(getters, 0)
  assert.equal(traps, 0)
})
