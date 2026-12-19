// SPDX-License-Identifier: GPL-3.0-or-later
// Owned byte/host fixtures, plus the real pure native handle-generation pool.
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
      contents: `export * from './server/authority/OriginalNotificationReferences';
    export {OriginalObjectPool} from '@openarcanum/original-formats/maps/OriginalObjectPool';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-notification-references.ts',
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
const LIVE = Object.freeze({ low: 10, high: 20 }),
  ZERO = Object.freeze({ low: 0, high: 0 }),
  RECOVERED = Object.freeze({ low: 50, high: 60 })
interface WordPair {
  readonly low: number
  readonly high: number
}
function rawId() {
  const value = Buffer.alloc(24, 0xab)
  value.writeInt16LE(2)
  return value
}
function reference(currentHandle: WordPair = LIVE, location: WordPair = ZERO, mapId = 7) {
  return { currentHandle, saved: { rawObjectId: rawId().toString('hex'), location, mapId, reservedTail: '78563412' } }
}
function captureHost(events: string[], overrides: Record<string, unknown> = {}) {
  return {
    flags() {
      events.push('flags')
      return 0
    },
    objectId() {
      events.push('id')
      return rawId()
    },
    isStatic() {
      events.push('static')
      return false
    },
    location() {
      events.push('location')
      return { low: 4, high: 5 }
    },
    currentMap() {
      events.push('map')
      return 7
    },
    ...overrides,
  }
}
function validationHost(events: string[], overrides: Record<string, unknown> = {}) {
  return {
    clearingObjects() {
      events.push('clearing')
      return false
    },
    isValidHandle() {
      events.push('valid')
      return true
    },
    flags() {
      events.push('flags')
      return 0
    },
    currentMap() {
      events.push('map')
      return 7
    },
    warmupLocation(point: unknown, mask: number) {
      events.push('warmup')
      assert.deepEqual(point, { low: 4, high: 5 })
      assert.equal(mask, 0x3ffff)
    },
    lookup(raw: Uint8Array) {
      events.push('lookup')
      assert.equal(Buffer.from(raw).toString('hex'), rawId().toString('hex'))
      return RECOVERED
    },
    ...overrides,
  }
}

test('live capture copies all raw ID bytes, zeros mobile LOCATION, and snapshots current map without reading pose', () => {
  const previous = Buffer.alloc(40, 0xcd),
    before = Buffer.from(previous),
    events: string[] = [],
    id = rawId()
  const result = api.captureOriginalNotificationReference(
    LIVE,
    previous,
    captureHost(events, {
      objectId() {
        events.push('id')
        return id
      },
    }),
  )
  assert.deepEqual(events, ['flags', 'id', 'static', 'map'])
  assert.deepEqual(previous, before)
  assert.equal(result.saved.rawObjectId, id.toString('hex'))
  assert.deepEqual(result.saved.location, ZERO)
  assert.equal(result.saved.mapId, 7)
  assert.equal(result.saved.reservedTail, 'cdcdcdcd')
  id.fill(0)
  previous.fill(0)
  assert.equal(result.saved.rawObjectId, rawId().toString('hex'))
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Object.isFrozen(result.saved), true)
  assert.equal(Object.isFrozen(result.currentHandle), true)
})
test('static capture retains LOCATION separately from map and ObjectID union bytes', () => {
  const events: string[] = [],
    result = api.captureOriginalNotificationReference(
      LIVE,
      Buffer.alloc(40, 0xcd),
      captureHost(events, {
        isStatic() {
          events.push('static')
          return true
        },
      }),
    )
  assert.deepEqual(events, ['flags', 'id', 'static', 'location', 'map'])
  assert.deepEqual(result.saved.location, { low: 4, high: 5 })
  assert.equal(result.saved.mapId, 7)
})
test('null and Destroyed captures preserve unwritten ObjectID padding and native reserved tail', () => {
  for (const destroyed of [false, true]) {
    const previous = Buffer.alloc(40, 0xcd),
      expected = Buffer.from(previous),
      events: string[] = []
    expected.writeInt16LE(0)
    expected.fill(0, 24, 36)
    if (destroyed) expected.writeUInt32LE(0xbeefbeef, 8)
    const result = api.captureOriginalNotificationReference(
      destroyed ? LIVE : ZERO,
      previous,
      captureHost(events, {
        flags() {
          events.push('flags')
          return 1
        },
      }),
    )
    assert.equal(result.saved.rawObjectId, expected.subarray(0, 24).toString('hex'))
    assert.deepEqual(result.saved.location, ZERO)
    assert.equal(result.saved.mapId, 0)
    assert.equal(result.saved.reservedTail, 'cdcdcdcd')
    assert.deepEqual(events, destroyed ? ['flags'] : [])
  }
})
test('pending recapture uses the current static pose/map and preserves old slot bytes on null or Destroyed', () => {
  const input = reference(LIVE, { low: 100, high: 200 }, 999),
    events: string[] = []
  const live = api.recaptureOriginalNotificationReference(
    input,
    captureHost(events, {
      isStatic() {
        events.push('static')
        return true
      },
    }),
  )
  assert.deepEqual(live.saved.location, { low: 4, high: 5 })
  assert.equal(live.saved.mapId, 7)
  assert.equal(live.saved.reservedTail, input.saved.reservedTail)
  assert.deepEqual(input.saved.location, { low: 100, high: 200 })
  for (const destroyed of [false, true]) {
    const before = reference(destroyed ? LIVE : ZERO),
      expected = Buffer.from(before.saved.rawObjectId, 'hex')
    expected.writeInt16LE(0)
    if (destroyed) expected.writeUInt32LE(0xbeefbeef, 8)
    const copied = api.recaptureOriginalNotificationReference(
      before,
      captureHost([], {
        flags() {
          return 1
        },
      }),
    )
    assert.equal(copied.saved.rawObjectId, expected.toString('hex'))
    assert.equal(copied.saved.reservedTail, before.saved.reservedTail)
    assert.deepEqual(copied.saved.location, ZERO)
    assert.equal(copied.saved.mapId, 0)
  }
})
test('saved-null clears current handle without validation, map checks, lookup or flags', () => {
  const row = reference(),
    raw = rawId()
  raw.writeInt16LE(0)
  row.saved.rawObjectId = raw.toString('hex')
  const events: string[] = [],
    result = api.validateOriginalNotificationReference(row, validationHost(events))
  assert.equal(result.valid, true)
  assert.equal(result.reason, 'saved-null')
  assert.deepEqual(result.reference.currentHandle, ZERO)
  assert.deepEqual(events, [])
  assert.deepEqual(row.currentHandle, LIVE)
  assert.equal(result.reference.saved.rawObjectId, raw.toString('hex'))
})
test('normal zero-current nonnull-saved slot succeeds without recovery; force explicitly enters recovery', () => {
  const events: string[] = [],
    row = reference(ZERO),
    host = validationHost(events)
  const normal = api.validateOriginalNotificationReference(row, host)
  assert.equal(normal.valid, true)
  assert.equal(normal.reason, 'zero-handle-skipped')
  assert.deepEqual(events, [])
  const forced = api.validateOriginalNotificationReference(row, host, { force: true })
  assert.equal(forced.valid, true)
  assert.deepEqual(forced.reference.currentHandle, RECOVERED)
  assert.deepEqual(events, ['clearing', 'lookup', 'flags'])
})
test('valid current handle uses native generation validity without saved-ID equality or static-map recovery', () => {
  const events: string[] = [],
    row = reference(LIVE, { low: 4, high: 5 }, 999)
  const result = api.validateOriginalNotificationReference(row, validationHost(events))
  assert.equal(result.valid, true)
  assert.equal(result.reason, 'accepted')
  assert.deepEqual(events, ['clearing', 'valid', 'flags'])
})
test('map-clearing gate consumes validation before handle validity or recovery', () => {
  const events: string[] = [],
    result = api.validateOriginalNotificationReference(
      reference(),
      validationHost(events, {
        clearingObjects() {
          events.push('clearing')
          return true
        },
      }),
    )
  assert.equal(result.valid, false)
  assert.equal(result.reason, 'map-clearing')
  assert.deepEqual(result.reference.currentHandle, LIVE)
  assert.deepEqual(events, ['clearing'])
})
test('stale mobile recovery ignores saved map, then checks Destroyed on recovered allocation; Off is allowed', () => {
  for (const flags of [0, 2, 1, 3]) {
    const events: string[] = [],
      result = api.validateOriginalNotificationReference(
        reference(LIVE, ZERO, 999),
        validationHost(events, {
          isValidHandle() {
            events.push('valid')
            return false
          },
          flags(value: unknown) {
            events.push('flags')
            assert.deepEqual(value, RECOVERED)
            return flags
          },
        }),
      )
    assert.deepEqual(events, ['clearing', 'valid', 'lookup', 'flags'])
    assert.equal(result.valid, !(flags & 1))
    assert.deepEqual(result.reference.currentHandle, RECOVERED)
    assert.equal(result.reason, flags & 1 ? 'destroyed' : 'accepted')
  }
})
test('static recovery requires current-map equality and completes warmup before exact raw-ID lookup', () => {
  const row = reference(LIVE, { low: 4, high: 5 }),
    events: string[] = []
  const result = api.validateOriginalNotificationReference(
    row,
    validationHost(events, {
      isValidHandle() {
        events.push('valid')
        return false
      },
    }),
  )
  assert.equal(result.valid, true)
  assert.deepEqual(events, ['clearing', 'valid', 'map', 'warmup', 'lookup', 'flags'])
  const mismatch: string[] = [],
    rejected = api.validateOriginalNotificationReference(
      row,
      validationHost(mismatch, {
        isValidHandle() {
          mismatch.push('valid')
          return false
        },
        currentMap() {
          mismatch.push('map')
          return 99
        },
      }),
    )
  assert.equal(rejected.valid, false)
  assert.equal(rejected.reason, 'recovery-failed')
  assert.deepEqual(rejected.reference.currentHandle, ZERO)
  assert.deepEqual(mismatch, ['clearing', 'valid', 'map'])
})
test('failed recovery clears current handle; host faults remain faults rather than unresolved targets', () => {
  const events: string[] = [],
    host = validationHost(events, {
      isValidHandle() {
        return false
      },
      lookup() {
        events.push('lookup')
        return null
      },
    })
  const result = api.validateOriginalNotificationReference(reference(), host)
  assert.equal(result.valid, false)
  assert.deepEqual(result.reference.currentHandle, ZERO)
  assert.deepEqual(events, ['clearing', 'lookup'])
  assert.throws(
    () =>
      api.validateOriginalNotificationReference(reference(), {
        ...host,
        lookup() {
          throw Error('owned resolver fault')
        },
      }),
    /owned resolver fault/,
  )
})
test('real pool retirement and slot reuse require saved-ID recovery rather than reviving the retired generation', () => {
  const pool = new api.OriginalObjectPool({ initialGeneration: 17, maxSlots: 2 }),
    original = pool.allocate()
  pool.release(original)
  const replacement = pool.allocate(),
    events: string[] = []
  assert.equal(pool.isValidHandle(original), false)
  assert.equal(pool.isValidHandle(replacement), true)
  const result = api.validateOriginalNotificationReference(
    reference(original),
    validationHost(events, {
      isValidHandle(value: unknown) {
        events.push('valid')
        return pool.isValidHandle(value)
      },
      lookup() {
        events.push('lookup')
        return replacement
      },
      flags(value: unknown) {
        events.push('flags')
        assert.equal(value === replacement, false)
        assert.deepEqual(value, replacement)
        return 0
      },
    }),
  )
  assert.equal(result.valid, true)
  assert.deepEqual(result.reference.currentHandle, replacement)
  assert.deepEqual(events, ['clearing', 'valid', 'lookup', 'flags'])
})
test('detached codecs reject forged data and async/accessor hosts without invoking accessors', () => {
  let getterCalls = 0
  const accessor = Object.defineProperty({}, 'currentHandle', {
    get() {
      getterCalls++
      return LIVE
    },
    enumerable: true,
  })
  Object.assign(accessor, { saved: reference().saved })
  for (const value of [
    accessor,
    new Proxy(reference(), {}),
    { ...reference(), extra: true },
    { ...reference(), currentHandle: { low: -1, high: 0 } },
    { ...reference(), saved: { ...reference().saved, rawObjectId: 'ab' } },
    { ...reference(), saved: { ...reference().saved, reservedTail: 'ABCDEF00' } },
  ]) {
    assert.throws(() => api.copyOriginalNotificationReference(value), /Original notification reference/)
  }
  assert.equal(getterCalls, 0)
  const host = validationHost([])
  assert.throws(
    () => api.validateOriginalNotificationReference(reference(), { ...host, flags: async () => 0 }),
    /synchronous flags/,
  )
  assert.throws(
    () => api.validateOriginalNotificationReference(reference(), { ...host, flags: () => Promise.resolve(0) }),
    /synchronously/,
  )
  assert.throws(
    () =>
      api.validateOriginalNotificationReference(
        reference(),
        host,
        Object.defineProperty({}, 'force', {
          get() {
            getterCalls++
            return true
          },
        }),
      ),
    /own boolean/,
  )
  assert.equal(getterCalls, 0)
  const shared = new Uint8Array(new SharedArrayBuffer(40))
  assert.throws(() => api.captureOriginalNotificationReference(LIVE, shared, captureHost([])), /shared byte/)
})
