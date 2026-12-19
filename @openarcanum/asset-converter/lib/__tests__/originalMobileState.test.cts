// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const states: typeof import('../src/maps/OriginalMobileState.cjs') = require('../../dist/src/maps/OriginalMobileState.cjs')
const objects = require('../../dist/src/maps/OriginalObject.cjs') as typeof import('../src/maps/OriginalObject.cjs')
type Options = import('../src/maps/OriginalMobileState.cjs').OriginalMobileStateOptions
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value >>> 0)
  return bytes
}
function oid(kind: number, value = 1, padding = 0) {
  const bytes = Buffer.alloc(24)
  bytes.fill(padding, 2, 8)
  bytes.writeInt16LE(kind)
  if (kind === 2) bytes.fill(value, 8)
  else bytes.writeUInt32LE(value, 8)
  return bytes
}
const a = oid(2, 0x11),
  b = oid(2, 0x22),
  c = oid(2, 0x33)
const guid = (id: Buffer) => {
  const result = objects.decodeOriginalObjectId(id)
  if (result.kind !== 'guid') throw new Error('fixture GUID')
  return result.id
}
// Independent Obj.h layout: Base36 fields / 2 masks, Item23 / 1 mask,
// Generic5 / 1 mask. Fixtures never use production schemas or encoders.
function mobile(id = a, payloads: Buffer[] = [], masks = [0, 0, 0, 0], type = 14, prototype = 15095) {
  const count = masks.reduce((sum, value) => sum + (value >>> 0).toString(2).split('1').length - 1, 0)
  const countBytes = Buffer.alloc(2)
  countBytes.writeUInt16LE(count)
  return Buffer.concat([word(119), oid(1, prototype), id, word(type), countBytes, ...masks.map(word), ...payloads])
}
function difference(id = a, payloads: Buffer[] = [], masks = [0, 0, 0, 0], outer = id) {
  return Buffer.concat([outer, word(119), word(0x12344321), id, ...masks.map(word), ...payloads, word(0x23455432)])
}
function prototypeBytes(flags = 0, bonus = 43, prototype = 15095) {
  const basePointers = new Set([1, 5, 6, 7, 15, 16, 17, 30, 31, 34, 35])
  const base = Array.from({ length: 36 }, (_, index) =>
    basePointers.has(index) ? Buffer.from([0]) : word(index === 18 ? flags : index === 2 ? 91 : 0),
  )
  const item = Array.from({ length: 23 }, (_, index) => ([1, 21, 22].includes(index) ? Buffer.from([0]) : word(0)))
  const generic = [word(0), word(bonus), word(8), Buffer.from([0]), Buffer.from([0])]
  return Buffer.concat([
    word(119),
    oid(-1),
    oid(1, prototype),
    word(14),
    word(0),
    word(0),
    word(0),
    word(0),
    ...base,
    ...item,
    ...generic,
  ])
}
function options(overrides: Partial<Options> = {}, proBytes = prototypeBytes()): Options {
  return {
    aggregateSource: { sourceEntry: 'owned/enZeduH', bytes: Buffer.concat([Buffer.alloc(16, 0x71), mobile()]) },
    mobileDifferences: null,
    mobileDeletions: null,
    mapPatch: { status: 'absent' },
    dynamicMobiles: null,
    prototypes: new Map([[15095, objects.parseOriginalPrototype(proBytes, 'owned/15095.pro')]]),
    ...overrides,
  }
}
function frozen(value: unknown) {
  if (value === null || typeof value !== 'object') return
  assert.equal(Object.isFrozen(value), true)
  Object.values(value).forEach(frozen)
}

