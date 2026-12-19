// SPDX-License-Identifier: GPL-3.0-or-later
// Public opaque DATA recipes only. No Source, world or allocation authority.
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
function methods(kind: 'Raw' | 'Lookup') {
  const p = 'Authority' + kind + 'Planning'
  return {
    create: api['create' + p + 'Data'],
    own: api['read' + p + 'Own'],
    map: api['read' + p + 'Map'],
    pin: api['pin' + p + 'Accessor'],
    assert: api['assert' + p + 'Data'],
    dispose: api['dispose' + p + 'Data'],
  }
}
for (const kind of ['Raw', 'Lookup'] as const) {
  for (const registered of [false, true])
    test(
      kind +
        ' refuses a live ' +
        (registered ? 'different registered' : 'unregistered') +
        ' identity in every comparison role',
      () => {
        const m = methods(kind)
        for (const role of ['own', 'map-key', 'map-value', 'getter', 'setter']) {
          const recipe = m.create(),
            expected = role === 'getter' || role === 'setter' ? () => 7 : { owned: 'expected' },
            other = role === 'getter' || role === 'setter' ? () => 7 : { owned: 'other' },
            holder = { registered: other }
          let restore: () => void
          try {
            if (registered) m.own(recipe, holder, 'registered')
            if (role === 'own') {
              const owner = { child: expected }
              m.own(recipe, owner, 'child')
              m.assert(recipe)
              owner.child = other
              restore = () => {
                owner.child = expected
              }
            } else if (role === 'map-key' || role === 'map-value') {
              const owner = new Map<any, any>(role === 'map-key' ? [[expected, 7]] : [[7, expected]])
              m.map(recipe, owner)
              m.assert(recipe)
              owner.clear()
              owner.set(role === 'map-key' ? other : 7, role === 'map-key' ? 7 : other)
              restore = () => {
                owner.clear()
                owner.set(role === 'map-key' ? expected : 7, role === 'map-key' ? 7 : expected)
              }
            } else {
              const owner = {},
                get = role === 'getter' ? expected : undefined,
                set = role === 'setter' ? expected : undefined,
                descriptor = {
                  get: get as (() => unknown) | undefined,
                  set: set as ((v: unknown) => void) | undefined,
                  configurable: true,
                  enumerable: true,
                }
              Object.defineProperty(owner, 'v', descriptor)
              m.pin(recipe, owner, 'v', get, set)
              m.assert(recipe)
              Object.defineProperty(owner, 'v', {
                ...descriptor,
                get: role === 'getter' ? (other as () => unknown) : undefined,
                set: role === 'setter' ? (other as (v: unknown) => void) : undefined,
              })
              restore = () => {
                Object.defineProperty(owner, 'v', descriptor)
              }
            }
            assert.throws(
              () => m.assert(recipe),
              /edge changed|Map membership.order changed|accessor descriptor changed/,
              role + ' must compare exact private identity',
            )
            restore!()
            m.assert(recipe)
          } finally {
            m.dispose(recipe)
          }
        }
      },
    )
  test(
    kind + ' preserves shared Map, accessor and descriptor identity through later target checks without user callbacks',
    () => {
      const m = methods(kind),
        recipe = m.create(),
        shared = { n: 7 },
        getter = () => {
          calls++
          return 7
        },
        setter = (_v: unknown) => {
          calls++
        },
        accessor = {},
        owner = { child: shared, again: shared, getter, setter, zero: -0, nan: NaN, absent: undefined },
        map = new Map<any, any>([
          [shared, getter],
          [getter, owner],
          [owner, shared],
          [setter, shared],
        ])
      let calls = 0,
        traps = 0
      const proxy = new Proxy(
          {},
          {
            get() {
              traps++
              throw Error('identity must not invoke Proxy get')
            },
            getPrototypeOf() {
              traps++
              throw Error('identity must not visit Proxy prototype')
            },
            getOwnPropertyDescriptor() {
              traps++
              throw Error('identity must not inspect Proxy DATA')
            },
          },
        ),
        proxyOwner = { proxy }
      Object.defineProperty(accessor, 'value', { get: getter, set: setter, configurable: true, enumerable: true })
      try {
        // Accessors assert first, Map operands next, then own DATA and their targets.
        m.pin(recipe, accessor, 'value', getter, setter)
        const publicEntries = m.map(recipe, map)
        for (const key of ['child', 'again', 'getter', 'setter', 'zero', 'nan', 'absent']) m.own(recipe, owner, key)
        m.own(recipe, shared, 'n')
        m.own(recipe, getter, 'name')
        m.own(recipe, setter, 'name')
        m.own(recipe, proxyOwner, 'proxy')
        assert.equal(Object.getPrototypeOf(publicEntries) === Array.prototype, true)
        assert.equal(Object.getPrototypeOf(publicEntries[0]) === Array.prototype, true)
        assert.equal(Object.isFrozen(publicEntries), true)
        assert.equal([...publicEntries].length, 4)
        for (let index = 0; index < 3; index++) m.assert(recipe)
        shared.n = 8
        assert.throws(() => m.assert(recipe), /edge changed: n/)
        shared.n = 7
        m.assert(recipe)
        owner.zero = 0
        assert.throws(() => m.assert(recipe), /edge changed: zero/)
        owner.zero = -0
        m.assert(recipe)
        assert.equal(calls, 0)
        assert.equal(traps, 0)
      } finally {
        m.dispose(recipe)
      }
    },
  )
}
