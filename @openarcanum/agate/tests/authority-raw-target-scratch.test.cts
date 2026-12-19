// SPDX-License-Identifier: GPL-3.0-or-later
// Actual structural recipe APIs over owned DATA and genuine loader aliases.
// No Source, allocation, ScriptDraft or gameplay authority is supplied.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build, stop } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export * from './server/authority/AuthorityRawPlanningData'; export {default as Prototype} from './shared/entity/Prototype';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-raw-target-storage.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  stop()
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

function exercise(kind: 'Raw' | 'Lookup') {
  const prefix = 'Authority' + kind + 'Planning',
    create = api['create' + prefix + 'Data'],
    own = api['read' + prefix + 'Own'],
    field = api['read' + prefix + 'Field'],
    point = api['read' + prefix + 'Point'],
    readMap = api['read' + prefix + 'Map'],
    review = api['assert' + prefix + 'Data'],
    dispose = api['dispose' + prefix + 'Data'],
    define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor,
    remove = Reflect.deleteProperty,
    fill = describe(Array.prototype, 'fill')!,
    scratch = describe(Object.prototype, 'assertionScratch'),
    location = { x: 7, y: 9 },
    locationProxy = api.Prototype.wrapComponentToProxy('location', {}, location, {}),
    baseTarget = { location: locationProxy },
    base = api.Prototype.wrapComponentToProxy('base', {}, baseTarget, {}),
    actor = { id: 'owned-actor', base },
    other = { id: 'other-owned-row' },
    map = new Map<string, unknown>([
      ['actor', actor],
      ['other', other],
    ]),
    errors: { code: unknown; message: string }[] = [],
    late = { value: { id: 'late-owned-value' } }
  let cap: any,
    fillCalls = 0,
    scratchGets = 0,
    scratchSets = 0,
    successes = 0,
    unexpected: string | null = null,
    ordinaryProjection = false,
    genuineAliases = false
  const expectRefusal = () => {
    try {
      review(cap)
      errors.push({ code: null, message: 'MISSING REFUSAL' })
    } catch (error) {
      errors.push({ code: (error as any)?.code, message: error instanceof Error ? error.message : 'non-Error refusal' })
    }
  }
  try {
    define(Array.prototype, 'fill', {
      ...fill,
      value() {
        fillCalls++
        throw Error('public Array.fill must not dispatch')
      },
    })
    define(Object.prototype, 'assertionScratch', {
      configurable: true,
      get() {
        scratchGets++
        throw Error('inherited identity store read must not dispatch')
      },
      set() {
        scratchSets++
        throw Error('inherited identity store write must not dispatch')
      },
    })
    // The genuine factory runs AFTER poisoning, so its own DATA initialization
    // cannot depend on an inherited storage getter/setter.
    cap = create()
    const projected = readMap(cap, map)
    ordinaryProjection =
      Object.getPrototypeOf(projected) === Array.prototype &&
      Object.isFrozen(projected) &&
      projected.length === 2 &&
      Object.getPrototypeOf(projected[0]) === Array.prototype &&
      Object.isFrozen(projected[0])
    genuineAliases =
      api.Prototype.componentStructureTarget(base) === baseTarget &&
      api.Prototype.componentStructureTarget(locationProxy) === location
    own(cap, actor, 'id')
    own(cap, actor, 'base')
    point(cap, field(cap, base, 'location'))
    for (let index = 0; index < 3; index++) {
      review(cap)
      successes++
    }
    location.x = 8
    expectRefusal()
    location.x = 7
    review(cap)
    successes++
    map.set('actor', { id: 'same-size-replacement' })
    expectRefusal()
    map.set('actor', actor)
    review(cap)
    successes++
    // A later genuine reader grows this very recipe after repeated assertions.
    // New value identity must be checked freshly, not masked by reused storage.
    own(cap, late, 'value')
    review(cap)
    successes++
    const value = late.value
    late.value = { id: 'changed-late-value' }
    expectRefusal()
    late.value = value
    review(cap)
    successes++
    map.delete('actor')
    map.set('actor', actor)
    expectRefusal()
    map.clear()
    map.set('actor', actor)
    map.set('other', other)
    review(cap)
    successes++
    map.set('extra', { id: 'extra-owned-row' })
    expectRefusal()
    map.delete('extra')
    review(cap)
    successes++
  } catch (error) {
    unexpected = error instanceof Error ? error.message : 'non-Error unexpected failure'
  } finally {
    // Restore ambient operations before assertions or any failure formatting.
    define(Array.prototype, 'fill', fill)
    if (scratch) define(Object.prototype, 'assertionScratch', scratch)
    else remove(Object.prototype, 'assertionScratch')
    if (cap) dispose(cap)
  }
  assert.equal(unexpected, null, 'actual reused public API must finish without public helper dispatch')
  assert.equal(fillCalls, 0)
  assert.equal(scratchGets, 0)
  assert.equal(scratchSets, 0)
  assert.equal(genuineAliases, true)
  assert.equal(ordinaryProjection, true)
  assert.equal(successes, 9, 'fresh repaired reads and later recipe growth all succeed')
  assert.equal(errors.length, 5)
  for (const row of errors) assert.equal(row.code, 'UNSUPPORTED_RAW_PLANNING_DATA')
  assert.match(errors[0]!.message, /raw DATA edge changed: x/)
  assert.match(errors[1]!.message, /raw Map membership\/order changed/)
  assert.match(errors[2]!.message, /raw DATA edge changed: value/)
  assert.match(errors[3]!.message, /raw Map membership\/order changed/)
  assert.match(errors[4]!.message, /raw Map expired or changed size/)
  assert.throws(() => review(cap), /foreign or disposed/, 'genuine metadata disposal closes the recipe')
}

test('Raw repeated assertions keep native storage operations private and reject fresh changes after recipe growth', () =>
  exercise('Raw'))
test('Lookup repeated assertions keep native storage operations private and reject fresh changes after recipe growth', () =>
  exercise('Lookup'))