test('ordered differences accumulate own overrides but replace masks and retain original byte provenance', () => {
  // MD1 explicitly clears parent and writes zero FLAGS; MD2 only writes OFFSET_X.
  const first = difference(a, [word(0), Buffer.from([0])], [1 << 18, 0, 2, 0])
  const second = difference(oid(2, 0x11, 0x4c), [word(-12)], [4, 0, 0, 0], oid(2, 0x11, 0x2d))
  const bytes = Buffer.concat([first, second]),
    input = options({ mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes } })
  const state = states.prepareOriginalMobileState(input),
    allocation = state.active[0]!
  assert.equal(state.format, 'openarcanum-original-mobile-state')
  assert.equal(state.version, 1)
  assert.equal(allocation.record.sourceSha256, sha256(mobile()))
  assert.deepEqual(allocation.record.fields, {})
  assert.deepEqual(allocation.ownFields, { FLAGS: 0, ITEM_PARENT: null, OFFSET_X: -12 })
  assert.equal(allocation.effectiveFields.GENERIC_USAGE_BONUS, 43)
  assert.equal(allocation.effectiveFields.ITEM_PARENT, null)
  assert.equal(allocation.effectiveFields.FLAGS, 0)
  assert.equal(allocation.effectiveFields.OFFSET_X, -12)
  assert.deepEqual(
    allocation.latestDifferenceMasks!.map(row => row.mask),
    [[4, 0], [0], [0]],
  )
  assert.equal(allocation.differences.length, 2)
  assert.equal(allocation.differences[1]!.source.offset, first.length)
  assert.equal(allocation.differences[1]!.difference.source.offset, first.length + 24)
  assert.equal(allocation.fieldOrigins.FLAGS!.ordinal, 0)
  assert.equal(allocation.fieldOrigins.OFFSET_X!.ordinal, 1)
  assert.equal(allocation.fieldOrigins.GENERIC_USAGE_BONUS!.stage, 'prototype')
  assert.equal(allocation.fieldOrigins.OFFSET_X!.sourceSha256, sha256(second.subarray(24)))
  assert.equal(state.stages.mobileDifferences!.sourceSha256, sha256(bytes))
  assert.deepEqual(
    state.events.map(row => [row.operation, row.allocationIndex, row.ordinal]),
    [
      ['allocate', 0, 0],
      ['difference', 0, 0],
      ['difference', 0, 1],
    ],
  )
  frozen(state)
})

test('Extinct is tested after each MD using inherited FLAGS before resolving the next MD target', () => {
  const one = difference(a, [word(6)], [4, 0, 0, 0])
  const state = states.prepareOriginalMobileState(
    options({ mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes: one } }, prototypeBytes(0x800000)),
  )
  assert.equal(state.active.length, 0)
  assert.equal(state.allocations[0]!.terminal!.operation, 'extinct')
  assert.equal(state.allocations[0]!.effectiveFields.FLAGS, 0x800000)
  assert.deepEqual(
    state.events.map(row => row.operation),
    ['allocate', 'difference', 'extinct'],
  )
  // Second frame is valid but must not get a TYPE from the retired allocation.
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options(
          { mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes: Buffer.concat([one, difference()]) } },
          prototypeBytes(0x800000),
        ),
      ),
    /target is absent/,
  )
})

test('explicit zero clears inherited Extinct and null differs from absent', () => {
  const state = states.prepareOriginalMobileState(
    options(
      { mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes: difference(a, [word(0)], [1 << 18, 0, 0, 0]) } },
      prototypeBytes(0x800000),
    ),
  )
  assert.equal(state.active.length, 1)
  assert.equal(state.active[0]!.effectiveFields.FLAGS, 0)
  assert.equal(Object.hasOwn(state.active[0]!.ownFields, 'ITEM_PARENT'), false)
  assert.equal(state.active[0]!.effectiveFields.ITEM_PARENT, null)
})

