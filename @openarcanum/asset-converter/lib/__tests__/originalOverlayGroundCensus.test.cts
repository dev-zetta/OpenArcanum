// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const api: typeof import('../src/maps/OriginalOverlayGroundCensus.cjs') = require(
  process.env.ORIGINAL_OVERLAY_GROUND_CENSUS_TEST_MODULE || '../../dist/src/maps/OriginalOverlayGroundCensus.cjs',
)
const native = require(
  process.env.ORIGINAL_NATIVE_GROUND_CENSUS_TEST_MODULE || '../../dist/src/maps/OriginalNativeGroundCensus.cjs',
) as typeof import('../src/maps/OriginalNativeGroundCensus.cjs')
const stateApi = require(
  process.env.ORIGINAL_MOBILE_STATE_TEST_MODULE || '../../dist/src/maps/OriginalMobileState.cjs',
) as typeof import('../src/maps/OriginalMobileState.cjs')
const projection = require(
  process.env.ORIGINAL_ENTITY_PROJECTION_TEST_MODULE || '../../dist/src/maps/OriginalEntityProjection.cjs',
) as typeof import('../src/maps/OriginalEntityProjection.cjs')
const sectors = require(
  process.env.ORIGINAL_SECTOR_TEST_MODULE || '../../dist/src/maps/OriginalSector.cjs',
) as typeof import('../src/maps/OriginalSector.cjs')
const {
  createOriginalNativeGroundCensusFixture: baseFixture,
  MAP,
  PREFIX,
  OWNER,
  HELD,
  OFF,
  OUTSIDE,
} = require('./fixtures/original-native-ground-census.cts') as import('./fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
import type { OriginalMobileStateOptions } from '../src/maps/OriginalMobileState.cjs'
import type { OriginalEntitySource } from '../src/maps/OriginalEntityProjection.cjs'

const clone = <T,>(value: T): T => structuredClone(value)
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const fault = (action: () => unknown) =>
  assert.throws(action, /Original (overlay ground census|mobile state|entity projection|object)/i)
function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value >>> 0)
  return bytes
}
const packedLocation = (x: number, y: number) => Buffer.concat([Buffer.from([1]), word(y), word(x)])
/** Independent dirty-mask wire fixtures, not production difference encoding. */
function difference(id: Buffer, masks: readonly number[], payloads: readonly Buffer[]) {
  return Buffer.concat([id, word(119), word(0x12344321), id, ...masks.map(word), ...payloads, word(0x23455432)])
}
interface Settings {
  readonly changed?: boolean
  readonly reallocate?: boolean
  readonly extinctOutside?: boolean
  readonly emptyStages?: boolean
  readonly repeatedOutsideDifferences?: number
}
function fixture(settings: Settings = {}) {
  const base = baseFixture(),
    id = (guid: string) => base.byGuid.get(guid)!.bytes.subarray(28, 52)
  const md: Buffer[] = []
  if (settings.changed) {
    // Container count/list are cleared; the former held item becomes floor
    // content at a new source location with a new CURRENT_AID and null parent.
    md.push(difference(id(OWNER), [0, 0, (1 << 3) | (1 << 4)], [word(0), Buffer.from([0])]))
    md.push(
      difference(
        id(HELD),
        [(1 << 0) | (1 << 1) | (1 << 18), 0, 2, 0],
        [word(0x60000001), packedLocation(132, 262), word(0), Buffer.from([0])],
      ),
    )
  }
  if (settings.extinctOutside) md.push(difference(id(OUTSIDE), [1 << 18, 0, 0, 0], [word(0x800000)]))
  if (settings.repeatedOutsideDifferences) {
    for (let index = 0; index < settings.repeatedOutsideDifferences; index++)
      md.push(
        index === settings.repeatedOutsideDifferences - 1
          ? difference(id(OUTSIDE), [8 | (1 << 18), 0, 0, 0], [word(29), word(0x800000)])
          : difference(id(OUTSIDE), [4, 0, 0, 0], [word(index)]),
      )
  }
  const stage = (name: string, bytes: Buffer): OriginalEntitySource => ({
    sourceEntry: `Owned/Save/Current/maps/${MAP}/${name}`,
    bytes,
  })
  const inputs: OriginalMobileStateOptions = {
    aggregateSource: base.bundle.aggregateSource,
    mobileDifferences: md.length || settings.emptyStages ? stage('mobile.md', Buffer.concat(md)) : null,
    mobileDeletions: settings.reallocate
      ? stage('mobile.des', Buffer.from(id(OFF)))
      : settings.emptyStages
        ? stage('mobile.des', Buffer.alloc(0))
        : null,
    dynamicMobiles: settings.reallocate
      ? stage('mobile.mdy', Buffer.from(base.byGuid.get(OFF)!.bytes))
      : settings.emptyStages
        ? stage('mobile.mdy', Buffer.alloc(0))
        : null,
    mapPatch: { status: 'absent' },
    prototypes: base.options.prototypes,
  }
  const state = stateApi.prepareOriginalMobileState(inputs),
    prototypes = new Map(state.prototypes.map(row => [row.prototype, row]))
  const parsedSectors = base.bundle.sectorSources.map(row => sectors.parseOriginalSector(row.bytes, row.sourceEntry))
  const projected = projection.prepareOriginalEntityRegionFromCensus({
    mapName: MAP,
    loadedSectorRegion: base.options.loadedSectorRegion,
    census: projection.originalMobileStateCensus(state),
    prototypes,
    includeNonSpatialInventory: true,
    statics: parsedSectors.flatMap(sector =>
      sector.objects.map(record => ({ record, context: { sector: sector.sector, ordinal: record.ordinal } })),
    ),
    resolveArt: base.bundle.resolveArt,
  })
  const options = {
    mapName: MAP,
    sourceMapDirectory: PREFIX,
    loadedSectorRegion: base.options.loadedSectorRegion,
    sectors: parsedSectors,
    mobileState: state,
    prototypes,
    projectedEntities: projected.entities,
    staticDifferences: { status: 'absent' as const },
  }
  const census = api.prepareOriginalOverlayGroundCensus(options)
  const bundle = {
    sectorSources: base.bundle.sectorSources,
    aggregateSource: inputs.aggregateSource,
    mobileDifferences: inputs.mobileDifferences,
    mobileDeletions: inputs.mobileDeletions,
    dynamicMobiles: inputs.dynamicMobiles,
    prototypeSources: base.bundle.prototypeSources,
    resolveArt: base.bundle.resolveArt,
    projectedDocuments: new Map(projected.entities.map(row => [row.relativePath, clone(row.document)])),
  }
  return { base, state, inputs, options, projected, census, bundle }
}

