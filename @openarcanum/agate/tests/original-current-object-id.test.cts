// SPDX-License-Identifier: GPL-3.0-or-later
// Owned raw ObjectID/host fixtures. No game files or mutable source records.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalCurrentObjectId';
    export {OriginalObjectPool} from '@openarcanum/original-formats/maps/OriginalObjectPool';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-current-object-id.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const SUBJECT = Object.freeze({ low: 12, high: 34 })
function id(tag = 0, fill = 0xad): Buffer {
  const raw = Buffer.alloc(24, fill)
  raw.writeInt16LE(tag)
  return raw
}
function fixture(initial = id(), overrides: Record<string, unknown> = {}) {
  const events: string[] = [],
    record = Buffer.from(initial),
    writes: string[] = [],
    cached: string[] = [],
    reports: { reason: string; raw: string }[] = []
  const host = {
    isValidHandle() {
      events.push('valid')
      return true
    },
    reverseLookup() {
      events.push('reverse')
      return id(2, 0xb7)
    },
    lockObjectId() {
      events.push('lock')
      return record
    },
    unlock() {
      events.push('unlock')
    },
    writeObjectId(_subject: unknown, raw: Uint8Array) {
      events.push('write')
      writes.push(Buffer.from(raw).toString('hex'))
      Buffer.from(raw).copy(record)
    },
    editor() {
      events.push('editor')
      return false
    },
    typeId() {
      events.push('type')
      return 0
    },
    flags() {
      events.push('flags')
      return 0
    },
    location() {
      events.push('location')
      return { low: 0x87654321, high: 0xfedcba98 }
    },
    temporaryId() {
      events.push('temp')
      return -17
    },
    currentMap() {
      events.push('map')
      return 0xffffffff
    },
    initializeGuid(previous: Uint8Array) {
      events.push('guid')
      const raw = Buffer.from(previous)
      raw.writeInt16LE(2)
      raw.fill(0x5b, 8)
      return raw
    },
    cacheInsert(raw: Uint8Array) {
      events.push('cache')
      cached.push(Buffer.from(raw).toString('hex'))
    },
    writeModified(_subject: unknown, value: number) {
      events.push('modified')
      assert.equal(value, 1)
    },
    isValidObjectId() {
      events.push('validate')
      return true
    },
    report(reason: string, _subject: unknown, raw: Uint8Array) {
      events.push('report:' + reason)
      reports.push({ reason, raw: Buffer.from(raw).toString('hex') })
    },
    ...overrides,
  }
  return { host, events, record, writes, cached, reports }
}
const ERROR = (error: unknown) =>
  !!error && typeof error === 'object' && Reflect.get(error, 'code') === 'UNSUPPORTED_ORIGINAL_CURRENT_OBJECT_ID'

