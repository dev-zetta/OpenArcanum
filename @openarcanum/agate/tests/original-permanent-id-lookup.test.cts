// SPDX-License-Identifier: GPL-3.0-or-later
// Independent owned raw24/opaque-query fixtures; no world census or game assets.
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
      contents: "export * from './server/authority/OriginalPermanentIdLookup';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-permanent-id-lookup.ts',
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
interface Handle {
  readonly low: number
  readonly high: number
}
const A: Handle = Object.freeze({ low: 11, high: 12 }),
  B: Handle = Object.freeze({ low: 21, high: 22 })
function rawId(tag = 3): Buffer {
  const raw = Buffer.alloc(24, 0xad)
  raw.writeInt16LE(tag)
  raw.writeUInt32LE(0x87654321, 8)
  raw.writeUInt32LE(0xfedcba98, 12)
  raw.writeInt32LE(-17, 16)
  raw.writeUInt32LE(0xffffffff, 20)
  return raw
}
function fixture(overrides: Record<string, unknown> = {}) {
  const events: string[] = [],
    query = Object.freeze({ ownedQuery: true }),
    input = rawId(),
    keys: string[] = [],
    reports: string[] = []
  let cached: Handle | null = null,
    reads = 0,
    cleanups = 0
  const host = {
    cacheLookup(raw: Uint8Array) {
      events.push(`cache:${++reads}`)
      keys.push(Buffer.from(raw).toString('hex'))
      return cached
    },
    isValidHandle() {
      events.push('valid')
      return true
    },
    editor() {
      events.push('editor')
      return false
    },
    currentMap() {
      events.push('map')
      return 0xffffffff
    },
    queryLocation(point: unknown, mask: number) {
      events.push('query')
      assert.deepEqual(point, { low: 0x87654321, high: 0xfedcba98 })
      assert.equal(mask, 0x2000b)
      return query
    },
    acquiredSectorCount(value: unknown) {
      assert.equal(value === query, true)
      events.push('count')
      return 1
    },
    handles(value: unknown) {
      assert.equal(value === query, true)
      events.push('handles')
      return [A, B]
    },
    readTemporaryId(subject: Handle) {
      events.push(`temp:${subject.low}`)
      return subject.low === B.low ? -17 : 4
    },
    cacheInsert(raw: Uint8Array, subject: Handle) {
      events.push(`insert:${subject.low}`)
      keys.push(Buffer.from(raw).toString('hex'))
      cached = subject
    },
    cleanupQuery(value: unknown) {
      assert.equal(value === query, true)
      events.push('cleanup')
      cleanups++
    },
    report(reason: string, raw: Uint8Array) {
      events.push(`report:${reason}`)
      keys.push(Buffer.from(raw).toString('hex'))
      reports.push(reason)
    },
    ...overrides,
  }
  return {
    host,
    input,
    events,
    keys,
    reports,
    query,
    cleanupCount: () => cleanups,
    setCached(value: Handle | null) {
      cached = value
    },
  }
}
const ERROR = (error: unknown) =>
  !!error && typeof error === 'object' && Reflect.get(error, 'code') === 'UNSUPPORTED_ORIGINAL_PERMANENT_ID_LOOKUP'