test('overlay census preserves creation records while changed LOCATION, ART, null parent and owner list drive projection', () => {
  const f = fixture({ changed: true }),
    proof = api.verifyOriginalOverlayGroundCensusSourceBundle(f.census, f.bundle)
  assert.equal(f.census.version, 3)
  assert.equal(f.census.sourceProfile, 'native-mobile-overlays-v1')
  assert.equal(f.census.ordering, 'source-overlay-state-only')
  assert.equal(f.census.mobileState.identity, f.state.identity)
  assert.equal(f.census.mobileState.mobileDifferences!.recordCount, 2)
  const held = proof.objects.find(row => row.allocation?.guid === HELD)!,
    owner = proof.objects.find(row => row.allocation?.guid === OWNER)!
  assert.equal(held.record.sourceSha256, hash(f.base.byGuid.get(HELD)!.bytes))
  assert.equal(held.record.sourceEntry, f.base.bundle.aggregateSource.sourceEntry)
  assert.equal(held.record.fields.FLAGS, 0x1000)
  assert.equal(held.effectiveFields.FLAGS, 0)
  assert.equal(held.effectiveFields.ITEM_PARENT, null)
  assert.equal(held.projectedDocument.Item.parent, null)
  assert.deepEqual(held.projectedDocument.Base.location, [132, 262])
  assert.equal(held.census.nonSpatialInventory, false)
  const current = (held.projectedDocument.Visual.classes as { current: { rawId: number } }).current
  assert.equal(current.rawId, 0x60000001)
  assert.equal(held.effectiveFields.CURRENT_AID, 0x60000001)
  assert.deepEqual(owner.projectedDocument.Container.inventory, [])
  assert.equal(owner.effectiveFields.CONTAINER_INVENTORY_LIST_IDX, null)
  assert.equal(owner.record.fields.CONTAINER_INVENTORY_NUM, 1)
  assert.equal(held.census.allocationIndex, held.allocation!.index)
  assert.equal(held.census.epoch, 0)
  assert.equal(held.allocation!.fieldOrigins.ITEM_PARENT.stage, 'difference')
  assert.equal(held.allocation!.fieldOrigins.ITEM_PARENT.source.presence, 0)
  assert.equal(held.census.source.offset, held.record.source.offset)
  assert.equal(f.census.mobileState.allocations[held.allocation!.index]!.differences.length, 1)
})