test('the static-domain predicate admits exactly the four native static families', () => {
  assert.deepEqual(
    Array.from({ length: 18 }, (_, type) => api.originalObjectIdStaticDomain(type)),
    Array.from({ length: 18 }, (_, type) => [0, 1, 3, 17].includes(type)),
  )
  for (const type of [-1, 18, 2.5, NaN, '0']) assert.throws(() => api.originalObjectIdStaticDomain(type), ERROR)
})
test('positional construction preserves padding and writes original LOCATION, signed TEMP_ID and map words', () => {
  const previous = id(-1),
    before = Buffer.from(previous),
    row = fixture()
  const result = Buffer.from(api.createOriginalPositionalObjectId(previous, SUBJECT, row.host)),
    expected = Buffer.from(previous)
  expected.writeInt16LE(3)
  expected.writeUInt32LE(0x87654321, 8)
  expected.writeUInt32LE(0xfedcba98, 12)
  expected.writeInt32LE(-17, 16)
  expected.writeUInt32LE(0xffffffff, 20)
  assert.deepEqual(result, expected)
  assert.deepEqual(previous, before)
  assert.deepEqual(row.events, ['type', 'flags', 'location', 'temp', 'map'])
})
test('a resident positional request reports then clears only TAG, without consulting pose or map', () => {
  for (const overrides of [
    {
      typeId() {
        return 2
      },
    },
    {
      flags() {
        return 0x2000
      },
    },
  ]) {
    const previous = id(3),
      before = Buffer.from(previous),
      row = fixture(id(), overrides)
    const result = Buffer.from(api.createOriginalPositionalObjectId(previous, SUBJECT, row.host)),
      expected = Buffer.from(previous)
    expected.writeInt16LE(0)
    assert.deepEqual(result, expected)
    assert.deepEqual(previous, before)
    assert.equal(row.reports.length, 1)
    assert.equal(row.reports[0]!.reason, 'resident-positional-id')
    assert.equal(row.reports[0]!.raw, before.toString('hex'))
    assert.equal(row.events.includes('location') || row.events.includes('temp') || row.events.includes('map'), false)
  }
})
test('an existing current ID is copied under lock, unlocked, then validated without initialization or recaching', () => {
  for (const tag of [1, 2, 3, -1, -2]) {
    const row = fixture(id(tag)),
      result = Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, row.host))
    assert.deepEqual(result, row.record)
    assert.equal(result === row.record, false)
    assert.deepEqual(row.events, ['valid', 'lock', 'unlock', 'validate'])
    assert.equal(row.writes.length, 0)
    assert.equal(row.cached.length, 0)
    result.fill(0)
    assert.equal(row.record.readInt16LE(), tag)
  }
})
test('lazy static getter rechecks both native predicates and caches and dirties before unlock and validation', () => {
  const row = fixture(),
    original = Buffer.from(row.record),
    result = Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, row.host))
  assert.equal(result.readInt16LE(), 3)
  assert.deepEqual(result.subarray(2, 8), original.subarray(2, 8))
  assert.equal(result.readUInt32LE(8), 0x87654321)
  assert.equal(result.readInt32LE(16), -17)
  assert.deepEqual(row.events, [
    'valid',
    'lock',
    'editor',
    'type',
    'type',
    'flags',
    'type',
    'flags',
    'location',
    'temp',
    'map',
    'write',
    'cache',
    'modified',
    'unlock',
    'validate',
  ])
  assert.deepEqual(row.writes, [result.toString('hex')])
  assert.deepEqual(row.cached, row.writes)
  assert.deepEqual(row.record, result)
})
test('editor, resident families and Dynamic statics delegate GUID initialization with the original padding', () => {
  const cases: Record<string, unknown>[] = [
    {
      editor() {
        return true
      },
    },
    ...[2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map(type => ({
      typeId() {
        return type
      },
    })),
    {
      flags() {
        return 0x2000
      },
    },
  ]
  for (const overrides of cases) {
    const row = fixture(id(), overrides),
      before = Buffer.from(row.record),
      result = Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, row.host))
    assert.equal(result.readInt16LE(), 2)
    assert.deepEqual(result.subarray(2, 8), before.subarray(2, 8))
    assert.equal(row.events.includes('guid'), true)
    assert.equal(row.events.includes('location'), false)
    assert.deepEqual(row.cached, [result.toString('hex')])
    assert.equal(row.events.at(-2), 'unlock')
    assert.equal(row.events.at(-1), 'validate')
  }
  const editor = fixture(id(), {
    editor() {
      return true
    },
  })
  api.getOriginalCurrentObjectId(SUBJECT, editor.host)
  assert.equal(editor.events.includes('type') || editor.events.includes('flags'), false)
})
test('the positional constructor repeats its static check; a changed second check does not fall back to GUID', () => {
  let flagReads = 0
  const row = fixture(id(), {
      flags() {
        return ++flagReads === 1 ? 0 : 0x2000
      },
    }),
    expected = Buffer.from(row.record)
  const result = Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, row.host))
  assert.deepEqual(result, expected)
  assert.equal(result.readInt16LE(), 0)
  assert.deepEqual(
    row.reports.map(report => report.reason),
    ['resident-positional-id'],
  )
  assert.equal(row.events.includes('guid') || row.events.includes('location'), false)
  assert.deepEqual(row.cached, [result.toString('hex')])
  assert.equal(row.events.includes('modified'), true)
})
test('invalid-handle reverse lookup bypasses record locking and all ID validation, preserving unknown tags', () => {
  const raw = id(1234),
    row = fixture(id(), {
      isValidHandle() {
        row.events.push('valid')
        return false
      },
      reverseLookup() {
        row.events.push('reverse')
        return raw
      },
    })
  const result = Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, row.host))
  assert.deepEqual(result, raw)
  assert.deepEqual(row.events, ['valid', 'reverse'])
  raw.fill(0)
  assert.equal(result.readInt16LE(), 1234)
})
test('invalid current ID reporting clears only the detached result tag after unlock, leaving live bytes untouched', () => {
  const original = id(1234),
    row = fixture(original, {
      isValidObjectId() {
        row.events.push('validate')
        return false
      },
    })
  const result = Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, row.host)),
    expected = Buffer.from(original)
  expected.writeInt16LE(0)
  assert.deepEqual(result, expected)
  assert.deepEqual(row.record, original)
  assert.deepEqual(row.events, ['valid', 'lock', 'unlock', 'validate', 'report:invalid-object-id'])
  assert.equal(row.reports[0]!.raw, original.toString('hex'))
  assert.equal(row.cached.length, 0)
})
test('an initialized but invalid ID was already written, cached and dirtied before the returned tag is cleared', () => {
  const row = fixture(id(), {
    editor() {
      return true
    },
    isValidObjectId() {
      row.events.push('validate')
      return false
    },
  })
  const result = Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, row.host))
  assert.equal(result.readInt16LE(), 0)
  assert.equal(row.record.readInt16LE(), 2)
  assert.deepEqual(result.subarray(2), row.record.subarray(2))
  assert.equal(row.cached[0], row.record.toString('hex'))
  assert.equal(row.events.indexOf('modified') < row.events.indexOf('unlock'), true)
  assert.equal(row.events.at(-1), 'report:invalid-object-id')
})
test('a cache delegate failure releases the acquired lock without inventing rollback or later dirty/validation effects', () => {
  const failure = Error('owned cache failure'),
    row = fixture(id(), {
      cacheInsert() {
        row.events.push('cache')
        throw failure
      },
    })
  assert.throws(
    () => api.getOriginalCurrentObjectId(SUBJECT, row.host),
    error => error === failure,
  )
  assert.equal(row.record.readInt16LE(), 3)
  assert.equal(row.events.at(-1), 'unlock')
  assert.equal(row.events.includes('modified') || row.events.includes('validate'), false)
})
test('real pool retirement takes reverse lookup rather than reading a replacement allocation in the reused slot', () => {
  const pool = new api.OriginalObjectPool({ initialGeneration: 11, maxSlots: 2 }),
    old = pool.allocate()
  pool.release(old)
  const replacement = pool.allocate()
  assert.equal(pool.isValidHandle(old), false)
  assert.equal(pool.isValidHandle(replacement), true)
  const row = fixture(id(2), {
    isValidHandle(subject: unknown) {
      row.events.push('valid')
      return pool.isValidHandle(subject)
    },
  })
  const result = Buffer.from(api.getOriginalCurrentObjectId(old, row.host))
  assert.deepEqual(row.events, ['valid', 'reverse'])
  assert.equal(result[8], 0xb7)
})
test('host effects receive detached bytes so delegate mutation cannot rewrite later cached or returned values', () => {
  const row = fixture(id(), {
    writeObjectId(_subject: unknown, raw: Uint8Array) {
      row.events.push('write')
      Buffer.from(raw).copy(row.record)
      raw.fill(0)
    },
    cacheInsert(raw: Uint8Array) {
      row.events.push('cache')
      row.cached.push(Buffer.from(raw).toString('hex'))
      raw.fill(0)
    },
    isValidObjectId(raw: Uint8Array) {
      row.events.push('validate')
      raw.fill(0)
      return true
    },
  })
  const result = Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, row.host))
  assert.equal(result.readInt16LE(), 3)
  assert.equal(row.record.readInt16LE(), 3)
  assert.equal(row.cached[0], result.toString('hex'))
})
test('raw byte admission accepts exact Uint8Array views and rejects alternate arrays, shared memory and proxies', () => {
  const backing = Buffer.alloc(40, 0x7c),
    view = backing.subarray(8, 32),
    row = fixture()
  const result = Buffer.from(api.createOriginalPositionalObjectId(view, SUBJECT, row.host))
  assert.deepEqual(result.subarray(2, 8), Buffer.alloc(6, 0x7c))
  assert.deepEqual(backing, Buffer.alloc(40, 0x7c))
  let reads = 0
  const proxy = new Proxy(id(), {
    get() {
      reads++
      throw Error('unexpected byte proxy read')
    },
  })
  for (const value of [
    new Uint16Array(12),
    new Uint8ClampedArray(24),
    new DataView(new ArrayBuffer(24)),
    new Uint8Array(new SharedArrayBuffer(24)),
    proxy,
    id().subarray(1),
  ]) {
    assert.throws(() => api.createOriginalPositionalObjectId(value, SUBJECT, row.host), ERROR)
  }
  assert.equal(reads, 0)
})
test('host and word admission rejects accessors and asynchronous results without invoking their getters', () => {
  let getterCalls = 0
  const row = fixture(),
    accessor = { ...row.host }
  Object.defineProperty(accessor, 'editor', {
    get() {
      getterCalls++
      return () => false
    },
    enumerable: true,
  })
  assert.throws(() => api.getOriginalCurrentObjectId(SUBJECT, accessor), ERROR)
  assert.deepEqual(row.events, [])
  assert.equal(getterCalls, 0)
  assert.throws(
    () =>
      api.getOriginalCurrentObjectId(
        new Proxy(SUBJECT, {
          get() {
            getterCalls++
            throw Error('trap')
          },
        }),
        row.host,
      ),
    ERROR,
  )
  assert.throws(() => api.getOriginalCurrentObjectId(SUBJECT, { ...row.host, editor: async () => false }), ERROR)
  const thenable = Object.defineProperty({}, 'then', {
    get() {
      getterCalls++
      throw Error('then trap')
    },
  })
  assert.throws(
    () =>
      api.getOriginalCurrentObjectId(SUBJECT, {
        ...row.host,
        isValidHandle() {
          return thenable
        },
      }),
    ERROR,
  )
  assert.equal(getterCalls, 0)
  const asyncResult = fixture(id(), {
    initializeGuid() {
      return Promise.resolve(id(2))
    },
    editor() {
      return true
    },
  })
  assert.throws(() => api.getOriginalCurrentObjectId(SUBJECT, asyncResult.host), ERROR)
  assert.equal(asyncResult.events.at(-1), 'unlock')
})
test('malformed locked data, GUID padding and TEMP_ID fail explicitly with the acquired lock released', () => {
  const cases = [
    {
      lockObjectId() {
        return new Uint16Array(12)
      },
    },
    {
      editor() {
        return true
      },
      initializeGuid() {
        return id(2, 0xff)
      },
    },
    {
      temporaryId() {
        return 0x80000000
      },
    },
    {
      location() {
        return { low: -1, high: 0 }
      },
    },
    {
      currentMap() {
        return -1
      },
    },
  ]
  for (const overrides of cases) {
    const row = fixture(id(), overrides)
    assert.throws(() => api.getOriginalCurrentObjectId(SUBJECT, row.host), ERROR)
    assert.equal(row.events.at(-1), 'unlock')
    assert.equal(row.events.includes('write') || row.events.includes('cache') || row.events.includes('validate'), false)
  }
})
test('same-host recursion is rejected before delegate reentry and its guard is released after success or fault', () => {
  let entered = 0
  const row = fixture(id(), {
    location() {
      entered++
      assert.throws(() => api.getOriginalCurrentObjectId(SUBJECT, row.host), /nonreentrant/)
      assert.throws(() => api.createOriginalPositionalObjectId(id(), SUBJECT, row.host), /nonreentrant/)
      return { low: 4, high: 5 }
    },
  })
  assert.equal(Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, row.host)).readInt16LE(), 3)
  assert.equal(entered, 1)
  assert.equal(Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, row.host)).readInt16LE(), 3)
  let first = true
  const fault = fixture(id(1), {
    isValidHandle() {
      if (first) {
        first = false
        return api.getOriginalCurrentObjectId(SUBJECT, fault.host)
      }
      return true
    },
  })
  assert.throws(() => api.getOriginalCurrentObjectId(SUBJECT, fault.host), /nonreentrant/)
  assert.equal(Buffer.from(api.getOriginalCurrentObjectId(SUBJECT, fault.host)).readInt16LE(), 1)
})

module.exports = {}