test('a valid global GUID cache hit returns before editor, map or positional-query gates', () => {
  const row = fixture({
    editor() {
      throw Error('must not inspect editor')
    },
    currentMap() {
      throw Error('different current map')
    },
  })
  row.setCached(B)
  const result = api.lookupOriginalPermanentId(rawId(2), row.host)
  assert.deepEqual(result, B)
  assert.equal(result === B, false)
  assert.equal(Object.isFrozen(result), true)
  assert.deepEqual(row.events, ['cache:1', 'valid'])
  assert.equal(row.cleanupCount(), 0)
})
test('a stale nonpositional cache hit returns null without invoking positional gates', () => {
  const row = fixture({
    isValidHandle() {
      row.events.push('valid')
      return false
    },
  })
  row.setCached(A)
  assert.equal(api.lookupOriginalPermanentId(rawId(2), row.host), null)
  assert.deepEqual(row.events, ['cache:1', 'valid'])
  assert.equal(row.cleanupCount(), 0)
})
test('only a positional cache miss reaches editor and exact unsigned native map checks', () => {
  for (const tag of [0, 1, 2, -1, 1234]) {
    const row = fixture()
    assert.equal(api.lookupOriginalPermanentId(rawId(tag), row.host), null)
    assert.deepEqual(row.events, ['cache:1'])
  }
  const editor = fixture({
    editor() {
      editor.events.push('editor')
      return true
    },
  })
  assert.equal(api.lookupOriginalPermanentId(editor.input, editor.host), null)
  assert.deepEqual(editor.events, ['cache:1', 'editor'])
  const wrongMap = fixture({
    currentMap() {
      wrongMap.events.push('map')
      return 7
    },
  })
  assert.equal(api.lookupOriginalPermanentId(wrongMap.input, wrongMap.host), null)
  assert.deepEqual(wrongMap.events, ['cache:1', 'editor', 'map'])
})
test('positional recovery preserves raw24 padding, LOCATION axes and signed TEMP_ID through insert, cleanup and relookup', () => {
  const row = fixture(),
    before = Buffer.from(row.input),
    result = api.lookupOriginalPermanentId(row.input, row.host)
  assert.deepEqual(result, B)
  assert.deepEqual(row.input, before)
  assert.deepEqual(row.events, [
    'cache:1',
    'editor',
    'map',
    'query',
    'count',
    'handles',
    'temp:11',
    'temp:21',
    'insert:21',
    'cleanup',
    'cache:2',
  ])
  assert.deepEqual(row.keys, [before.toString('hex'), before.toString('hex'), before.toString('hex')])
  assert.equal(row.cleanupCount(), 1)
})
test('two equal TEMP_ID matches choose the first query handle and never examine the second', () => {
  const row = fixture({
    readTemporaryId(subject: Handle) {
      row.events.push(`temp:${subject.low}`)
      return -17
    },
  })
  assert.deepEqual(api.lookupOriginalPermanentId(row.input, row.host), A)
  assert.equal(row.events.includes('temp:21'), false)
  assert.equal(row.events.includes('insert:11'), true)
  assert.equal(row.cleanupCount(), 1)
})
test('empty queries and queries with no matching TEMP_ID clean up without cache insertion or relookup', () => {
  for (const empty of [true, false]) {
    const row = fixture({
      ...(empty
        ? {
            handles() {
              row.events.push('handles')
              return []
            },
          }
        : {}),
      readTemporaryId(subject: Handle) {
        row.events.push(`temp:${subject.low}`)
        return 5
      },
    })
    assert.equal(api.lookupOriginalPermanentId(row.input, row.host), null)
    assert.equal(row.events.at(-1), 'cleanup')
    assert.equal(
      row.events.some(event => event.startsWith('insert:') || event === 'cache:2'),
      false,
    )
    assert.equal(row.cleanupCount(), 1)
    assert.deepEqual(row.reports, [])
  }
})
test('unexpected acquired-sector counts report before cleanup and never enumerate the query', () => {
  for (const count of [0, 2, -1]) {
    const row = fixture({
      acquiredSectorCount() {
        row.events.push('count')
        return count
      },
    })
    assert.equal(api.lookupOriginalPermanentId(row.input, row.host), null)
    assert.deepEqual(row.events.slice(-3), ['count', 'report:unexpected-sector-count', 'cleanup'])
    assert.equal(row.events.includes('handles'), false)
    assert.equal(row.cleanupCount(), 1)
  }
})
test('cleanup precedes the second cache lookup, which returns directly without another validity check', () => {
  let reads = 0,
    cleaned = false
  const row = fixture({
    cacheLookup() {
      row.events.push(`cache:${++reads}`)
      if (reads === 2) assert.equal(cleaned, true)
      return reads === 1 ? null : A
    },
    cleanupQuery() {
      row.events.push('cleanup')
      cleaned = true
    },
    isValidHandle() {
      throw Error('second lookup must not validate')
    },
  })
  assert.deepEqual(api.lookupOriginalPermanentId(row.input, row.host), A)
  assert.deepEqual(row.events.slice(-3), ['insert:21', 'cleanup', 'cache:2'])
})
test('a late cache miss reports only after cleanup and does not rerun the query or TEMP_ID scan', () => {
  let reads = 0
  const row = fixture({
    cacheLookup() {
      row.events.push(`cache:${++reads}`)
      return null
    },
  })
  assert.equal(api.lookupOriginalPermanentId(row.input, row.host), null)
  assert.deepEqual(row.events.slice(-3), ['cleanup', 'cache:2', 'report:missing-reinserted-cache-entry'])
  assert.equal(row.cleanupCount(), 1)
  assert.equal(row.events.filter(event => event === 'query').length, 1)
})
test('cache hits do not add a nonzero-handle gate or semantic ObjectID parser before native validity', () => {
  const row = fixture()
  row.setCached({ low: 0, high: 0 })
  assert.deepEqual(api.lookupOriginalPermanentId(rawId(1234), row.host), { low: 0, high: 0 })
  assert.deepEqual(row.events, ['cache:1', 'valid'])
})
test('host mutation cannot replace captured raw bytes or the already materialized query-handle order', () => {
  const list = [{ ...A }, { ...B }],
    row = fixture({
      handles() {
        row.events.push('handles')
        return list
      },
      cacheLookup(raw: Uint8Array) {
        row.events.push('cache')
        row.keys.push(Buffer.from(raw).toString('hex'))
        raw.fill(0)
        row.input.fill(0)
        return row.events.filter(event => event === 'cache').length === 1 ? null : B
      },
      readTemporaryId(subject: Handle) {
        row.events.push(`temp:${subject.low}`)
        list.reverse()
        list[0]!.low = 99
        return subject.low === B.low ? -17 : 4
      },
    })
  const original = rawId().toString('hex')
  assert.deepEqual(api.lookupOriginalPermanentId(row.input, row.host), B)
  assert.deepEqual(row.keys, [original, original, original])
  assert.equal(row.events.includes('temp:21'), true)
})
test('malformed raw bytes, incomplete/accessor hosts and asynchronous delegates reject without invoking getters', () => {
  const row = fixture()
  let getters = 0
  for (const raw of [
    Buffer.alloc(23),
    new Uint16Array(12),
    new Proxy(Buffer.alloc(24), {
      get() {
        getters++
        throw Error('proxy trap')
      },
    }),
  ]) {
    assert.throws(() => api.lookupOriginalPermanentId(raw, row.host), ERROR)
  }
  assert.throws(() => api.lookupOriginalPermanentId(row.input, { ...row.host, cacheLookup: undefined }), ERROR)
  assert.throws(() => api.lookupOriginalPermanentId(row.input, { ...row.host, cacheLookup: async () => null }), ERROR)
  const accessor = { ...row.host }
  Object.defineProperty(accessor, 'cacheLookup', {
    get() {
      getters++
      return () => null
    },
  })
  assert.throws(() => api.lookupOriginalPermanentId(row.input, accessor), ERROR)
  assert.throws(
    () => api.lookupOriginalPermanentId(row.input, { ...row.host, cacheLookup: () => Promise.resolve(null) }),
    ERROR,
  )
  assert.equal(getters, 0)
  assert.deepEqual(row.events, [])
})
test('modern failures after acquisition clean up once, retaining the original error object', () => {
  for (const stage of ['handles', 'temporary', 'insert', 'report'] as const) {
    const fault = Error(`owned ${stage} fault`),
      row = fixture(
        stage === 'handles'
          ? {
              handles() {
                throw fault
              },
            }
          : stage === 'temporary'
            ? {
                readTemporaryId() {
                  throw fault
                },
              }
            : stage === 'insert'
              ? {
                  cacheInsert() {
                    throw fault
                  },
                }
              : {
                  acquiredSectorCount() {
                    return 2
                  },
                  report() {
                    throw fault
                  },
                },
      )
    assert.throws(
      () => api.lookupOriginalPermanentId(row.input, row.host),
      (error: unknown) => error === fault,
    )
    assert.equal(row.cleanupCount(), 1)
    assert.equal(row.events.at(-1), 'cleanup')
  }
})
test('an asynchronous query reader faults and cleans the acquired query without accepting its result', () => {
  const row = fixture({ handles: () => Promise.resolve([A]) })
  assert.throws(() => api.lookupOriginalPermanentId(row.input, row.host), ERROR)
  assert.equal(row.cleanupCount(), 1)
  assert.equal(row.events.at(-1), 'cleanup')
})
test('cleanup faults are not retried; dual faults retain both failures and block relookup', () => {
  const cleanupFault = Error('owned cleanup fault')
  let attempts = 0
  const row = fixture({
    cleanupQuery() {
      attempts++
      throw cleanupFault
    },
  })
  assert.throws(
    () => api.lookupOriginalPermanentId(row.input, row.host),
    (error: unknown) => error === cleanupFault,
  )
  assert.equal(attempts, 1)
  assert.equal(row.events.includes('cache:2'), false)
  const original = Error('owned TEMP_ID fault'),
    both = fixture({
      readTemporaryId() {
        throw original
      },
      cleanupQuery() {
        attempts++
        throw cleanupFault
      },
    })
  assert.throws(
    () => api.lookupOriginalPermanentId(both.input, both.host),
    (error: unknown) => {
      assert.equal(error instanceof AggregateError, true)
      assert.equal((error as AggregateError).cause === original, true)
      assert.equal((error as AggregateError).errors[0] === original, true)
      assert.equal((error as AggregateError).errors[1] === cleanupFault, true)
      return true
    },
  )
  assert.equal(attempts, 2)
})
test('a malformed query snapshot faults before TEMP_ID reads and host reentry is rejected', () => {
  const row = fixture({
    handles() {
      return [A, , B]
    },
  })
  assert.throws(() => api.lookupOriginalPermanentId(row.input, row.host), ERROR)
  assert.equal(row.cleanupCount(), 1)
  assert.equal(
    row.events.some(event => event.startsWith('temp:')),
    false,
  )
  const recursive = fixture({
    cacheLookup() {
      return api.lookupOriginalPermanentId(rawId(), recursive.host)
    },
  })
  assert.throws(() => api.lookupOriginalPermanentId(recursive.input, recursive.host), ERROR)
})