test('deleted and reallocated GUIDs retain separate epochs and original MDY source spans without false resurrection', () => {
  const f = fixture({ reallocate: true }),
    proof = api.verifyOriginalOverlayGroundCensusSourceBundle(f.census, f.bundle)
  const history = proof.mobileState.allocations.filter(row => row.guid === OFF),
    active = proof.objects.find(row => row.allocation?.guid === OFF)!
  assert.equal(history.length, 2)
  assert.deepEqual(
    history.map(row => row.epoch),
    [0, 1],
  )
  assert.equal(history[0]!.terminal!.operation, 'delete')
  assert.equal(history[1]!.terminal === null, true)
  assert.equal(history[0]!.origin.stage, 'aggregate')
  assert.equal(history[1]!.origin.stage, 'dynamic')
  assert.equal(active.allocation === history[1], true)
  assert.equal(active.census.epoch, 1)
  assert.equal(active.census.ordinal, 0)
  assert.equal(active.record.sourceEntry, f.inputs.dynamicMobiles!.sourceEntry)
  assert.deepEqual(active.record.source, { offset: 0, length: f.inputs.dynamicMobiles!.bytes.byteLength })
  assert.equal(active.census.sourceSha256, hash(f.inputs.dynamicMobiles!.bytes))
  assert.equal(proof.objects.filter(row => row.allocation?.guid === OFF).length, 1)
  assert.equal(f.census.mobileState.allocations.length, 5)
  assert.equal(f.census.mobileState.events.length, 6)
})

test('unselected Extinct allocation and its prototype remain attested even though it has no projected entity', () => {
  const f = fixture({ extinctOutside: true }),
    proof = api.verifyOriginalOverlayGroundCensusSourceBundle(f.census, f.bundle)
  const removed = proof.mobileState.allocations.find(row => row.guid === OUTSIDE)!
  assert.equal(removed.terminal!.operation, 'extinct')
  assert.equal(removed.effectiveFields.FLAGS, 0x800000)
  assert.equal(f.census.mobileState.allocations.length, 4)
  assert.equal(
    proof.objects.some(row => row.allocation?.guid === OUTSIDE),
    false,
  )
  assert.equal(
    f.census.mobileState.events.some(row => row.operation === 'extinct' && row.guid === OUTSIDE),
    true,
  )
  assert.equal(
    f.census.prototypes.some(row => row.prototypeId === removed.prototype),
    true,
  )
  assert.equal(f.census.mobileState.allocations[removed.index]!.terminalEventIndex, removed.terminal!.index)
})

