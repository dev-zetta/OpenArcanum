// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric SCR74 packing + negative genuine-class boundaries only. Positive
// Source ownership/draft/Queue behavior is exercised by the actual Source case.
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
        "export {default as Movement,packOriginalNpcScriptRunLocation as pack,runAuthorityOriginalNpcScriptMovement as run,disposeAuthorityOriginalNpcScriptMovement as dispose} from './server/authority/AuthorityOriginalNpcScriptMovement'",
      ].join('\n'),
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
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
test('SCR74 packs signed operands with native lower sign-extension before upper OR', () => {
  const rows = [
    [90081, 84168, 90081, 84168],
    [-1, 7, 0xffffffff, 0xffffffff],
    [-0x80000000, 7, 0x80000000, 0xffffffff],
    [1, -0x80000000, 1, 0x80000000],
    [0x7fffffff, 0x7fffffff, 0x7fffffff, 0x7fffffff],
    [0, -1, 0, 0xffffffff],
    [-0, -0, 0, 0],
  ]
  for (const [first, second, low, high] of rows) {
    const packed = api.pack(first, second)
    assert.deepEqual(packed, { low, high })
    assert.equal(Object.isFrozen(packed), true)
  }
  assert.notDeepEqual(
    api.pack(-1, 7),
    { low: 0xffffffff, high: 7 },
    'independent DWORD truncation would lose the native lower sign extension',
  )
})
test('numeric packing refuses coercions, fractional and out-of-signed32 operands without Source authority', () => {
  for (const invalid of [
    undefined,
    null,
    true,
    false,
    '1',
    {},
    [],
    NaN,
    Infinity,
    -Infinity,
    0.5,
    -0.5,
    0x80000000,
    -0x80000001,
    1n,
  ]) {
    assert.throws(
      () => api.pack(invalid, 0),
      (e: any) => e.code === 'UNSUPPORTED_ORIGINAL_NPC_SCRIPT_MOVEMENT',
    )
    assert.throws(
      () => api.pack(0, invalid),
      (e: any) => e.code === 'UNSUPPORTED_ORIGINAL_NPC_SCRIPT_MOVEMENT',
    )
  }
  const first = api.pack(1, 2),
    second = api.pack(1, 2)
  assert.notEqual(first, second)
  assert.deepEqual(first, second)
  assert.equal(Reflect.set(first, 'low', 9), false)
  assert.deepEqual(first, { low: 1, high: 2 })
})
test('copied public Server or movement methods cannot mint the genuine private Source host', () => {
  let getterCalls = 0
  const counterfeit = {
    get readNpcScriptMovementOwners() {
      getterCalls++
      throw Error('counterfeit provider must not be called')
    },
  }
  assert.throws(() => new api.Movement(counterfeit), TypeError)
  assert.equal(getterCalls, 0, 'constructor calls the defining Server reader rather than an instance provider')
  const forged = Object.create(api.Movement.prototype)
  Object.defineProperty(forged, 'runTo', {
    value() {
      throw Error('replaceable forged method must not be called')
    },
  })
  assert.throws(() => api.run(forged, null, 0, 0, {}), TypeError)
  assert.throws(() => api.dispose(forged), TypeError)
  const proxy = new Proxy(forged, {})
  assert.throws(() => api.run(proxy, null, 0, 0, {}), TypeError)
})
export type {}