test('DES preserves ordered missing no-ops and MDY reallocation starts a new epoch without old overrides', () => {
  const extinct = difference(a, [word(17), word(0x800000)], [4 | (1 << 18), 0, 0, 0])
  const aggregate = Buffer.concat([Buffer.alloc(16, 0x71), mobile(a), mobile(b)])
  const deletions = Buffer.concat([a, c, b, oid(2, 0x22, 0x4c)])
  const dynamic = Buffer.concat([mobile(a, [], [0, 0, 0, 0], 9), mobile(c)])
  const state = states.prepareOriginalMobileState(
    options({
      aggregateSource: { sourceEntry: 'owned/base', bytes: aggregate },
      mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes: extinct },
      mobileDeletions: { sourceEntry: 'owned/mobile.des', bytes: deletions },
      dynamicMobiles: { sourceEntry: 'owned/mobile.mdy', bytes: dynamic },
    }),
  )
  assert.deepEqual(
    state.allocations.map(row => [row.index, row.guid, row.epoch, row.origin.stage, row.origin.ordinal]),
    [
      [0, guid(a), 0, 'aggregate', 0],
      [1, guid(b), 0, 'aggregate', 1],
      [2, guid(a), 1, 'dynamic', 0],
      [3, guid(c), 0, 'dynamic', 1],
    ],
  )
  assert.deepEqual(
    state.active.map(row => row.index),
    [2, 3],
  )
  const reborn = state.active[0]!
  assert.equal(reborn.type, 'Food')
  assert.equal(reborn.prototype, 15095)
  assert.equal(reborn.effectiveFields.FOOD_PAD_I_1, 43)
  assert.equal(Object.hasOwn(reborn.effectiveFields, 'GENERIC_USAGE_BONUS'), false)
  assert.equal(reborn.fieldOrigins.FOOD_PAD_I_1!.field, 'GENERIC_USAGE_BONUS')
  assert.equal(reborn.fieldOrigins.FOOD_PAD_I_1!.stage, 'prototype')
  assert.equal(reborn.effectiveFields.OFFSET_X, 91)
  assert.deepEqual(reborn.ownFields, {})
  assert.equal(reborn.latestDifferenceMasks, null)
  assert.equal(reborn.differences.length, 0)
  assert.deepEqual(
    state.events.filter(row => row.stage === 'deletion').map(row => [row.operation, row.allocationIndex]),
    [
      ['delete-missing', null],
      ['delete-missing', null],
      ['delete', 1],
      ['delete-missing', null],
    ],
  )
  assert.equal(state.allocations[1]!.terminal!.sourceSha256, sha256(b))
  assert.equal(state.stages.mobileDeletions!.records[3]!.id.raw, oid(2, 0x22, 0x4c).toString('hex'))
  assert.deepEqual(
    state.active.map(row => row.record.source.offset),
    [0, mobile(a).length],
  )
})

test('aggregate and MDY active GUID collisions reject while an explicit DES permits replacement', () => {
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({
          aggregateSource: { sourceEntry: 'owned/base', bytes: Buffer.concat([Buffer.alloc(16), mobile(), mobile()]) },
        }),
      ),
    /active GUID collision/,
  )
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({ dynamicMobiles: { sourceEntry: 'owned/mobile.mdy', bytes: mobile() } }),
      ),
    /active GUID collision/,
  )
  const state = states.prepareOriginalMobileState(
    options({
      mobileDeletions: { sourceEntry: 'owned/mobile.des', bytes: a },
      dynamicMobiles: { sourceEntry: 'owned/mobile.mdy', bytes: mobile() },
    }),
  )
  assert.deepEqual(
    state.active.map(row => [row.index, row.epoch]),
    [[1, 1]],
  )
  assert.equal(state.allocations[0]!.terminal!.operation, 'delete')
})

test('unsupported DES resolver kinds reject instead of becoming guessed missing no-ops', () => {
  for (const kind of [0, -1, -2, 1, 3]) {
    assert.throws(
      () =>
        states.prepareOriginalMobileState(
          options({ mobileDeletions: { sourceEntry: 'owned/mobile.des', bytes: oid(kind) } }),
        ),
      /complete native resolver universe is unavailable/,
    )
  }
  const state = states.prepareOriginalMobileState(
    options({ mobileDeletions: { sourceEntry: 'owned/mobile.des', bytes: c } }),
  )
  assert.equal(state.active.length, 1)
  assert.equal(state.events.at(-1)!.operation, 'delete-missing')
})

test('all stages require explicit presence, absent differs from empty, and map.patch bytes are never silently skipped', () => {
  const absent = states.prepareOriginalMobileState(options())
  const empty = states.prepareOriginalMobileState(
    options({
      mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes: Buffer.alloc(0) },
      mobileDeletions: { sourceEntry: 'owned/mobile.des', bytes: Buffer.alloc(0) },
      dynamicMobiles: { sourceEntry: 'owned/mobile.mdy', bytes: Buffer.alloc(0) },
    }),
  )
  assert.equal(absent.stages.mobileDifferences, null)
  assert.equal(empty.stages.mobileDifferences!.source.length, 0)
  assert.equal(empty.stages.mobileDeletions!.source.length, 0)
  assert.equal(empty.stages.dynamicMobiles!.source.length, 0)
  assert.notEqual(empty.identity, absent.identity)
  for (const key of ['mobileDifferences', 'mobileDeletions', 'mapPatch', 'dynamicMobiles']) {
    const input = { ...options() } as Record<string, unknown>
    delete input[key]
    assert.throws(() => states.prepareOriginalMobileState(input as unknown as Options), /missing own data property/)
  }
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({
          mapPatch: { status: 'present', source: { sourceEntry: 'owned/map.patch', bytes: Buffer.alloc(0) } },
        }),
      ),
    /map.patch is present or unsupported/,
  )
})

