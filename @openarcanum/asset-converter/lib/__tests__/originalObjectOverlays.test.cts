// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored v119 native bytes; no retail files or live world.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const objects = require('../../dist/src/maps/OriginalObject.cjs') as typeof import('../src/maps/OriginalObject.cjs')
const overlays =
  require('../../dist/src/maps/OriginalObjectOverlays.cjs') as typeof import('../src/maps/OriginalObjectOverlays.cjs')
type Record = import('../src/maps/OriginalObject.cjs').OriginalObjectRecord
type Sparse = import('../src/maps/OriginalObject.cjs').OriginalSparseArray
const word = (value: number) => {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(value >>> 0)
  return b
}
function oid(tag: number, id = 0) {
  const b = Buffer.alloc(24, 0x35)
  b.writeInt16LE(tag)
  b.writeUInt32LE(id, 8)
  return b
}
function sparse(
  rows: readonly (readonly [number, number])[],
  words = Math.ceil(((rows.at(-1)?.[0] ?? -1) + 1) / 32),
  identity = 0xfedcba98,
) {
  const mask = Buffer.alloc(words * 4)
  for (const [slot] of rows)
    mask.writeUInt32LE((mask.readUInt32LE((slot >>> 5) * 4) | (1 << (slot & 31))) >>> 0, (slot >>> 5) * 4)
  return Buffer.concat([
    Buffer.from([1]),
    word(4),
    word(rows.length),
    word(identity),
    ...rows.map(([, value]) => word(value)),
    word(words),
    mask,
  ])
}
const dense = (values: readonly number[]) => sparse(values.map((value, index) => [index, value] as const))
/** Wire-order encoder independent of the field-envelope implementation and
 * existing object encoder. Full PRO masks deliberately contain opaque bits. */
function fixture(
  fields: { readonly [name: string]: Buffer } = {},
  storage: 'prototype' | 'mobile' | 'static' = 'mobile',
  typeId = 16,
  prototype = 17102,
  prefix = 0,
) {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId]!,
    isPrototype = storage === 'prototype',
    masks: Buffer[] = [],
    payloads: Buffer[] = []
  for (const section of schema.sections) {
    const mask = Buffer.alloc(Math.ceil(section.fields.length / 32) * 4, isPrototype ? 0x9d : 0)
    for (const [index, field] of section.fields.entries())
      if (isPrototype || Object.hasOwn(fields, field.name)) {
        if (!isPrototype)
          mask.writeUInt32LE((mask.readUInt32LE((index >>> 5) * 4) | (1 << (index & 31))) >>> 0, (index >>> 5) * 4)
        payloads.push(fields[field.name] ?? (field.storage === 'i' ? word(0) : Buffer.from([0])))
      }
    masks.push(mask)
  }
  const count = Buffer.alloc(2)
  count.writeUInt16LE(Object.keys(fields).length)
  const bytes = Buffer.concat([
    word(119),
    isPrototype ? oid(-1) : oid(1, prototype),
    isPrototype ? oid(1, prototype) : storage === 'mobile' ? oid(2, 0x12345678) : oid(0),
    word(typeId),
    ...(isPrototype ? [] : [count]),
    ...masks,
    ...payloads,
  ])
  const sourceEntry = `authored/overlay-${typeId}-${prototype}.${isPrototype ? 'pro' : storage === 'static' ? 'sec' : 'mob'}`
  const record = prefix
    ? objects.readOriginalObject(
        new objects.OriginalObjectReader(Buffer.concat([Buffer.alloc(prefix, 0x6a), bytes]), sourceEntry, prefix),
        storage,
      )
    : objects.parseOriginalObject(bytes, { storage, sourceEntry })
  return { record, bytes }
}
const fields = () => ({
  OVERLAY_FORE: dense([0, 0xffffffff, 0x80000000, 3, 4, 5, 6]),
  OVERLAY_BACK: dense([7, 8, 9, 10, 11, 12, 0xffffffff]),
  UNDERLAY: dense([0xffffffff, 0, 0xabcdef01, 0x80000000]),
})
function capture(own = fields(), defaults = fields()) {
  const mob = fixture(own),
    pro = fixture(defaults, 'prototype')
  return { mob, pro, envelope: overlays.captureOriginalObjectOverlayEnvelope(mob.record, pro.record) }
}

