// SPDX-License-Identifier: GPL-3.0-or-later
// Actual private data journal only. Owned structural rows and draft keys below
// grant no Source, Equipment, allocation, transaction or execution authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export {default as AuthorityItemSpatialOperations} from './server/authority/AuthorityItemSpatialOperations';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-spatial-journal.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function data() {
  const draft = {} as import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft,
    map = {},
    actor = {}
  const state = {
    map,
    location: [12, 14],
    offset: [0, 0],
    parent: 'owned-holder',
    facts: { id: 'owned-item', type: 9, baseFlags: 0x1000, screenOffset: [0, 0], currentArtId: null },
  }
  return {
    journal: new api.AuthorityItemSpatialOperations(),
    draft,
    map,
    actor,
    operation: { kind: 'held-insert', actor, from: state, to: state },
  }
}
test('actual item journal never exposes private draft rows to mutable WeakMap dispatch', () => {
  const f = data(),
    descriptor = Object.getOwnPropertyDescriptor,
    define = Object.defineProperty,
    apply = Reflect.apply,
    get = descriptor(WeakMap.prototype, 'get')!,
    set = descriptor(WeakMap.prototype, 'set')!,
    fakeNonce = {}
  let gets = 0,
    sets = 0,
    observed: any
  try {
    define(WeakMap.prototype, 'get', {
      ...get,
      value: function (this: WeakMap<object, unknown>, key: object) {
        if (key === f.draft) {
          gets++
          return { nonce: fakeNonce, operations: [], unavailable: [] }
        }
        return apply(get.value, this, [key])
      },
    })
    define(WeakMap.prototype, 'set', {
      ...set,
      value: function (this: WeakMap<object, unknown>, key: object, value: unknown) {
        if (key === f.draft) sets++
        return apply(set.value, this, [key, value])
      },
    })
    f.journal.append(f.draft, f.operation)
    observed = f.journal.read(f.draft)
  } finally {
    define(WeakMap.prototype, 'get', get)
    define(WeakMap.prototype, 'set', set)
  }
  assert.equal(gets, 0)
  assert.equal(sets, 0)
  assert.equal(observed.nonce === fakeNonce, false)
  assert.equal(observed.operations.length, 1)
  assert.equal(observed.operations[0].actor === f.actor, true)
  assert.equal(observed.unavailable.length, 0)
  assert.equal(f.journal.read(f.draft).nonce === observed.nonce, true)
})
test('actual item journal append and read do not dispatch private operation arrays to push or iterators', () => {
  const f = data(),
    descriptor = Object.getOwnPropertyDescriptor,
    define = Object.defineProperty,
    apply = Reflect.apply,
    push = descriptor(Array.prototype, 'push')!,
    iterator = descriptor(Array.prototype, Symbol.iterator)!
  let pushes = 0,
    iterations = 0,
    observed: any
  try {
    define(Array.prototype, 'push', {
      ...push,
      value: function (this: unknown[], ...values: unknown[]) {
        const value = values[0] as { kind?: unknown; reason?: unknown } | undefined
        if (
          value &&
          typeof value === 'object' &&
          (value.kind === 'held-insert' || value.reason === 'owned-unavailable')
        ) {
          pushes++
          throw Error('private journal row escaped to push')
        }
        return apply(push.value, this, values)
      },
    })
    define(Array.prototype, Symbol.iterator, {
      ...iterator,
      value: function (this: unknown[]) {
        const first = this[0] as { kind?: unknown; reason?: unknown } | undefined
        if (
          first &&
          typeof first === 'object' &&
          (first.kind === 'held-insert' || first.reason === 'owned-unavailable')
        ) {
          iterations++
          throw Error('private journal row escaped to iterator')
        }
        return apply(iterator.value, this, [])
      },
    })
    f.journal.append(f.draft, f.operation)
    f.journal.unavailable(f.draft, f.actor, 'drop', 'owned-unavailable')
    observed = f.journal.read(f.draft)
  } finally {
    define(Array.prototype, 'push', push)
    define(Array.prototype, Symbol.iterator, iterator)
  }
  assert.equal(pushes, 0)
  assert.equal(iterations, 0)
  assert.equal(observed.operations.length, 1)
  assert.equal(observed.unavailable.length, 1)
  assert.equal(observed.operations[0].actor === f.actor, true)
  assert.equal(observed.unavailable[0].actor === f.actor, true)
})
test('actual item journal returns detached frozen rows without mutable freeze or inherited index publication', () => {
  const f = data(),
    descriptor = Object.getOwnPropertyDescriptor,
    define = Object.defineProperty,
    remove = Reflect.deleteProperty,
    freeze = descriptor(Object, 'freeze')!,
    index = descriptor(Array.prototype, '0')
  f.journal.append(f.draft, f.operation)
  let freezes = 0,
    indexWrites = 0,
    observed: any
  try {
    define(Object, 'freeze', {
      ...freeze,
      value: function (value: unknown) {
        freezes++
        return value
      },
    })
    define(Array.prototype, '0', {
      configurable: true,
      set() {
        indexWrites++
        throw Error('journal copied row reached inherited setter')
      },
    })
    observed = f.journal.read(f.draft)
  } finally {
    define(Object, 'freeze', freeze)
    if (index) define(Array.prototype, '0', index)
    else remove(Array.prototype, '0')
  }
  assert.equal(freezes, 0)
  assert.equal(indexWrites, 0)
  assert.equal(Object.isFrozen(observed), true)
  assert.equal(Object.isFrozen(observed.operations), true)
  assert.equal(Object.isFrozen(observed.unavailable), true)
  assert.equal(Object.isFrozen(observed.operations[0]), true)
  assert.equal(observed.operations[0].actor === f.actor, true)
  assert.equal(Reflect.set(observed.operations, '0', {}), false)
  const next = f.journal.read(f.draft)
  assert.equal(next.operations === observed.operations, false)
  assert.equal(next.operations[0] === observed.operations[0], true)
})