test('wrong inner identities, absent MD targets, missing PROs, incompatible layouts and corrupt streams fail closed', () => {
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({ mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes: difference(b, [], [0, 0, 0, 0], a) } }),
      ),
    /inner GUID/,
  )
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({ mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes: difference(c) } }),
      ),
    /target is absent/,
  )
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({
          mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes: difference(a, [], [0, 0, 0, 0], oid(1)) },
        }),
      ),
    /requires a GUID/,
  )
  assert.throws(() => states.prepareOriginalMobileState(options({ prototypes: new Map() })), /missing parsed prototype/)
  // Pc TYPE15 needs five masks rather than Generic's four; zero masks still parse.
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({
          aggregateSource: {
            sourceEntry: 'owned/base',
            bytes: Buffer.concat([Buffer.alloc(16), mobile(a, [], [0, 0, 0, 0, 0], 15)]),
          },
        }),
      ),
    /incompatible native/,
  )
  for (const bytes of [difference().subarray(0, 12), Buffer.concat([difference(), Buffer.from([1])])]) {
    assert.throws(() =>
      states.prepareOriginalMobileState(options({ mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes } })),
    )
  }
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({ mobileDeletions: { sourceEntry: 'owned/mobile.des', bytes: Buffer.alloc(23) } }),
      ),
    /Truncated/,
  )
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({ dynamicMobiles: { sourceEntry: 'owned/mobile.mdy', bytes: mobile(c).subarray(0, 15) } }),
      ),
    /Truncated/,
  )
})

test('prepared views are detached from caller bytes and PRO documents, deeply frozen and privately branded', () => {
  const pro = structuredClone(objects.parseOriginalPrototype(prototypeBytes(), 'owned/15095.pro'))
  const md = difference(a, [word(12)], [4, 0, 0, 0]),
    des = Buffer.from(c),
    mdy = mobile(b)
  const input = options({
    prototypes: new Map([[15095, pro]]),
    mobileDifferences: { sourceEntry: 'owned/md', bytes: md },
    mobileDeletions: { sourceEntry: 'owned/des', bytes: des },
    dynamicMobiles: { sourceEntry: 'owned/mdy', bytes: mdy },
  })
  const state = states.prepareOriginalMobileState(input),
    identity = state.identity
  input.aggregateSource.bytes.fill(0)
  md.fill(0)
  des.fill(0)
  mdy.fill(0)
  ;(pro.fields as Record<string, unknown>).GENERIC_USAGE_BONUS = 999
  ;(input.prototypes as Map<number, unknown>).clear()
  assert.equal(state.identity, identity)
  assert.equal(state.active[0]!.effectiveFields.OFFSET_X, 12)
  assert.equal(state.active[0]!.effectiveFields.GENERIC_USAGE_BONUS, 43)
  assert.equal(state.prototypes.length, 1)
  assert.equal(state.active[1]!.record.serializedId.kind, 'guid')
  frozen(state)
  assert.equal(states.isOriginalMobileState(state), true)
  states.assertOriginalMobileState(state)
  assert.equal(states.isOriginalMobileState({ ...state }), false)
  assert.throws(() => states.assertOriginalMobileState({ ...state }), /expected a prepared/)
  assert.throws(() => states.assertOriginalMobileState(structuredClone(state)), /expected a prepared/)
})