test('present empty MD DES and MDY sources differ from absent stages and require exact empty suppliers', () => {
  const empty = fixture({ emptyStages: true }),
    absent = fixture()
  const proof = api.verifyOriginalOverlayGroundCensusSourceBundle(empty.census, empty.bundle)
  assert.equal(
    proof.identity !== api.verifyOriginalOverlayGroundCensusSourceBundle(absent.census, absent.bundle).identity,
    true,
  )
  for (const field of ['mobileDifferences', 'mobileDeletions', 'dynamicMobiles'] as const) {
    assert.equal(empty.census.mobileState[field]!.byteLength, 0)
    assert.equal(empty.census.mobileState[field]!.recordCount, 0)
    assert.equal(empty.census.mobileState[field]!.sha256, hash(Buffer.alloc(0)))
    fault(() => api.verifyOriginalOverlayGroundCensusSourceBundle(empty.census, { ...empty.bundle, [field]: null }))
    fault(() =>
      api.verifyOriginalOverlayGroundCensusSourceBundle(absent.census, {
        ...absent.bundle,
        [field]: empty.bundle[field],
      }),
    )
  }
})

test('overlay proof is privately branded, deeply immutable and detached from all caller documents and bytes', () => {
  const f = fixture({ changed: true }),
    descriptor = clone(f.census),
    proof = api.verifyOriginalOverlayGroundCensusSourceBundle(descriptor, f.bundle)
  api.assertOriginalOverlayGroundCensusProof(proof)
  for (const value of [descriptor, { ...proof }, clone(proof)])
    fault(() => api.assertOriginalOverlayGroundCensusProof(value))
  const held = proof.objects.find(row => row.allocation?.guid === HELD)!,
    path = held.census.relativePath
  assert.equal(api.originalOverlayGroundCensusObject(proof, path) === held, true)
  assert.equal(api.matchesOriginalOverlayGroundCensusDocument(proof, path, held.projectedDocument), true)
  assert.equal(api.matchesOriginalOverlayGroundCensusDocument(proof, 'unknown', {}), false)
  const changed = clone(held.projectedDocument)
  changed.Base.offset = [71, 19]
  assert.equal(api.matchesOriginalOverlayGroundCensusDocument(proof, path, changed), false)
  for (const value of [
    proof,
    proof.census.mobileState,
    proof.census.mobileState.allocations,
    held.allocation,
    held.effectiveFields,
    held.allocation!.fieldOrigins,
    held.record.fields,
  ])
    assert.equal(Object.isFrozen(value), true)
  assert.equal(Reflect.set(held.effectiveFields, 'FLAGS', 99), false)
  const identity = proof.identity
  ;(descriptor as any).objects.length = 0
  f.inputs.mobileDifferences!.bytes.fill(0)
  f.bundle.projectedDocuments.get(path)!.Base.flags = ['Off']
  assert.equal(proof.identity, identity)
  assert.equal(proof.census.objects.length, 6)
  assert.equal(held.effectiveFields.FLAGS, 0)
  assert.equal(api.matchesOriginalOverlayGroundCensusDocument(proof, path, held.projectedDocument), true)
})

test('late ART callbacks cannot mutate captured suppliers, effective views or previously returned artwork', () => {
  const f = fixture({ changed: true }),
    sourceArt = f.bundle.resolveArt
  let calls = 0,
    previous: Record<string, unknown> | null = null
  const callback = (
    raw: number,
    _field: string,
    record: import('../src/maps/OriginalObject.cjs').OriginalObjectRecord,
  ) => {
    calls++
    assert.equal(Reflect.set(record.fields, 'FLAGS', 0x800000), false)
    if (previous) previous.frame = 99
    const result = { ...sourceArt(raw) }
    previous = result
    f.bundle.aggregateSource.bytes.fill(0)
    f.inputs.mobileDifferences!.bytes.fill(0)
    f.bundle.prototypeSources[0]!.bytes.fill(0)
    for (const doc of f.bundle.projectedDocuments.values()) doc.Base.flags = ['Off']
    return result
  }
  const proof = api.verifyOriginalOverlayGroundCensusSourceBundle(f.census, { ...f.bundle, resolveArt: callback })
  assert.ok(calls > 1)
  const held = proof.objects.find(row => row.allocation?.guid === HELD)!
  assert.equal(held.effectiveFields.FLAGS, 0)
  assert.equal((held.projectedDocument.Visual.classes as { current: { frame: number } }).current.frame, 0)
  assert.equal(proof.mobileState.aggregate.sourceSha256, f.census.mobileState.aggregate.sha256)
})

