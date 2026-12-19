// SPDX-License-Identifier: GPL-3.0-or-later
// Actual defining metadata predicate; only its lexical export is appended by
// the test bundle. No Source role or equipment authority is fabricated.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs') as typeof import('node:fs')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  target = path.join(root, '@openarcanum/agate/src/server/authority/AuthorityOriginalNpcEquipment.ts')
let current: () => boolean
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {defaultsCurrent} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcEquipment'",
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
      plugins: [
        {
          name: 'defining-selection-metadata-export',
          setup(builder) {
            builder.onLoad({ filter: /AuthorityOriginalNpcEquipment\.ts$/ }, args =>
              args.path === target
                ? {
                    contents:
                      fs.readFileSync(args.path, 'utf8') + '\nexport {selectionDefaultsCurrent as defaultsCurrent}\n',
                    loader: 'ts',
                    resolveDir: path.dirname(args.path),
                  }
                : undefined,
            )
          },
        },
      ],
    }),
    loaded = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
  loaded.filename = __filename + '.bundle.cjs'
  loaded.paths = Module._nodeModulePaths(root)
  loaded._compile(built.outputFiles[0]!.text, loaded.filename)
  current = (loaded.exports as { defaultsCurrent: () => boolean }).defaultsCurrent
})
function nativeDescriptor() {
  const value = Object.getOwnPropertyDescriptor(globalThis, 'Buffer')
  assert.ok(value)
  return value
}

test('native global Buffer accessor permits equipment selection defaults without replacing its descriptor', () => {
  const before = nativeDescriptor()
  assert.equal(Object.hasOwn(before, 'value'), false)
  assert.equal(typeof before.get, 'function')
  assert.equal(current(), true)
  assert.deepEqual(nativeDescriptor(), before)
  assert.equal(current(), true)
  assert.deepEqual(nativeDescriptor(), before)
})

test('equipment selection defaults refuse unknown Buffer accessors before invoking them and recover after exact repair', () => {
  const before = nativeDescriptor()
  let gets = 0,
    sets = 0
  try {
    Object.defineProperty(globalThis, 'Buffer', {
      get() {
        gets++
        throw Error('unknown Buffer getter')
      },
      set() {
        sets++
      },
      enumerable: before.enumerable,
      configurable: true,
    })
    assert.equal(current(), false)
    assert.deepEqual([gets, sets], [0, 0])
  } finally {
    Object.defineProperty(globalThis, 'Buffer', before)
  }
  assert.equal(current(), true)
  assert.deepEqual(nativeDescriptor(), before)
})

test('equipment selection defaults pin Buffer descriptor kind setter and attributes independently of its value', () => {
  const before = nativeDescriptor(),
    native = Buffer
  let gets = 0
  try {
    Object.defineProperty(globalThis, 'Buffer', {
      value: native,
      writable: true,
      enumerable: before.enumerable,
      configurable: true,
    })
    assert.equal(current(), false, 'the same Buffer constructor does not replace the captured accessor kind')
    Object.defineProperty(globalThis, 'Buffer', { ...before, set() {} })
    assert.equal(current(), false, 'unknown setter differs')
    Object.defineProperty(globalThis, 'Buffer', { ...before, enumerable: !before.enumerable })
    assert.equal(current(), false, 'attributes remain exact')
    Object.defineProperty(globalThis, 'Buffer', {
      ...before,
      get() {
        gets++
        return native
      },
    })
    assert.equal(current(), false, 'same-value getter is still unknown')
    assert.equal(gets, 0)
  } finally {
    Object.defineProperty(globalThis, 'Buffer', before)
  }
  assert.equal(current(), true)
  assert.deepEqual(nativeDescriptor(), before)
})

test('equipment selection defaults refuse generated-array constructor and species callbacks before pure census use', () => {
  const constructor = Object.getOwnPropertyDescriptor(Array.prototype, 'constructor')!,
    species = Object.getOwnPropertyDescriptor(Array, Symbol.species)!
  assert.equal(current(), true)
  let constructorCalls = 0,
    speciesCalls = 0,
    beforeFilter = 0,
    consumed = false,
    accepted: boolean | undefined,
    ordinary: number[] | undefined
  try {
    Object.defineProperty(Array.prototype, 'constructor', {
      get() {
        constructorCalls++
        return Array
      },
      enumerable: constructor.enumerable,
      configurable: constructor.configurable,
    })
    accepted = current()
  } finally {
    Object.defineProperty(Array.prototype, 'constructor', constructor)
  }
  assert.equal(accepted, false)
  assert.equal(constructorCalls, 0)
  assert.equal(current(), true)
  try {
    Object.defineProperty(Array, Symbol.species, {
      get() {
        speciesCalls++
        return Array
      },
      enumerable: species.enumerable,
      configurable: species.configurable,
    })
    accepted = current()
    beforeFilter = speciesCalls
    // Native filter really consumes this dispatch; legacy callback behavior is
    // not replaced by the metadata refusal or a synthetic array implementation.
    ordinary = [1].filter(() => true)
    consumed = speciesCalls > beforeFilter
  } finally {
    Object.defineProperty(Array, Symbol.species, species)
  }
  assert.equal(beforeFilter, 0, 'metadata refuses before invoking the unknown species getter')
  assert.deepEqual(ordinary, [1])
  assert.equal(consumed, true)
  assert.equal(accepted, false)
  assert.equal(current(), true)
  assert.deepEqual(Object.getOwnPropertyDescriptor(Array.prototype, 'constructor'), constructor)
  assert.deepEqual(Object.getOwnPropertyDescriptor(Array, Symbol.species), species)
})