test('source/prototype accessors and proxies are rejected before caller code executes', () => {
  let traps = 0
  const input = options(),
    proxy = new Proxy(input, {
      get() {
        traps++
        throw new Error('proxy read')
      },
      getOwnPropertyDescriptor() {
        traps++
        throw new Error('proxy descriptor')
      },
    })
  assert.throws(() => states.prepareOriginalMobileState(proxy))
  assert.equal(traps, 0)
  const source = {
    sourceEntry: 'owned/base',
    get bytes(): Uint8Array {
      traps++
      throw new Error('source getter')
    },
  }
  assert.throws(() => states.prepareOriginalMobileState(options({ aggregateSource: source })), /missing own data/)
  assert.equal(traps, 0)
  const record = structuredClone(input.prototypes.get(15095)!)
  Object.defineProperty(record.fields, 'GENERIC_USAGE_BONUS', {
    get() {
      traps++
      throw new Error('field getter')
    },
  })
  assert.throws(
    () => states.prepareOriginalMobileState(options({ prototypes: new Map([[15095, record]]) })),
    /accessors/,
  )
  assert.equal(traps, 0)
  assert.throws(
    () => states.prepareOriginalMobileState(options({ prototypes: new Proxy(new Map(input.prototypes), {}) })),
    /nonproxy Map/,
  )
  const raw = Buffer.concat([Buffer.alloc(9, 0x6a), input.aggregateSource.bytes, Buffer.alloc(5, 0x6b)])
  const view = new Uint8Array(raw.buffer, raw.byteOffset + 9, input.aggregateSource.bytes.length)
  for (const key of ['buffer', 'byteOffset', 'byteLength', 'length'])
    Object.defineProperty(view, key, {
      get() {
        traps++
        throw new Error('intrinsic required')
      },
    })
  const state = states.prepareOriginalMobileState(
    options({ aggregateSource: { sourceEntry: 'owned/view', bytes: view } }),
  )
  assert.equal(state.active.length, 1)
  assert.equal(traps, 0)
  assert.equal(raw[8], 0x6a)
  assert.equal(raw[raw.length - 1], 0x6b)
})

test('claimed PRO hashes and spans cannot hide changed fields or falsified provenance', () => {
  for (const mutation of ['field', 'hash', 'offset', 'length']) {
    const pro = structuredClone(objects.parseOriginalPrototype(prototypeBytes(), 'owned/15095.pro'))
    if (mutation === 'field') (pro.fields as Record<string, unknown>).GENERIC_USAGE_BONUS = 999
    if (mutation === 'hash') (pro as unknown as { sourceSha256: string }).sourceSha256 = '0'.repeat(64)
    if (mutation === 'offset') (pro.source as { offset: number }).offset = 3
    if (mutation === 'length') (pro.source as { length: number }).length--
    assert.throws(
      () => states.prepareOriginalMobileState(options({ prototypes: new Map([[15095, pro]]) })),
      /prototype bytes disagree/,
    )
  }
  // Non-byte metadata is regenerated from the captured bytes, never trusted.
  const pro = structuredClone(objects.parseOriginalPrototype(prototypeBytes(), 'owned/15095.pro'))
  ;(pro.fieldSpans.GENERIC_USAGE_BONUS as { offset: number }).offset = 999999
  const state = states.prepareOriginalMobileState(options({ prototypes: new Map([[15095, pro]]) }))
  assert.notEqual(state.active[0]!.fieldOrigins.GENERIC_USAGE_BONUS!.source.offset, 999999)
})

test('MD cannot target a future MDY allocation and deallocation never causes a later MD to reuse its old TYPE', () => {
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({
          mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes: difference(c) },
          dynamicMobiles: { sourceEntry: 'owned/mobile.mdy', bytes: mobile(c) },
        }),
      ),
    /target is absent/,
  )
  const extinct = difference(a, [word(0x800000)], [1 << 18, 0, 0, 0])
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({
          mobileDifferences: { sourceEntry: 'owned/mobile.md', bytes: Buffer.concat([extinct, difference()]) },
          dynamicMobiles: { sourceEntry: 'owned/mobile.mdy', bytes: mobile(a, [], [0, 0, 0, 0], 9) },
        }),
      ),
    /target is absent/,
  )
})

test('immutable prototype origins share within preparation while owned provenance and separate states stay isolated', () => {
  const input = options({
    aggregateSource: {
      sourceEntry: 'owned/base',
      bytes: Buffer.concat([Buffer.alloc(16), mobile(a), mobile(b), mobile(c, [word(8)], [4, 0, 0, 0])]),
    },
  })
  const state = states.prepareOriginalMobileState(input),
    [first, second, third] = state.active
  assert.equal(first!.fieldOrigins === second!.fieldOrigins, true, 'inherited origin table shared')
  assert.equal(first!.fieldOrigins.OFFSET_X === second!.fieldOrigins.OFFSET_X, true, 'inherited field origin shared')
  assert.equal(
    first!.fieldOrigins.GENERIC_USAGE_BONUS === third!.fieldOrigins.GENERIC_USAGE_BONUS,
    true,
    'unchanged origin survives own-field table',
  )
  assert.equal(first!.fieldOrigins.OFFSET_X === third!.fieldOrigins.OFFSET_X, false, 'own field has its own source')
  assert.equal(third!.fieldOrigins.OFFSET_X!.stage, 'aggregate')
  assert.equal(third!.fieldOrigins.OFFSET_X!.ordinal, 2)
  assert.equal(Object.isFrozen(first!.fieldOrigins), true)
  assert.equal(Object.isFrozen(first!.fieldOrigins.OFFSET_X), true)
  const other = states.prepareOriginalMobileState(input)
  assert.equal(
    first!.fieldOrigins.OFFSET_X === other.active[0]!.fieldOrigins.OFFSET_X,
    false,
    'separate private source graph',
  )
  assert.equal(state.identity, other.identity)
})