test('source hashes are checked before callbacks for aggregate overlays SEC and complete prototype closure', () => {
  for (const kind of [
    'aggregateSource',
    'mobileDifferences',
    'mobileDeletions',
    'dynamicMobiles',
    'sectorSources',
    'prototypeSources',
  ] as const) {
    const f = fixture({ changed: true, reallocate: true })
    let calls = 0
    const changed =
      kind === 'sectorSources' || kind === 'prototypeSources'
        ? f.bundle[kind].map(row => ({ ...row, bytes: Buffer.from(row.bytes) }))
        : { ...f.bundle[kind]!, bytes: Buffer.from(f.bundle[kind]!.bytes) }
    if (Array.isArray(changed)) changed[0]!.bytes[0] ^= 1
    else changed.bytes[0] ^= 1
    fault(() =>
      api.verifyOriginalOverlayGroundCensusSourceBundle(f.census, {
        ...f.bundle,
        [kind]: changed,
        resolveArt: raw => {
          calls++
          return f.base.bundle.resolveArt(raw)
        },
      }),
    )
    assert.equal(calls, 0)
  }
})

test('forged allocation hashes histories and projected creation identities cannot mint source proof', () => {
  const f = fixture({ changed: true, reallocate: true })
  const mutations: ((value: any) => void)[] = [
    value => {
      value.mobileState.identity = '0'.repeat(64)
    },
    value => {
      value.mobileState.allocations[0].effectiveFieldsSha256 = '0'.repeat(64)
    },
    value => {
      value.mobileState.allocations[0].ownFieldsSha256 = '0'.repeat(64)
    },
    value => {
      value.mobileState.allocations[0].fieldOriginsSha256 = '0'.repeat(64)
    },
    value => {
      value.mobileState.allocations.pop()
    },
    value => {
      value.mobileState.events.pop()
    },
    value => {
      value.mobileState.allocations[4].epoch = 0
    },
    value => {
      value.mobileState.allocations[4].creation.source.offset++
    },
    value => {
      value.mobileState.allocations[2].differences[0].sourceSha256 = '0'.repeat(64)
    },
    value => {
      value.mobileState.events[4].sourceSha256 = '0'.repeat(64)
    },
    value => {
      value.objects.find((row: any) => row.epoch === 1).allocationIndex = 1
    },
    value => {
      value.objects[0].sourceSha256 = '0'.repeat(64)
    },
    value => {
      value.objects[0].projectedDocumentSha256 = '0'.repeat(64)
    },
    value => {
      value.objects.reverse()
    },
  ]
  for (const mutate of mutations) {
    const changed = clone(f.census)
    mutate(changed)
    fault(() => api.verifyOriginalOverlayGroundCensusSourceBundle(changed, f.bundle))
  }
})

test('selected documents complete source inventories and state-captured prototypes are exact', () => {
  const f = fixture({ changed: true }),
    path = f.census.objects[0]!.relativePath
  for (const kind of ['missing-doc', 'extra-doc', 'modified-doc', 'missing-prototype', 'extra-prototype'] as const) {
    const docs = new Map([...f.bundle.projectedDocuments].map(([key, value]) => [key, clone(value)])),
      prototypes = [...f.bundle.prototypeSources]
    if (kind === 'missing-doc') docs.delete(path)
    if (kind === 'extra-doc') docs.set('Unbound/extra.json', {})
    if (kind === 'modified-doc') docs.get(path)!.Base.nameIndex = 999
    if (kind === 'missing-prototype') prototypes.pop()
    if (kind === 'extra-prototype') prototypes.push({ ...prototypes[0]!, sourceEntry: 'Owned/proto/alias.pro' })
    fault(() =>
      api.verifyOriginalOverlayGroundCensusSourceBundle(f.census, {
        ...f.bundle,
        prototypeSources: prototypes,
        projectedDocuments: docs,
      }),
    )
  }
  const prototypes = new Map(f.options.prototypes),
    first = clone(prototypes.values().next().value!)
  ;(first.fields as Record<string, unknown>).FLAGS = 99
  prototypes.set(first.prototype, first)
  fault(() => api.prepareOriginalOverlayGroundCensus({ ...f.options, prototypes }))
  fault(() => api.prepareOriginalOverlayGroundCensus({ ...f.options, mobileState: clone(f.state) }))
})