test('three native array fields resolve exact7/7/4 unsigned words without confusing zero and FFFFFFFF', () => {
  const f = capture(),
    words = overlays.resolveOriginalObjectOverlayWords(f.envelope)
  assert.deepEqual(words, {
    fore: [0, 0xffffffff, 0x80000000, 3, 4, 5, 6],
    back: [7, 8, 9, 10, 11, 12, 0xffffffff],
    underlay: [0xffffffff, 0, 0xabcdef01, 0x80000000],
  })
  assert.deepEqual(overlays.ORIGINAL_OBJECT_OVERLAY_FIELDS, ['OVERLAY_FORE', 'OVERLAY_BACK', 'UNDERLAY'])
  assert.deepEqual(
    objects.ORIGINAL_OBJECT_SCHEMAS[16]!.sections[0]!.fields.filter(f =>
      overlays.ORIGINAL_OBJECT_OVERLAY_FIELDS.includes(f.name as 'UNDERLAY'),
    ).map(f => [f.id, f.storage]),
    [
      [6, 'a4'],
      [7, 'a4'],
      [8, 'a4'],
    ],
  )
  assert.equal(Object.isFrozen(words) && Object.values(words).every(Object.isFrozen), true)
})
test('whole-field inheritance retains own null and holes instead of filling them from PRO slots', () => {
  const pro = fixture(fields(), 'prototype'),
    mob = fixture({ OVERLAY_FORE: Buffer.from([0]), UNDERLAY: sparse([[3, 44]]) })
  const envelope = overlays.captureOriginalObjectOverlayEnvelope(mob.record, pro.record),
    words = overlays.resolveOriginalObjectOverlayWords(envelope)
  assert.deepEqual(words.fore, [0, 0, 0, 0, 0, 0, 0])
  assert.deepEqual(words.back, [7, 8, 9, 10, 11, 12, 0xffffffff])
  assert.deepEqual(words.underlay, [0, 0, 0, 44])
  assert.deepEqual(envelope.fields.OVERLAY_BACK.own, { present: false })
  const fore = envelope.fields.OVERLAY_FORE.own
  assert.equal(fore.present && fore.source.presence === 0 && fore.value === null, true)
  const under = envelope.fields.UNDERLAY.own
  assert.equal(under.present && under.source.presence === 1 && under.value?.entries.length === 1, true)
})
test('null PRO pointers and present empty sparse fields return literal zeros, never invented empty overlays', () => {
  const pro = fixture({ OVERLAY_BACK: sparse([]) }, 'prototype'),
    mob = fixture({})
  const envelope = overlays.captureOriginalObjectOverlayEnvelope(mob.record, pro.record)
  assert.deepEqual(overlays.resolveOriginalObjectOverlayWords(envelope), {
    fore: [0, 0, 0, 0, 0, 0, 0],
    back: [0, 0, 0, 0, 0, 0, 0],
    underlay: [0, 0, 0, 0],
  })
  assert.equal(
    envelope.fields.OVERLAY_FORE.prototype.present && envelope.fields.OVERLAY_FORE.prototype.value === null,
    true,
  )
  const bad: any = structuredClone(pro.record)
  delete bad.fields.UNDERLAY
  assert.throws(() => overlays.captureOriginalObjectOverlayEnvelope(mob.record, bad), /complete prototype/)
})
test('out-of-window sparse entries and trailing mask words remain evidence but do not enlarge7/7/4 scans', () => {
  const extra = {
    OVERLAY_FORE: sparse(
      [
        [0, 17],
        [7, 77],
        [32, 88],
      ],
      4,
    ),
    OVERLAY_BACK: sparse(
      [
        [6, 23],
        [127, 99],
      ],
      5,
    ),
    UNDERLAY: sparse(
      [
        [3, 29],
        [4, 33],
        [63, 55],
      ],
      4,
    ),
  }
  const f = capture(extra),
    words = overlays.resolveOriginalObjectOverlayWords(f.envelope)
  assert.deepEqual(words.fore, [17, 0, 0, 0, 0, 0, 0])
  assert.deepEqual(words.back, [0, 0, 0, 0, 0, 0, 23])
  assert.deepEqual(words.underlay, [0, 0, 0, 29])
  const retained = f.envelope.fields.UNDERLAY.own
  assert.equal(retained.present && retained.value?.entries[2]?.slot === 63 && retained.value.mask.length === 4, true)
  const changed = capture({
    ...extra,
    UNDERLAY: sparse(
      [
        [3, 29],
        [4, 33],
        [63, 56],
      ],
      4,
    ),
  })
  assert.deepEqual(overlays.resolveOriginalObjectOverlayWords(changed.envelope), words)
  assert.notEqual(
    changed.envelope.identity,
    f.envelope.identity,
    'extra source entries participate in detached identity',
  )
  assert.deepEqual(objects.encodeOriginalObject(f.mob.record), f.mob.bytes)
})
test('actual v119 array spans and nonzero static stream offsets are preserved', () => {
  const pro = fixture(fields(), 'prototype'),
    object = fixture({ UNDERLAY: sparse([[0, 0xdeadbeef]], 3) }, 'static', 16, 17102, 37)
  const envelope = overlays.captureOriginalObjectOverlayEnvelope(object.record, pro.record),
    under = envelope.fields.UNDERLAY.own
  assert.equal(envelope.record.source.offset, 37)
  assert.equal(
    under.present &&
      under.source.offset === object.record.fieldSpans.UNDERLAY!.offset &&
      under.source.length === 33 &&
      under.source.presence === 1,
    true,
  )
  if (!under.present) throw Error('Expected own field')
  assert.equal(object.bytes[under.source.offset - object.record.source.offset], 1)
  assert.deepEqual(overlays.resolveOriginalObjectOverlayWords(envelope).underlay, [0xdeadbeef, 0, 0, 0])
})
test('capture deeply detaches evidence, branding rejects clones and bytes stay unchanged', () => {
  const f = capture(),
    mutable: any = structuredClone(f.mob.record),
    envelope = overlays.captureOriginalObjectOverlayEnvelope(mutable, f.pro.record),
    before = overlays.resolveOriginalObjectOverlayWords(envelope)
  mutable.fields.UNDERLAY.entries[0].bytes = '01000000'
  mutable.fields.UNDERLAY.entries[0].value = '01000000'
  mutable.fields.UNDERLAY.mask[0] = 0
  mutable.fieldSpans.UNDERLAY.offset = 0
  mutable.sourceEntry = 'changed'
  assert.deepEqual(overlays.resolveOriginalObjectOverlayWords(envelope), before)
  const own = envelope.fields.UNDERLAY.own
  assert.equal(
    own.present &&
      Object.isFrozen(own.source) &&
      Object.isFrozen(own.value) &&
      Object.isFrozen(own.value?.entries[0]) &&
      Object.isFrozen(own.value?.mask),
    true,
  )
  assert.equal(
    Object.isFrozen(envelope) && Object.isFrozen(envelope.fields) && Object.isFrozen(envelope.record.source),
    true,
  )
  assert.throws(() => overlays.resolveOriginalObjectOverlayWords({ ...envelope }), /unminted/)
  assert.throws(() => overlays.assertOriginalObjectOverlayEnvelope(structuredClone(envelope)), /unminted/)
  assert.deepEqual(objects.encodeOriginalObject(f.mob.record), f.mob.bytes)
  assert.deepEqual(objects.encodeOriginalObject(f.pro.record), f.pro.bytes)
})
test('raw source identity, field presence, opaque bitset identity and spans contribute to identity', () => {
  const f = capture(),
    alternative = capture({
      ...fields(),
      UNDERLAY: sparse(
        [
          [0, 0xffffffff],
          [1, 0],
          [2, 0xabcdef01],
          [3, 0x80000000],
        ],
        1,
        42,
      ),
    })
  assert.deepEqual(
    overlays.resolveOriginalObjectOverlayWords(alternative.envelope),
    overlays.resolveOriginalObjectOverlayWords(f.envelope),
  )
  assert.notEqual(alternative.envelope.identity, f.envelope.identity)
  const inherited = overlays.captureOriginalObjectOverlayEnvelope(fixture({}).record, f.pro.record)
  assert.deepEqual(
    overlays.resolveOriginalObjectOverlayWords(inherited),
    overlays.resolveOriginalObjectOverlayWords(f.envelope),
  )
  assert.notEqual(inherited.identity, f.envelope.identity)
  const otherSource: any = structuredClone(f.mob.record)
  otherSource.sourceSha256 = 'f'.repeat(64)
  assert.notEqual(
    overlays.captureOriginalObjectOverlayEnvelope(otherSource, f.pro.record).identity,
    f.envelope.identity,
  )
})
test('native header and physical prototype joins accept Food-from-Generic but reject foreign layouts and IDs', () => {
  const mob = fixture(fields(), 'mobile', 9, 15095),
    pro = fixture(fields(), 'prototype', 14, 15095)
  const envelope = overlays.captureOriginalObjectOverlayEnvelope(mob.record, pro.record)
  assert.equal(envelope.type, 'Food')
  assert.equal(envelope.prototypeId, 15095)
  assert.throws(
    () => overlays.captureOriginalObjectOverlayEnvelope(mob.record, fixture(fields(), 'prototype', 16, 15095).record),
    /physical layout/,
  )
  assert.throws(
    () => overlays.captureOriginalObjectOverlayEnvelope(mob.record, fixture(fields(), 'prototype', 14, 15096).record),
    /identity/,
  )
  assert.throws(
    () => overlays.captureOriginalObjectOverlayEnvelope(mob.record, fixture(fields(), 'mobile', 14, 15095).record),
    /identity/,
  )
  const bad: any = structuredClone(mob.record)
  bad.prototypeId.id++
  assert.throws(() => overlays.captureOriginalObjectOverlayEnvelope(bad, pro.record), /ObjectID identity/)
})
test('invalid widths, sparse ordering, native spans and existing parser bounds reject before minting', () => {
  const f = capture()
  for (const mutate of [
    (r: any) => {
      r.fields.UNDERLAY.elementSize = 8
    },
    (r: any) => {
      r.fields.UNDERLAY.entries[0].value = '01000000'
    },
    (r: any) => {
      r.fields.UNDERLAY.mask[0] = 1
    },
    (r: any) => {
      r.fields.UNDERLAY.entries[0].slot = 1
    },
    (r: any) => {
      r.fieldSpans.UNDERLAY.presence = 0
    },
    (r: any) => {
      r.fieldSpans.UNDERLAY.offset = r.source.offset + r.source.length
    },
    (r: any) => {
      r.fieldSpans.UNDERLAY.length++
    },
    (r: any) => {
      r.fields.UNDERLAY.mask = Array(objects.ORIGINAL_OBJECT_LIMITS.maxBitsetWords + 1).fill(0)
    },
  ]) {
    const bad: any = structuredClone(f.mob.record)
    mutate(bad)
    assert.throws(
      () => overlays.captureOriginalObjectOverlayEnvelope(bad, f.pro.record),
      /sparse|four-byte|span|bounded/,
    )
  }
})
test('source accessors and proxies are rejected without invoking their callbacks', () => {
  const f = capture()
  let reads = 0
  const bad: any = structuredClone(f.mob.record)
  Object.defineProperty(bad.fields, 'UNDERLAY', {
    get() {
      reads++
      throw Error('must not read')
    },
  })
  assert.throws(() => overlays.captureOriginalObjectOverlayEnvelope(bad, f.pro.record), /accessors/)
  const proxy: any = structuredClone(f.mob.record)
  proxy.fields.UNDERLAY = new Proxy(proxy.fields.UNDERLAY, {
    get() {
      reads++
      throw Error('must not read')
    },
  })
  assert.throws(() => overlays.captureOriginalObjectOverlayEnvelope(proxy, f.pro.record), /nonproxy/)
  const entries: any = structuredClone(f.mob.record)
  Object.defineProperty(entries.fields.UNDERLAY.entries, '0', {
    get() {
      reads++
      throw Error('must not read')
    },
  })
  assert.throws(() => overlays.captureOriginalObjectOverlayEnvelope(entries, f.pro.record), /accessors/)
  assert.equal(reads, 0)
})