test('each present stage and canonical PRO must have a distinct independently reopenable source label', () => {
  for (const key of ['mobileDifferences', 'mobileDeletions', 'dynamicMobiles'] as const) {
    assert.throws(
      () =>
        states.prepareOriginalMobileState(options({ [key]: { sourceEntry: 'owned/enZeduH', bytes: Buffer.alloc(0) } })),
      /duplicate source entry/,
    )
  }
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({
          mobileDifferences: { sourceEntry: 'owned/overlay', bytes: Buffer.alloc(0) },
          mobileDeletions: { sourceEntry: 'owned/overlay', bytes: Buffer.alloc(0) },
        }),
      ),
    /duplicate source entry/,
  )
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({ mobileDifferences: { sourceEntry: 'owned/15095.pro', bytes: Buffer.alloc(0) } }),
      ),
    /duplicate source entry/,
  )
  const first = objects.parseOriginalPrototype(prototypeBytes(), 'owned/shared.pro')
  const second = objects.parseOriginalPrototype(prototypeBytes(0, 43, 15096), 'owned/shared.pro')
  assert.throws(
    () =>
      states.prepareOriginalMobileState(
        options({
          prototypes: new Map([
            [15095, first],
            [15096, second],
          ]),
        }),
      ),
    /duplicate source entry/,
  )
})

test('ten thousand repeated MD updates preserve exact lineage, last masks and immediate terminal state', () => {
  const count = 10000,
    frames = Array.from({ length: count }, (_, index) =>
      index === count - 1
        ? difference(a, [word(29), word(0x800000)], [8 | (1 << 18), 0, 0, 0])
        : difference(a, [word(index)], [4, 0, 0, 0]),
    )
  const bytes = Buffer.concat(frames),
    state = states.prepareOriginalMobileState(
      options({ mobileDifferences: { sourceEntry: 'owned/repeated.md', bytes } }),
    )
  const allocation = state.allocations[0]!
  assert.equal(allocation.differences.length, count)
  assert.equal(state.stages.mobileDifferences!.records.length, count)
  assert.equal(allocation.effectiveFields.OFFSET_X, count - 2)
  assert.equal(allocation.effectiveFields.OFFSET_Y, 29)
  assert.equal(allocation.effectiveFields.FLAGS, 0x800000)
  assert.equal(state.active.length, 0)
  assert.deepEqual(
    allocation.latestDifferenceMasks!.map(section => section.mask),
    [[8 | (1 << 18), 0], [0], [0]],
  )
  assert.equal(allocation.terminal!.operation, 'extinct')
  assert.equal(allocation.terminal!.ordinal, count - 1)
  assert.equal(state.events.length, count + 2)
  assert.equal(state.events.at(-1) === allocation.terminal, true)
  let offset = 0
  for (let index = 0; index < count; index++) {
    const row = allocation.differences[index]!
    assert.equal(row.ordinal, index)
    assert.equal(row.source.offset, offset)
    assert.equal(row.source.length, frames[index]!.length)
    assert.equal(row === state.stages.mobileDifferences!.records[index], true, 'one immutable lineage row')
    assert.equal(state.events[index + 1]!.ordinal, index)
    offset += row.source.length
  }
  assert.equal(offset, bytes.length)
  assert.equal(allocation.fieldOrigins.OFFSET_X!.ordinal, count - 2)
  assert.equal(allocation.fieldOrigins.OFFSET_Y!.ordinal, count - 1)
  assert.equal(Object.isFrozen(allocation.differences), true)
  assert.equal(Reflect.set(allocation.differences, '0', allocation.differences.at(-1)), false)
})