test('inconsistent final parent list and Inventory fields reject instead of repairing source ownership', () => {
  const f = fixture(),
    id = f.base.byGuid.get(HELD)!.bytes.subarray(28, 52)
  // Parent clear alone leaves both native Inventory and the owner's held list.
  const inputs = {
    ...f.inputs,
    mobileDifferences: {
      sourceEntry: `Owned/Save/Current/maps/${MAP}/mobile.md`,
      bytes: difference(id, [0, 0, 2, 0], [Buffer.from([0])]),
    },
  }
  const state = stateApi.prepareOriginalMobileState(inputs),
    prototypes = new Map(state.prototypes.map(row => [row.prototype, row]))
  fault(() =>
    projection.prepareOriginalEntityRegionFromCensus({
      mapName: MAP,
      loadedSectorRegion: f.options.loadedSectorRegion,
      census: projection.originalMobileStateCensus(state),
      prototypes,
      includeNonSpatialInventory: true,
      resolveArt: f.base.bundle.resolveArt,
    }),
  )
})

test('version two and version three readers and proof brands remain separate', () => {
  const f = fixture(),
    proof = api.verifyOriginalOverlayGroundCensusSourceBundle(f.census, f.bundle)
  fault(() => api.readOriginalOverlayGroundCensus(f.base.census))
  assert.throws(
    () => native.readOriginalNativeGroundCensus(f.census),
    /invalid native descriptor identity|exact plain data/,
  )
  assert.throws(() => native.assertOriginalNativeGroundCensusProof(proof), /unminted native source proof/)
  fault(() =>
    api.assertOriginalOverlayGroundCensusProof(
      native.verifyOriginalNativeGroundCensusSourceBundle(f.base.census, f.base.bundle),
    ),
  )
})

test('map.patch and static DIF scope must remain explicit absent declarations', () => {
  const f = fixture()
  for (const field of ['mapPatch', 'staticDifferences'] as const) {
    const changed = clone(f.census) as any
    changed.mobileState[field] = { status: 'present' }
    fault(() => api.readOriginalOverlayGroundCensus(changed))
    changed.mobileState[field] = { status: 'absent', source: 'ignored' }
    fault(() => api.readOriginalOverlayGroundCensus(changed))
  }
  fault(() => api.prepareOriginalOverlayGroundCensus({ ...f.options, staticDifferences: { status: 'present' } as any }))
})

test('structural reader rejects accessors proxies sparse arrays and forged metadata without running getters', () => {
  const f = fixture()
  let reads = 0
  const accessor = clone(f.census)
  Object.defineProperty(accessor.mobileState.allocations[0]!, 'guid', {
    get() {
      reads++
      return OUTSIDE
    },
    enumerable: true,
  })
  fault(() => api.readOriginalOverlayGroundCensus(accessor))
  assert.equal(reads, 0)
  const proxy = new Proxy(f.census, {
    get() {
      reads++
      throw Error('No trap')
    },
    getPrototypeOf() {
      reads++
      throw Error('No prototype trap')
    },
  })
  fault(() => api.readOriginalOverlayGroundCensus(proxy))
  assert.equal(reads, 0)
  const sparse = clone(f.census) as any
  delete sparse.mobileState.allocations[0]
  fault(() => api.readOriginalOverlayGroundCensus(sparse))
  for (const input of [null, {}, 'invalid json', { ...f.census, unrelated: true }])
    fault(() => api.readOriginalOverlayGroundCensus(input))
  const text = JSON.stringify(f.census)
  assert.equal(api.readOriginalOverlayGroundCensus(text).mobileState.identity, f.state.identity)
  assert.equal(api.readOriginalOverlayGroundCensus(Buffer.from(text)).objects.length, 6)
})

