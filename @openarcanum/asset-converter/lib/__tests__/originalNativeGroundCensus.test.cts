// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const api: typeof import('../src/maps/OriginalNativeGroundCensus.cjs') = require(
  process.env.ORIGINAL_NATIVE_GROUND_CENSUS_TEST_MODULE || '../../dist/src/maps/OriginalNativeGroundCensus.cjs',
)
const writer = require(
  process.env.ORIGINAL_REGION_WRITER_TEST_MODULE || '../../dist/src/maps/OriginalRegionWriter.cjs',
) as typeof import('../src/maps/OriginalRegionWriter.cjs')
const {
  createOriginalNativeGroundCensusFixture: fixture,
  MAP,
  OWNER,
  HELD,
  OFF,
  OUTSIDE,
  NATIVE_ORDER,
} = require('./fixtures/original-native-ground-census.cts') as import('./fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
const clone = <T,>(value: T): T => structuredClone(value)
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const sourceFault =
  /Original (native ground census|ground census|entity projection|mobile aggregate|object|region conversion)/i
const fault = (action: () => unknown) => assert.throws(action, sourceFault)

test('native Food instances inherit compatible Generic slots while raw source types remain distinct', () => {
  const f = fixture({ foodFromGeneric: true }),
    proof = api.verifyOriginalNativeGroundCensusSourceBundle(f.census, f.bundle)
  const ordinal = f.census.mobileRecords.find(row => row.guid === HELD)!.ordinal
  const object = proof.objects.find(row => row.census.storage === 'mobile' && row.census.ordinal === ordinal)!
  assert.equal(object.record.typeId, 9)
  assert.equal(object.prototype.typeId, 14)
  assert.equal(object.record.prototype, 14001)
  assert.equal(object.prototype.prototype, 14001)
  assert.equal(object.effectiveFields.FOOD_PAD_I_1, 0, 'present zero overrides inherited usage bonus')
  assert.equal(object.effectiveFields.FOOD_PAD_I_2, 18, 'requested Food slot inherits Generic count slot')
  assert.equal(Object.hasOwn(object.effectiveFields, 'GENERIC_USAGE_COUNT_REMAINING'), false)
  assert.equal(Object.hasOwn(object.record.fields, 'FOOD_PAD_I_2'), false)
  assert.equal(object.prototype.fields.GENERIC_USAGE_COUNT_REMAINING, 18)
  assert.equal(object.projectedDocument.Base.type, 'Food')
  assert.equal(object.projectedDocument.Base.prototype, 14001)
  assert.deepEqual(Object.keys(object.projectedDocument).sort(), ['Base', 'Food', 'Item', 'Spell', 'Visual'])
  assert.equal(f.census.mobileRecords[ordinal].typeId, 9)
  assert.equal(f.census.prototypes.find(row => row.prototypeId === 14001)!.typeId, 14)
  assert.equal(Object.isFrozen(object.effectiveFields), true)
})

test('native writer declares the single real aggregate and its complete serialized record order', () => {
  const f = fixture(),
    census = f.census,
    map = JSON.parse(f.output.files.get(`${MAP}/Map.json`)!.toString())
  assert.equal(census.version, 2)
  assert.equal(census.sourceProfile, 'native-mobile-aggregate-v1')
  assert.equal(census.ordering, 'source-record-census-only')
  assert.equal(Object.hasOwn(census, 'mobiles'), false)
  assert.equal(map.originalGroundCensus, `${MAP}/OriginalGroundCensus.json`)
  assert.deepEqual(JSON.parse(f.output.files.get(map.originalGroundCensus)!.toString()), census)
  assert.equal(census.mobileAggregate.sourceEntry, f.bundle.aggregateSource.sourceEntry)
  assert.equal(census.mobileAggregate.sha256, hash(f.bundle.aggregateSource.bytes))
  assert.equal(census.mobileAggregate.byteLength, f.bundle.aggregateSource.bytes.length)
  assert.equal(census.mobileAggregate.header.bytes, f.header.toString('hex'))
  assert.deepEqual(census.mobileAggregate.header.source, { offset: 0, length: 16 })
  assert.equal(census.mobileAggregate.recordCount, 4)
  assert.deepEqual(
    census.mobileRecords.map(row => row.guid),
    [...NATIVE_ORDER],
  )
  assert.deepEqual(
    census.mobileRecords.map(row => row.ordinal),
    [0, 1, 2, 3],
  )
  assert.deepEqual(
    census.mobileRecords.map(row => [row.typeId, row.prototypeId]),
    [
      [14, 14001],
      [9, 9001],
      [2, 3043],
      [14, 14001],
    ],
  )
  assert.equal(census.objects.length, 6)
  assert.equal(
    census.objects
      .filter(row => row.storage === 'mobile')
      .every(row => row.sourceEntry === f.bundle.aggregateSource.sourceEntry),
    true,
  )
  assert.equal(
    census.objects.some(row => row.sourceEntry.endsWith('.mob')),
    false,
    'no fabricated per-record filename',
  )
  const mobileOrdinals = census.objects
    .filter(row => row.storage === 'mobile')
    .map(row => row.ordinal)
    .sort((a, b) => a! - b!)
  assert.deepEqual(mobileOrdinals, [1, 2, 3])
  assert.equal(
    census.objects
      .filter(row => row.storage === 'mobile')
      .every(row => row.typeOrdinal === null && row.sector === null),
    true,
  )
})

test('aggregate-relative spans cover every byte after the opaque header without reencoding', () => {
  const f = fixture()
  let offset = 16
  for (const row of f.census.mobileRecords) {
    assert.equal(row.source.offset, offset)
    const original = f.byGuid.get(row.guid)!.bytes
    assert.equal(row.source.length, original.length)
    assert.equal(f.bundle.aggregateSource.bytes.subarray(offset, offset + row.source.length).equals(original), true)
    assert.equal(row.sourceSha256, hash(original))
    offset += row.source.length
  }
  assert.equal(offset, f.bundle.aggregateSource.bytes.length)
  const proof = api.verifyOriginalNativeGroundCensusSourceBundle(f.census, f.bundle)
  assert.equal(proof.mobileAggregate.objects.length, 4)
  assert.equal(Object.isFrozen(proof.mobileAggregate), true)
  assert.equal(Object.isFrozen(proof.mobileAggregate.objects), true)
  assert.equal(Object.isFrozen(proof.mobileAggregate.header), true)
  assert.equal(Object.isFrozen(proof.mobileAggregate.header.source), true)
  assert.equal(proof.mobileAggregate.sourceSha256, f.census.mobileAggregate.sha256)
  assert.equal(proof.mobileAggregate.header.bytes, f.header.toString('hex'))
  assert.deepEqual(
    proof.mobileAggregate.objects.map(row => (row.serializedId.kind === 'guid' ? row.serializedId.id : null)),
    [...NATIVE_ORDER],
  )
  for (const record of proof.mobileAggregate.objects) {
    const source = f.census.mobileRecords[record.ordinal],
      bytes = f.bundle.aggregateSource.bytes.subarray(source.source.offset, source.source.offset + source.source.length)
    assert.equal(record.sourceEntry, f.bundle.aggregateSource.sourceEntry)
    assert.deepEqual(record.source, source.source)
    assert.equal(record.sourceSha256, hash(bytes))
    assert.equal(record.sourceSha256, source.sourceSha256)
    assert.equal(record.prototypeId.raw, bytes.subarray(4, 28).toString('hex'))
    assert.equal(record.serializedId.raw, bytes.subarray(28, 52).toString('hex'))
    assert.equal(record.prototypeId.raw.slice(4, 16), '414141414141')
    assert.equal(record.serializedId.raw.slice(4, 16), '525252525252')
    for (const value of [
      record,
      record.source,
      record.prototypeId,
      record.serializedId,
      record.sections,
      record.fields,
      record.fieldSpans,
    ])
      assert.equal(Object.isFrozen(value), true)
    assert.equal(Reflect.set(record.source, 'offset', 0), false)
    assert.equal(Reflect.set(record.serializedId, 'raw', '00'), false)
    for (const field of Object.values(record.fields))
      if (field && typeof field === 'object' && field.kind === 'sparse-array') {
        for (const value of [field, field.mask, field.entries]) assert.equal(Object.isFrozen(value), true)
        for (const entry of field.entries) {
          assert.equal(Object.isFrozen(entry), true)
          assert.equal(Reflect.set(entry, 'slot', 99), false)
          assert.equal(Reflect.set(entry, 'bytes', '00'), false)
          if (typeof entry.value !== 'string') {
            assert.equal(Object.isFrozen(entry.value), true)
            assert.equal(Reflect.set(entry.value, 'raw', '00'), false)
          }
        }
      }
  }
  assert.equal(Object.isFrozen(proof.prototypeRecords), true)
  assert.equal(proof.prototypeRecords.length, 3)
  assert.deepEqual(
    proof.prototypeRecords.map(row => row.prototype),
    [3043, 9001, 14001],
  )
  assert.equal(Reflect.set(proof.prototypeRecords, '0', null), false)
  for (const record of proof.prototypeRecords) {
    const original = f.bundle.prototypeSources.find(row => row.sourceEntry === record.sourceEntry)!
    assert.equal(record.sourceSha256, hash(original.bytes))
    assert.deepEqual(record.source, { offset: 0, length: original.bytes.length })
    assert.equal(record.prototypeId.raw, original.bytes.subarray(4, 28).toString('hex'))
    assert.equal(record.serializedId.raw, original.bytes.subarray(28, 52).toString('hex'))
    for (const value of [
      record,
      record.source,
      record.prototypeId,
      record.serializedId,
      record.sections,
      record.fields,
      record.fieldSpans,
    ])
      assert.equal(Object.isFrozen(value), true)
    assert.equal(Reflect.set(record, 'prototype', 1), false)
    assert.equal(Reflect.set(record.fields, 'CURRENT_AID', 0), false)
  }
  for (const row of proof.objects.filter(row => row.census.storage === 'mobile')) {
    const source = f.census.mobileRecords[row.census.ordinal!]
    assert.equal(row.record.sourceEntry, f.bundle.aggregateSource.sourceEntry)
    assert.deepEqual(row.record.source, source.source)
    assert.equal(row.record.sourceSha256, source.sourceSha256)
    assert.equal(row.record.prototypeId.raw.slice(4, 16), '414141414141')
    assert.equal(row.record.serializedId.raw.slice(4, 16), '525252525252')
    const bytes = f.bundle.aggregateSource.bytes.subarray(
      source.source.offset,
      source.source.offset + source.source.length,
    )
    assert.equal(row.record.prototypeId.raw, bytes.subarray(4, 28).toString('hex'))
    assert.equal(row.record.serializedId.raw, bytes.subarray(28, 52).toString('hex'))
  }
  const owner = proof.objects.find(
    row => row.record.serializedId.kind === 'guid' && row.record.serializedId.id === OWNER,
  )!
  const inventory: any = owner.record.fields.CONTAINER_INVENTORY_LIST_IDX
  assert.equal(inventory.entries[0].value.raw.slice(4, 16), '747474747474')
  const held = proof.objects.find(
    row => row.record.serializedId.kind === 'guid' && row.record.serializedId.id === HELD,
  )!
  assert.equal((held.record.fields.ITEM_PARENT as any).raw.slice(4, 16), '636363636363')
})

test('native held closure retains original stored location while Off objects stay in the source census', () => {
  const f = fixture(),
    proof = api.verifyOriginalNativeGroundCensusSourceBundle(f.census, f.bundle)
  const held = proof.objects.find(
    row => row.record.serializedId.kind === 'guid' && row.record.serializedId.id === HELD,
  )!
  assert.equal(held.census.nonSpatialInventory, true)
  assert.equal(held.census.relativePath, `${MAP}/Sector/1/4/Generic/${HELD}.json`)
  assert.deepEqual(held.projectedDocument.Base.location, [70, 271])
  assert.equal(held.effectiveFields.FLAGS, 0x1000)
  assert.equal(
    proof.objects.some(row => row.record.serializedId.kind === 'guid' && row.record.serializedId.id === OFF),
    true,
  )
  assert.equal(
    proof.objects.some(row => row.record.serializedId.kind === 'guid' && row.record.serializedId.id === OUTSIDE),
    false,
  )
  assert.equal(
    proof.census.mobileRecords.some(row => row.guid === OUTSIDE),
    true,
  )
})

test('header, serialized order and unselected record changes alter identity with unchanged selected paths', () => {
  const f = fixture(),
    baseline = api.verifyOriginalNativeGroundCensusSourceBundle(f.census, f.bundle)
  for (const changed of [
    fixture({ headerByte: 0x99 }),
    fixture({ order: [HELD, OWNER, OFF, OUTSIDE] }),
    fixture({ outsidePose: true }),
  ]) {
    const proof = api.verifyOriginalNativeGroundCensusSourceBundle(changed.census, changed.bundle)
    assert.deepEqual(
      proof.objects.map(row => row.census.relativePath).sort(),
      baseline.objects.map(row => row.census.relativePath).sort(),
    )
    assert.equal(proof.identity !== baseline.identity, true)
  }
})

test('native proof is private, detached and deeply immutable without admitting descriptor-shaped copies', () => {
  const f = fixture(),
    supplied = clone(f.census),
    proof = api.verifyOriginalNativeGroundCensusSourceBundle(supplied, f.bundle)
  api.assertOriginalNativeGroundCensusProof(proof)
  for (const forged of [supplied, { ...proof }, clone(proof)])
    assert.throws(() => api.assertOriginalNativeGroundCensusProof(forged), /unminted (native )?source proof/)
  const owner = proof.objects.find(
    row => row.record.serializedId.kind === 'guid' && row.record.serializedId.id === OWNER,
  )!
  const entry: any = (owner.record.fields.CONTAINER_INVENTORY_LIST_IDX as any).entries[0]
  for (const value of [
    proof,
    proof.census,
    proof.census.mobileRecords,
    proof.census.mobileRecords[0].source,
    owner,
    owner.record,
    owner.effectiveFields,
    entry,
    entry.value,
  ])
    assert.equal(Object.isFrozen(value), true)
  assert.equal(Reflect.set(entry, 'slot', 99), false)
  assert.equal(Reflect.set(entry.value, 'raw', '00'), false)
  const identity = proof.identity,
    path = owner.census.relativePath
  assert.equal(api.originalNativeGroundCensusObject(proof, path) === owner, true)
  assert.equal(api.matchesOriginalNativeGroundCensusDocument(proof, path, owner.projectedDocument), true)
  assert.equal(api.matchesOriginalNativeGroundCensusDocument(proof, 'missing', {}), false)
  const altered = clone(owner.projectedDocument) as any
  altered.Container.inventoryIndex = 99
  assert.equal(api.matchesOriginalNativeGroundCensusDocument(proof, path, altered), false)
  ;(supplied as any).objects.length = 0
  f.bundle.aggregateSource.bytes.fill(0)
  f.bundle.projectedDocuments.get(path).Injected = true
  assert.equal(proof.identity, identity)
  assert.equal(proof.census.objects.length, 6)
  assert.equal(api.matchesOriginalNativeGroundCensusDocument(proof, path, owner.projectedDocument), true)
})

test('outside-region duplicate GUIDs and truncated aggregate trailers fail the complete native import', () => {
  fault(() => fixture({ order: [...NATIVE_ORDER, OUTSIDE] }))
  const f = fixture()
  for (const bytes of [
    f.bundle.aggregateSource.bytes.subarray(0, -1),
    Buffer.concat([f.bundle.aggregateSource.bytes, Buffer.from([0])]),
    Buffer.alloc(15),
  ]) {
    fault(() =>
      writer.prepareOriginalNativeAggregateRegion({
        ...f.options,
        aggregateSource: { ...f.options.aggregateSource, bytes },
      }),
    )
  }
})

test('native source regeneration rejects missing, forged and reordered record metadata', () => {
  const f = fixture()
  const mutations: ((value: any) => void)[] = [
    value => {
      value.mobileRecords.pop()
    },
    value => {
      value.mobileRecords.reverse()
    },
    value => {
      value.mobileRecords[1].ordinal = 0
    },
    value => {
      value.mobileRecords[1].source.offset++
    },
    value => {
      value.mobileRecords[0].source.length--
    },
    value => {
      value.mobileRecords[0].guid = HELD
    },
    value => {
      value.mobileRecords[0].typeId = 9
    },
    value => {
      value.mobileRecords[0].prototypeId = 9001
    },
    value => {
      value.mobileRecords[0].sourceSha256 = '0'.repeat(64)
    },
    value => {
      value.mobileAggregate.recordCount--
    },
    value => {
      value.mobileAggregate.header.bytes = '0'.repeat(32)
    },
    value => {
      value.mobileAggregate.header.source.offset = 1
    },
    value => {
      value.objects.find((row: any) => row.storage === 'mobile').ordinal = 0
    },
    value => {
      value.objects.find((row: any) => row.storage === 'mobile').source.offset++
    },
    value => {
      value.objects.find((row: any) => row.storage === 'mobile').sourceEntry += '.mob'
    },
    value => {
      value.objects[0].projectedDocumentSha256 = '0'.repeat(64)
    },
    value => {
      value.objects.reverse()
    },
  ]
  for (const mutate of mutations) {
    const supplied = clone(f.census)
    mutate(supplied)
    fault(() => api.verifyOriginalNativeGroundCensusSourceBundle(supplied, f.bundle))
  }
})

test('SEC, aggregate and PRO byte identities reject changes before ART projection callbacks', () => {
  for (const kind of ['sectorSources', 'aggregateSource', 'prototypeSources'] as const) {
    const f = fixture()
    let calls = 0
    const changed =
      kind === 'aggregateSource'
        ? { ...f.bundle.aggregateSource, bytes: Buffer.from(f.bundle.aggregateSource.bytes) }
        : f.bundle[kind].map(row => ({ ...row, bytes: Buffer.from(row.bytes) }))
    if (Array.isArray(changed)) changed[0].bytes[0] ^= 1
    else changed.bytes[0] ^= 1
    fault(() =>
      api.verifyOriginalNativeGroundCensusSourceBundle(f.census, {
        ...f.bundle,
        [kind]: changed,
        resolveArt: raw => {
          calls++
          return f.bundle.resolveArt(raw)
        },
      }),
    )
    assert.equal(calls, 0)
  }
})

test('actual candidate documents and prototype dependency inventories remain exact', () => {
  const f = fixture(),
    path = f.bundle.projectedDocuments.keys().next().value!
  for (const kind of ['missing-document', 'extra-document', 'field', 'missing-prototype', 'extra-prototype'] as const) {
    const docs = new Map([...f.bundle.projectedDocuments].map(([name, value]) => [name, clone(value)]))
    let prototypes = [...f.bundle.prototypeSources]
    if (kind === 'missing-document') docs.delete(path)
    if (kind === 'extra-document') docs.set('Unbound/extra.json', {})
    if (kind === 'field') docs.get(path).Base.flags = ['Off']
    if (kind === 'missing-prototype') prototypes.pop()
    if (kind === 'extra-prototype') prototypes.push({ ...prototypes[0], sourceEntry: 'Owned/proto/duplicate.pro' })
    fault(() =>
      api.verifyOriginalNativeGroundCensusSourceBundle(f.census, {
        ...f.bundle,
        prototypeSources: prototypes,
        projectedDocuments: docs,
      }),
    )
  }
})

test('reviewed unlisted declarations bind native record hashes, not aggregate or reconstructed hashes', () => {
  const f = fixture({ unlisted: true }),
    proof = api.verifyOriginalNativeGroundCensusSourceBundle(f.census, f.bundle)
  const declaration = proof.census.reviewedUnlistedItems[0],
    source = f.census.mobileRecords.find(row => row.guid === HELD)!
  assert.deepEqual([declaration.itemId, declaration.ownerId], [HELD, OWNER])
  assert.equal(declaration.sourceSha256, source.sourceSha256)
  assert.equal(declaration.sourceSha256, hash(f.byGuid.get(HELD)!.bytes))
  assert.equal(declaration.sourceSha256 === proof.census.mobileAggregate.sha256, false)
  const bad = clone(f.census) as any
  bad.reviewedUnlistedItems[0].sourceSha256 = bad.mobileAggregate.sha256
  fault(() => api.verifyOriginalNativeGroundCensusSourceBundle(bad, f.bundle))
  fault(() =>
    writer.prepareOriginalNativeAggregateRegion({
      ...f.options,
      reviewedUnlistedItems: [{ ...declaration, sourceSha256: '0'.repeat(64) }],
    }),
  )
})

test('native and editor contracts reject mixed input while the ordinary writer stays unchanged', () => {
  const f = fixture()
  for (const extra of [
    { mobileSources: f.editor.options.mobileSources },
    { expectedMobileEntries: f.editor.options.expectedMobileEntries },
    { includeGroundCensus: true },
  ]) {
    fault(() => writer.prepareOriginalNativeAggregateRegion({ ...f.options, ...extra } as any))
  }
  fault(() => api.readOriginalNativeGroundCensus(f.editor.census))
  const ordinary = writer.prepareOriginalRegion(f.editor.options)
  assert.equal(ordinary.groundCensus, undefined)
  assert.equal(ordinary.files.has(`${MAP}/OriginalGroundCensus.json`), false)
  assert.equal(f.editor.census.version, 1)
  assert.equal(f.editor.census.sourceProfile, 'archive-editor-mob-v1')
  assert.equal(f.editor.census.mobiles.length, 4)
  for (const [name, bytes] of ordinary.files)
    if (name !== `${MAP}/Map.json`) assert.equal(bytes.equals(f.editor.output.files.get(name)!), true, name)
})

test('native aggregate source must use the actual derived basename rather than a MOB alias', () => {
  const f = fixture()
  for (const sourceEntry of [
    `Owned/maps/${MAP}/aggregate.mob`,
    'Owned/maps/wrong-name',
    `Owned/maps/${f.bundle.aggregateSource.sourceEntry.split('/').at(-1)}.mob`,
  ]) {
    fault(() =>
      writer.prepareOriginalNativeAggregateRegion({
        ...f.options,
        aggregateSource: { ...f.options.aggregateSource, sourceEntry },
      }),
    )
  }
})

test('descriptor getters, proxies and sparse arrays reject without executing caller code', () => {
  const f = fixture()
  let calls = 0
  const getter = clone(f.census)
  Object.defineProperty(getter, 'mobileRecords', {
    get() {
      calls++
      return []
    },
  })
  const proxy = new Proxy(
    {},
    {
      ownKeys() {
        calls++
        return []
      },
      getPrototypeOf() {
        calls++
        return Object.prototype
      },
    },
  )
  const sparse = clone(f.census) as any
  sparse.mobileRecords = new Array(1)
  fault(() => api.readOriginalNativeGroundCensus(getter))
  fault(() => api.readOriginalNativeGroundCensus(proxy))
  fault(() => api.readOriginalNativeGroundCensus(sparse))
  assert.equal(calls, 0)
})

test('copying native inputs precedes opaque synchronous ART resolution', () => {
  const f = fixture(),
    supplied = clone(f.census),
    firstPath = f.bundle.projectedDocuments.keys().next().value!
  let calls = 0
  const proof = api.verifyOriginalNativeGroundCensusSourceBundle(supplied, {
    ...f.bundle,
    resolveArt: (raw, _field, source) => {
      calls++
      assert.equal(Object.isFrozen(source.fields), true)
      f.bundle.aggregateSource.bytes.fill(0)
      ;(supplied as any).mobileRecords.length = 0
      f.bundle.projectedDocuments.get(firstPath).Injected = true
      return f.bundle.resolveArt(raw)
    },
  })
  assert.equal(calls > 0, true)
  assert.equal(proof.census.mobileRecords.length, 4)
  assert.equal(proof.objects.length, 6)
})

test('proof materialization retains shared immutable parser facts while detaching every mutable caller input', () => {
  const f = fixture({ foodFromGeneric: true }),
    supplied = clone(f.census),
    firstPath = f.bundle.projectedDocuments.keys().next().value!
  const callbackRecords: import('../src/maps/OriginalObject.cjs').OriginalObjectRecord[] = []
  const returnedArt: ReturnType<typeof f.bundle.resolveArt>[] = []
  const proof = api.verifyOriginalNativeGroundCensusSourceBundle(supplied, {
    ...f.bundle,
    resolveArt: (raw, _field, source) => {
      callbackRecords.push(source)
      const art = { ...f.bundle.resolveArt(raw) }
      returnedArt.push(art)
      if (callbackRecords.length === 1) {
        // Verification must have consumed private snapshots of all suppliers,
        // metadata and actual-document JSON before entering this callback.
        for (const row of [...f.bundle.sectorSources, ...f.bundle.prototypeSources, f.bundle.aggregateSource])
          row.bytes.fill(0)
        ;(supplied as any).objects.length = 0
        ;(supplied as any).mobileRecords.length = 0
        f.bundle.projectedDocuments.get(firstPath).Base.flags = ['Off']
        f.bundle.projectedDocuments.get(firstPath).Injected = { mutable: [1] }
      }
      return art
    },
  })
  assert.equal(callbackRecords.length > 0, true)
  assert.equal(proof.objects.length, 6)
  assert.equal(proof.mobileAggregate.objects.length, 4)
  const byPrototype = new Map(proof.prototypeRecords.map(row => [row.prototype, row]))
  for (const object of proof.objects) {
    assert.equal(
      object.prototype === byPrototype.get(object.census.prototypeId),
      true,
      'one immutable canonical PRO fact per numeric identity',
    )
    assert.equal(
      object.census === proof.census.objects.find(row => row.relativePath === object.census.relativePath),
      true,
      'lookup retains the exact detached census row',
    )
    if (object.census.storage === 'mobile')
      assert.equal(
        object.record === proof.mobileAggregate.objects[object.census.ordinal!],
        true,
        'selected mobile is the retained aggregate record',
      )
    const callbackRecord = callbackRecords.find(
      row =>
        row.sourceEntry === object.record.sourceEntry &&
        row.source.offset === object.record.source.offset &&
        row.source.length === object.record.source.length,
    )
    assert.equal(
      object.record === callbackRecord,
      true,
      'callback source facts can be shared because they were frozen before exposure',
    )
    assert.equal(Reflect.set(callbackRecord!, 'sourceEntry', 'changed'), false)
    assert.equal(Reflect.set(callbackRecord!.fields, 'CURRENT_AID', 0), false)
  }
  for (const art of returnedArt) {
    art.resourcePath = 'Original/changed'
    art.rawId = 0
  }
  for (const object of proof.objects) {
    assert.equal(
      api.matchesOriginalNativeGroundCensusDocument(proof, object.census.relativePath, object.projectedDocument),
      true,
    )
    assert.equal(object.projectedDocument.Visual.classes !== undefined, true)
    const current = (object.projectedDocument.Visual.classes as Record<string, Record<string, unknown>>).current
    assert.equal(current.resourcePath === 'Original/changed', false, 'caller ART descriptors are detached')
    assert.equal(Object.hasOwn(object.projectedDocument, 'Injected'), false)
    assert.equal(Object.isFrozen(object.projectedDocument), true)
    assert.equal(Object.isFrozen(current), true)
    assert.equal(Reflect.set(current, 'rawId', 0), false)
  }
  const visited = new WeakSet<object>()
  const frozenFacts = (value: unknown): void => {
    if (!value || typeof value !== 'object' || visited.has(value)) return
    visited.add(value)
    assert.equal(value instanceof Uint8Array, false, 'source facts never retain a caller-mutable byte view')
    assert.equal(Object.isFrozen(value), true, 'every retained fact container is immutable')
    for (const child of Object.values(value)) frozenFacts(child)
  }
  frozenFacts(proof)
  api.assertOriginalNativeGroundCensusProof(proof)
})