test('asynchronous proxy and accessor-bearing ART output rejects without partial proof', () => {
  const f = fixture()
  for (const callback of [() => Promise.resolve({}), () => new Proxy({}, {}), () => ({ then() {} })]) {
    fault(() =>
      api.verifyOriginalOverlayGroundCensusSourceBundle(f.census, { ...f.bundle, resolveArt: callback as any }),
    )
  }
  let reads = 0
  const art = Object.create(null)
  Object.defineProperty(art, 'type', {
    get() {
      reads++
      return 'Item'
    },
    enumerable: true,
  })
  fault(() => api.verifyOriginalOverlayGroundCensusSourceBundle(f.census, { ...f.bundle, resolveArt: () => art }))
  assert.equal(reads, 0)
})

test('ten thousand unselected updates remain byte-attested with exact event and allocation ownership', () => {
  const count = 10000,
    f = fixture({ repeatedOutsideDifferences: count })
  const proof = api.verifyOriginalOverlayGroundCensusSourceBundle(f.census, f.bundle)
  api.assertOriginalOverlayGroundCensusProof(proof)
  const allocation = proof.mobileState.allocations.find(row => row.guid === OUTSIDE)!,
    metadata = proof.census.mobileState.allocations[allocation.index]!
  assert.equal(allocation.differences.length, count)
  assert.equal(metadata.differences.length, count)
  assert.equal(allocation.effectiveFields.OFFSET_X, count - 2)
  assert.equal(allocation.effectiveFields.OFFSET_Y, 29)
  assert.equal(allocation.terminal!.operation, 'extinct')
  assert.equal(allocation.terminal!.ordinal, count - 1)
  assert.equal(metadata.terminalEventIndex, allocation.terminal!.index)
  assert.deepEqual(
    allocation.latestDifferenceMasks!.map(section => section.mask),
    [[8 | (1 << 18), 0], [0], [0]],
  )
  assert.equal(
    proof.objects.some(row => row.allocation?.guid === OUTSIDE),
    false,
  )
  assert.equal(proof.census.mobileState.mobileDifferences!.recordCount, count)
  assert.equal(proof.census.mobileState.mobileDifferences!.sha256, hash(f.bundle.mobileDifferences!.bytes))
  const events = proof.census.mobileState.events.filter(row => row.operation === 'difference')
  assert.equal(events.length, count)
  let offset = 0
  for (let index = 0; index < count; index++) {
    const row = metadata.differences[index]!,
      event = events[index]!
    assert.equal(row.ordinal, index)
    assert.equal(row.source.offset, offset)
    assert.equal(event.ordinal, index)
    assert.equal(event.allocationIndex, allocation.index)
    assert.equal(event.epoch, 0)
    assert.equal(event.sourceSha256, row.sourceSha256)
    offset += row.source.length
  }
  assert.equal(offset, f.bundle.mobileDifferences!.bytes.byteLength)
  assert.equal(Object.isFrozen(allocation.differences), true)
  // Identical global ordinal/span/hash inventories do not permit attaching a
  // difference to another allocation: event ownership remains independently
  // checked even for the final row of a long history.
  const forged = clone(f.census),
    original = forged.mobileState.allocations.find(row => row.guid === OUTSIDE)!
  const other = forged.mobileState.allocations.find(row => row.guid === OFF)!
  ;(other.differences as Array<(typeof other.differences)[number]>).push(
    (original.differences as Array<(typeof original.differences)[number]>).pop()!,
  )
  fault(() => api.readOriginalOverlayGroundCensus(forged))
})
