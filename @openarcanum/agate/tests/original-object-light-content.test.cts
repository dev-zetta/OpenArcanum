// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored PRO/MOB bytes. No retail source, renderer or live
// notification/bootstrap admission follows from these field-envelope cases.
const { test, before } = require('node:test') as typeof import('node:test')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const esbuild = require('esbuild') as typeof import('esbuild')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
const root = path.resolve(__dirname, '../../..')
let api: typeof import('../dist-types/server/authority/OriginalObjectLightContent') &
  typeof import('../dist-types/shared/render/LightProjection')
before(async () => {
  const built = await esbuild.build({
    stdin: {
      contents:
        'export * from "./server/authority/OriginalObjectLightContent"; export * from "./shared/render/LightProjection";',
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-object-light-content.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const NAMES = [
  'LIGHT_FLAGS',
  'LIGHT_AID',
  'LIGHT_COLOR',
  'OVERLAY_LIGHT_FLAGS',
  'OVERLAY_LIGHT_AID',
  'OVERLAY_LIGHT_COLOR',
] as const
function oid(tag: number, id = 0) {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(tag)
  bytes.writeUInt32LE(id, 8)
  return formats.decodeOriginalObjectId(bytes)
}
function array(values: readonly { slot: number; value: number }[]) {
  const mask: number[] = [0],
    entries = values.map(({ slot, value }) => {
      mask[slot >>> 5] = ((mask[slot >>> 5] || 0) | (1 << (slot & 31))) >>> 0
      const bytes = Buffer.alloc(4)
      bytes.writeUInt32LE(value >>> 0)
      return { slot, bytes: bytes.toString('hex'), value: bytes.toString('hex') }
    })
  return { kind: 'sparse-array', elementSize: 4, serializedBitsetId: 29, mask, entries }
}
const dense = (values: readonly number[]) => array(values.map((value, slot) => ({ slot, value })))
function fixture(
  fields: Record<string, unknown> = {},
  storage: 'prototype' | 'mobile' | 'static' = 'mobile',
  type = 'Generic',
  prototype = 15095,
) {
  const schema = formats.ORIGINAL_OBJECT_SCHEMAS.find(row => row.name === type)!,
    values: Record<string, unknown> = {},
    sections: any[] = []
  for (const section of schema.sections) {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    for (const [bit, field] of section.fields.entries())
      if (storage === 'prototype' || Object.hasOwn(fields, field.name)) {
        values[field.name] = Object.hasOwn(fields, field.name) ? fields[field.name] : field.storage === 'i' ? 0 : null
        mask[bit >>> 5] = (mask[bit >>> 5] | (1 << (bit & 31))) >>> 0
      }
    sections.push({ name: section.name, mask, source: { offset: 0, length: 0 } })
  }
  const original: any = {
    format: 'openarcanum-original-object',
    version: 119,
    storage,
    sourceEntry: `owned/${prototype}.${storage === 'prototype' ? 'pro' : 'mob'}`,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype,
    type,
    typeId: schema.typeId,
    prototypeId: storage === 'prototype' ? oid(-1) : oid(1, prototype),
    serializedId: storage === 'prototype' ? oid(1, prototype) : oid(2, 1),
    fieldCount: storage === 'prototype' ? null : Object.keys(values).length,
    sections,
    fields: values,
    fieldSpans: {},
  }
  const bytes = formats.encodeOriginalObject(original),
    record = formats.parseOriginalObject(bytes, { storage, sourceEntry: original.sourceEntry })
  return { bytes, record }
}
function explicit() {
  return {
    LIGHT_FLAGS: -2147483647,
    LIGHT_AID: -1,
    LIGHT_COLOR: 0x123456,
    OVERLAY_LIGHT_FLAGS: dense([0, 1, 2, 0x80000000]),
    OVERLAY_LIGHT_AID: dense([0, 0xffffffff, 0x70000000, 0x12345678]),
    OVERLAY_LIGHT_COLOR: dense([0, 0xffffff, 0x112233, 0xabcdef]),
  }
}
function capture(fields: Record<string, unknown> = explicit()) {
  const mob = fixture(fields),
    pro = fixture({}, 'prototype')
  return { mob, pro, envelope: api.captureOriginalObjectLightEnvelope(mob.record, pro.record) }
}

test('five exact-present slots retain unsigned words, literal zero AID and FFFFFFFF independently', () => {
  const f = capture(),
    slots = api.resolveOriginalObjectLightSlots(f.envelope)
  assert.deepEqual(slots, [
    { slot: -1, aid: 0xffffffff, flags: 0x80000001, color: 0x123456 },
    { slot: 0, aid: 0, flags: 0, color: 0 },
    { slot: 1, aid: 0xffffffff, flags: 1, color: 0xffffff },
    { slot: 2, aid: 0x70000000, flags: 2, color: 0x112233 },
    { slot: 3, aid: 0x12345678, flags: 0x80000000, color: 0xabcdef },
  ])
  assert.equal(Object.isFrozen(slots), true)
  assert.equal(slots.every(Object.isFrozen), true)
  assert.equal(f.envelope.record.sourceSha256, f.mob.record.sourceSha256)
  assert.equal(f.envelope.prototype.sourceSha256, f.pro.record.sourceSha256)
})
test('whole-field inheritance preserves own null arrays and sparse holes as literal zero DWORDs', () => {
  const fields = explicit()
  delete (fields as any).LIGHT_FLAGS
  fields.OVERLAY_LIGHT_AID = null as any
  const mob = fixture(fields),
    pro = fixture(explicit(), 'prototype'),
    f = { envelope: api.captureOriginalObjectLightEnvelope(mob.record, pro.record) }
  assert.deepEqual(f.envelope.fields.LIGHT_FLAGS.own, { present: false })
  const nullField = f.envelope.fields.OVERLAY_LIGHT_AID.own
  assert.equal(nullField.present && nullField.value === null, true)
  assert.equal(nullField.present && nullField.source.presence, 0)
  const slots = api.resolveOriginalObjectLightSlots(f.envelope)
  assert.equal(slots[0]!.flags, 0x80000001)
  assert.deepEqual(
    slots.slice(1).map(row => row.aid),
    [0, 0, 0, 0],
  )
  const sparseFields = explicit()
  sparseFields.OVERLAY_LIGHT_AID = array([
    { slot: 0, value: 0 },
    { slot: 3, value: 9 },
  ])
  const sparse = capture(sparseFields).envelope.fields.OVERLAY_LIGHT_AID.own
  assert.equal(
    sparse.present && sparse.value !== null && typeof sparse.value !== 'number' && sparse.value.entries.length,
    2,
  )
  const sparseMob = fixture(sparseFields)
  assert.deepEqual(
    api
      .resolveOriginalObjectLightSlots(api.captureOriginalObjectLightEnvelope(sparseMob.record, pro.record))
      .slice(1)
      .map(row => row.aid),
    [0, 0, 0, 9],
  )
  const inherited = fixture({}),
    inheritedSlots = api.resolveOriginalObjectLightSlots(
      api.captureOriginalObjectLightEnvelope(inherited.record, pro.record),
    )
  assert.deepEqual(
    inheritedSlots,
    api.resolveOriginalObjectLightSlots(api.captureOriginalObjectLightEnvelope(pro.record, pro.record)),
  )
  assert.equal(inheritedSlots[2]!.aid, 0xffffffff)
})
test('prototype null and sparse defaults use the same native zero-element accessor', () => {
  const fields = explicit()
  fields.OVERLAY_LIGHT_AID = null as any
  fields.OVERLAY_LIGHT_FLAGS = array([{ slot: 3, value: 5 }])
  const pro = fixture(fields, 'prototype'),
    mob = fixture({})
  const slots = api.resolveOriginalObjectLightSlots(api.captureOriginalObjectLightEnvelope(mob.record, pro.record))
  assert.deepEqual(
    slots.slice(1).map(row => row.aid),
    [0, 0, 0, 0],
  )
  assert.deepEqual(
    slots.slice(1).map(row => row.flags),
    [0, 0, 0, 5],
  )
})
test('the envelope detaches sparse rows, masks, spans and all source metadata', () => {
  const mob = fixture(explicit()),
    pro = fixture({}, 'prototype'),
    mutable: any = structuredClone(mob.record)
  const envelope = api.captureOriginalObjectLightEnvelope(mutable, pro.record),
    before = api.resolveOriginalObjectLightSlots(envelope)
  mutable.fields.OVERLAY_LIGHT_AID.entries[0].bytes = 'ffffffff'
  mutable.fields.OVERLAY_LIGHT_AID.entries[0].value = 'ffffffff'
  mutable.fields.OVERLAY_LIGHT_AID.mask[0] = 0
  mutable.fieldSpans.LIGHT_FLAGS.offset = 999
  mutable.sourceEntry = 'changed'
  assert.deepEqual(api.resolveOriginalObjectLightSlots(envelope), before)
  const field = envelope.fields.OVERLAY_LIGHT_AID.own
  assert.equal(
    field.present && typeof field.value === 'object' && field.value !== null && Object.isFrozen(field.value.entries[0]),
    true,
  )
  assert.equal(field.present && Object.isFrozen(field.source), true)
  assert.equal(Object.isFrozen(envelope.fields), true)
  assert.equal(Object.isFrozen(envelope.record.source), true)
})
test('the byte-backed Food-from-Generic physical layout keeps its instance type and prototype identity', () => {
  const mob = fixture(explicit(), 'mobile', 'Food'),
    pro = fixture({}, 'prototype', 'Generic')
  const envelope = api.captureOriginalObjectLightEnvelope(mob.record, pro.record)
  assert.equal(envelope.type, 'Food')
  assert.equal(envelope.prototypeId, 15095)
  assert.equal(api.resolveOriginalObjectLightSlots(envelope).length, 5)
  assert.throws(
    () => api.captureOriginalObjectLightEnvelope(mob.record, fixture({}, 'prototype', 'Npc').record),
    /layout/,
  )
  assert.throws(
    () => api.captureOriginalObjectLightEnvelope(mob.record, fixture({}, 'prototype', 'Generic', 15096).record),
    /identity/,
  )
})
test('source hashes, own presence and opaque sparse identity contribute to envelope identity', () => {
  const f = capture(),
    changed: any = structuredClone(f.mob.record)
  changed.sourceSha256 = 'f'.repeat(64)
  assert.notEqual(api.captureOriginalObjectLightEnvelope(changed, f.pro.record).identity, f.envelope.identity)
  const next: any = structuredClone(f.mob.record)
  next.fields.OVERLAY_LIGHT_AID.serializedBitsetId++
  assert.notEqual(api.captureOriginalObjectLightEnvelope(next, f.pro.record).identity, f.envelope.identity)
  const inherited = fixture({}),
    a = api.captureOriginalObjectLightEnvelope(inherited.record, f.pro.record)
  assert.notEqual(a.identity, f.envelope.identity)
})
test('sparse mask, raw bytes/value disagreement and non-four-byte storage reject before minting', () => {
  const f = capture()
  for (const mutate of [
    (r: any) => {
      r.fields.OVERLAY_LIGHT_AID.entries[0].value = 'ffffffff'
    },
    (r: any) => {
      r.fields.OVERLAY_LIGHT_AID.mask[0] = 1
    },
    (r: any) => {
      r.fields.OVERLAY_LIGHT_AID.elementSize = 8
    },
    (r: any) => {
      r.fields.OVERLAY_LIGHT_AID.entries[0].slot = 1
    },
  ]) {
    const bad = structuredClone(f.mob.record)
    mutate(bad)
    assert.throws(() => api.captureOriginalObjectLightEnvelope(bad, f.pro.record), /sparse|four-byte/)
  }
})
test('source accessors and proxies cannot execute while raw field metadata is captured', () => {
  const f = capture()
  let reads = 0
  const accessor: any = structuredClone(f.mob.record)
  Object.defineProperty(accessor.fields, 'LIGHT_FLAGS', {
    get(): never {
      reads++
      throw Error('unreachable')
    },
  })
  assert.throws(() => api.captureOriginalObjectLightEnvelope(accessor, f.pro.record), /accessor/)
  const bad: any = structuredClone(f.mob.record)
  bad.fields.OVERLAY_LIGHT_AID = new Proxy(bad.fields.OVERLAY_LIGHT_AID, {
    get(): never {
      reads++
      throw Error('unreachable')
    },
  })
  assert.throws(() => api.captureOriginalObjectLightEnvelope(bad, f.pro.record), /nonproxy/)
  assert.equal(reads, 0)
})
test('cloned envelopes cannot mint slot authority and source records remain byte-identical', () => {
  const f = capture(),
    beforeMob = Buffer.from(f.mob.bytes),
    beforePro = Buffer.from(f.pro.bytes)
  assert.throws(() => api.resolveOriginalObjectLightSlots({ ...f.envelope }), /unminted/)
  assert.throws(() => api.assertOriginalObjectLightEnvelope(structuredClone(f.envelope)), /unminted/)
  assert.deepEqual(formats.encodeOriginalObject(f.mob.record), beforeMob)
  assert.deepEqual(formats.encodeOriginalObject(f.pro.record), beforePro)
  assert.deepEqual(api.ORIGINAL_OBJECT_LIGHT_FIELD_NAMES, NAMES)
})

const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
function catalogFixture() {
  const files = new Map<string, Buffer>()
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const pro = fixture(explicit(), 'prototype'),
    mob = fixture({ LOCATION: { kind: 'int64', low: 13, high: 7 } })
  assert.equal(mob.record.serializedId.kind, 'guid')
  if (mob.record.serializedId.kind !== 'guid') throw Error('Owned mobile GUID required')
  const sourcePath = 'Owned/Sector/0/0/Generic/' + mob.record.serializedId.id + '.json'
  const converted: any = {
    Base: { prototype: 15095, location: [7, 13] },
    Visual: { classes: { current: { type: 'Item', stage: 'NorthEast', resource: 'owned.ART' } } },
  }
  const descriptor: any = {
    format: 'openarcanum-original-object-lights',
    version: 1,
    profile: 'native-object-light-fields-v1',
    prototypes: [
      {
        source: { ...put('source/pro.pro', pro.bytes), sourceEntry: pro.record.sourceEntry },
        converted: put('Prototypes/Generic/15095.json', { Base: { type: 'Generic' } }),
      },
    ],
    sectors: [],
    owners: [
      {
        mapId: 'Owned',
        sourcePath,
        kind: 'source',
        source: {
          kind: 'mobile',
          file: { ...put('source/owned.mob', mob.bytes), sourceEntry: mob.record.sourceEntry },
        },
        converted: put(sourcePath, converted),
      },
    ],
    art: null,
  }
  const reader = {
    async readBytes(name: string) {
      const bytes = files.get(name)
      return bytes && Buffer.from(bytes)
    },
  }
  const rewrite = (ref: { path: string; sha256: string }, change: (value: any) => void) => {
    const value = JSON.parse(files.get(ref.path)!.toString('utf8'))
    change(value)
    Object.assign(ref, put(ref.path, value))
  }
  return {
    files,
    put,
    pro,
    mob,
    sourcePath,
    descriptor,
    reader,
    rewrite,
    async load() {
      const content = await api.loadOriginalObjectLightContent(descriptor, reader)
      if (!content) throw Error('Expected light content')
      return content
    },
  }
}
function addArt(f: ReturnType<typeof catalogFixture>, duplicateColorKey = false) {
  const raw = Buffer.alloc(132 + 1024 + 56 + 4)
  raw.writeUInt32LE(1, 0)
  raw.writeInt32LE(10, 4)
  raw.writeUInt32LE(8, 8)
  raw.writeUInt32LE(1, 12)
  raw.writeInt32LE(2, 32)
  raw.writeUInt32LE(0x00112233, 136)
  for (let index = 0; index < 2; index++) {
    const at = 132 + 1024 + 28 * index
    raw.writeUInt32LE(2, at)
    raw.writeUInt32LE(1, at + 4)
    raw.writeUInt32LE(2, at + 8)
    raw.writeInt32LE(4 + index, at + 12)
    raw.writeInt32LE(-2 - index, at + 16)
    raw.writeInt32LE(-7 - index, at + 20)
    raw.writeInt32LE(9 + index, at + 24)
  }
  raw.set(duplicateColorKey ? [2, 0, 0, 2] : [1, 0, 0, 1], raw.length - 4)
  const sourceEntry = 'art/light/owned-mask.art',
    resourcePath = 'Original/light/owned-mask'
  const built = buildArtAtlases(raw, sourceEntry, resourcePath),
    sheet = built.sheets[0]!,
    prefix = 'Gfx/2D/' + resourcePath
  const declaration = {
    lightNames: {
      ...f.put('source/light.mes', Buffer.from('{0}{owned-mask}\r\n')),
      sourceEntry: 'art/light/light.mes',
    },
    records: [
      {
        source: { ...f.put('source/owned-mask.art', raw), sourceEntry },
        resourcePath,
        meta: f.put(prefix + '/Meta.json', built.meta),
        stages: [
          {
            rotation: 0,
            stage: f.put(prefix + '/0/North/Stage.json', sheet.stage),
            texture: f.put(prefix + '/0/North/Sprite.png', sheet.png),
          },
        ],
      },
    ],
  }
  f.descriptor.art = declaration
  return { raw, built, declaration }
}
function addZeroArt(f: ReturnType<typeof catalogFixture>, count = 1) {
  const light = addArt(f),
    raw = Buffer.alloc(132 + 1024 + count * 28 + count * 2)
  raw.writeUInt32LE(1)
  raw.writeInt32LE(8, 4)
  raw.writeUInt32LE(8, 8)
  raw.writeUInt32LE(1, 12)
  raw.writeInt32LE(count, 32)
  raw.writeUInt32LE(0x005588cc, 136)
  for (let frame = 0; frame < count; frame++) {
    const at = 1156 + frame * 28
    raw.writeUInt32LE(2, at)
    raw.writeUInt32LE(1, at + 4)
    raw.writeUInt32LE(2, at + 8)
    raw.writeInt32LE(1, at + 12)
    raw.writeInt32LE(1, at + 16)
    raw.writeInt32LE(-2, at + 20)
    raw.writeInt32LE(3, at + 24)
    raw.set([1, 0], 1156 + count * 28 + frame * 2)
  }
  const resourcePath = 'Original/tile/ownbse0a',
    sourceEntry = 'Arcanum/art/tile/ownbse0a.art'
  const built = buildArtAtlases(raw, sourceEntry, resourcePath),
    sheet = built.sheets[0]!,
    prefix = 'Gfx/2D/' + resourcePath
  const literalZero = {
    tileNames: {
      ...f.put('source/tilename.mes', Buffer.from('{0}{drt/n 0}\r\n{300}{own 3}\r\n')),
      sourceEntry: 'art/tile/tilename.mes',
    },
    source: { ...f.put('source/zero.art', raw), sourceEntry },
    resourcePath,
    meta: f.put(prefix + '/Meta.json', built.meta),
    stages: [
      {
        rotation: 0,
        stage: f.put(prefix + '/0/North/Stage.json', sheet.stage),
        texture: f.put(prefix + '/0/North/Sprite.png', sheet.png),
      },
    ],
  }
  f.descriptor.art = { ...light.declaration, literalZero }
  return { raw, literalZero }
}
test('absent light catalog performs no reads and cloned content cannot mint authority', async () => {
  assert.equal(await api.loadOriginalObjectLightContent(null, undefined as never), null)
  const content = await catalogFixture().load()
  assert.throws(() => api.assertOriginalObjectLightContent({ ...content }), /unminted/)
})
test('whole raw suppliers join a GUID owner to exact converted JSON and inherited canonical PRO type', async () => {
  const f = catalogFixture(),
    before = structuredClone(f.descriptor),
    content = await f.load(),
    owner = content.owner(f.sourcePath)!
  assert.equal(owner.kind, 'source')
  assert.equal(owner.type, 'Generic')
  assert.deepEqual(owner.location, [7, 13])
  assert.equal(owner.rawObjectId, f.mob.record.serializedId.raw)
  assert.equal(owner.envelope.record.sourceSha256, f.mob.record.sourceSha256)
  assert.equal(owner.converted.sha256, f.descriptor.owners[0].converted.sha256)
  assert.equal(owner.converted.prototype!.sha256, f.descriptor.prototypes[0].converted.sha256)
  assert.deepEqual(owner.converted.currentArt, { type: 'Item', stage: 'NorthEast', resource: 'owned.ART' })
  assert.equal(owner.currentAid, 0)
  assert.equal(Object.hasOwn(owner.converted.currentArt!, 'rawId'), false)
  assert.equal(Object.isFrozen(owner.converted.currentArt), true)
  assert.equal(content.owner('other/file.json'), null)
  assert.deepEqual(f.descriptor, before)
})
test('owner joins reject changed bytes, prototype/pose/GUID mismatches and present wrong main rawAID', async () => {
  const changed = catalogFixture()
  changed.files.get(changed.descriptor.owners[0].source.file.path)![0] ^= 1
  await assert.rejects(changed.load(), /source hash differs/)
  for (const mutate of [
    (raw: any) => {
      raw.Base.prototype = 15096
    },
    (raw: any) => {
      raw.Base.location = [13, 7]
    },
    (raw: any) => {
      raw.Base.guid = 'wrong'
    },
    (raw: any) => {
      raw.Visual.classes.current.rawId = 1
    },
  ]) {
    const f = catalogFixture()
    f.rewrite(f.descriptor.owners[0].converted, mutate)
    await assert.rejects(f.load(), /differs/)
  }
  const pathMismatch = catalogFixture()
  pathMismatch.descriptor.owners[0].sourcePath = 'Owned/wrong.json'
  await assert.rejects(pathMismatch.load(), /raw GUID/)
})
test('declarations snapshot before awaits and reject proxy bytes before intrinsic byte access', async () => {
  const f = catalogFixture(),
    before = structuredClone(f.descriptor)
  let mutated = false
  const content = await api.loadOriginalObjectLightContent(f.descriptor, {
    async readBytes(name) {
      if (!mutated) {
        mutated = true
        f.descriptor.owners[0].mapId = 'changed'
        f.descriptor.owners[0].converted.sha256 = 'f'.repeat(64)
      }
      return f.files.get(name)
    },
  })
  assert.equal(content!.owners[0]!.mapId, before.owners[0].mapId)
  const fresh = catalogFixture()
  let accesses = 0
  await assert.rejects(
    api.loadOriginalObjectLightContent(fresh.descriptor, {
      async readBytes() {
        return new Proxy(Buffer.alloc(2), {
          get(_target, name) {
            if (name === 'then') return undefined
            accesses++
            throw Error('unexpected proxy access')
          },
        })
      },
    }),
    /nonproxy source bytes/,
  )
  assert.equal(accesses, 0)
})
test('source Light ART supplies exact frame metadata, new-frame motion and pinned atlas resource identity', async () => {
  const f = catalogFixture(),
    a = addArt(f),
    content = await f.load(),
    first = content.art(0x90000000),
    next = content.art(0x90001000)
  assert.equal(first.fps, 10)
  assert.equal(first.numFrames, 2)
  assert.deepEqual(first.frameOffset, [-7, 9])
  assert.deepEqual(next.frameOffset, [-8, 10])
  assert.deepEqual(next.hotspot, [5, -3])
  assert.equal(next.sourceSha256, hash(a.raw))
  assert.equal(next.frame, 1)
  assert.equal(next.metaSha256, a.declaration.records[0]!.meta.sha256)
  assert.equal(next.stageSha256, a.declaration.records[0]!.stages[0]!.stage.sha256)
  assert.equal(next.textureSha256, a.declaration.records[0]!.stages[0]!.texture.sha256)
  assert.equal(Object.isFrozen(next), true)
  assert.equal(Object.isFrozen(next.frameOffset), true)
  assert.throws(() => content.art(0), /unresolved/)
  assert.throws(() => content.art(0xffffffff), /live unsigned/)
  assert.throws(() => content.art(0x90002000), /outside actual source ART/)
})
test('explicit whole SEC suppliers preserve ordered static light words and transpose only sector metadata', async () => {
  const f = catalogFixture(),
    words = Buffer.alloc(4 + 96 + 4096 * 4 + 12)
  words.writeUInt32LE(2)
  for (let ordinal = 0; ordinal < 2; ordinal++) {
    const at = 4 + ordinal * 48
    words.writeUInt32LE(0x12340000 + ordinal, at)
    words.writeUInt32LE(0xabcd0000 + ordinal, at + 4)
    words.writeUInt32LE(10 + ordinal, at + 8)
    words.writeUInt32LE(20 + ordinal, at + 12)
    words.writeInt32LE(-3, at + 16)
    words.writeInt32LE(4, at + 20)
    words.writeUInt32LE(0x80000001 + ordinal, at + 24)
    words.writeUInt32LE(0x90000000 + ordinal * 4096, at + 28)
    words.set([0xab, 0xcd, 0xef, 0x77], at + 32)
    words.writeUInt32LE(0x87654321, at + 36)
    words.writeInt32LE(-1, at + 40)
    words.writeUInt32LE(0xfedcba98, at + 44)
  }
  words.writeUInt32LE(1, 4 + 96 + 4096 * 4)
  words.writeUInt32LE(0xaa0000, 8 + 96 + 4096 * 4)
  f.descriptor.sectors = [
    { mapId: 'Owned', source: { ...f.put('source/lights.sec', words), sourceEntry: 'maps/Owned/201326596.sec' } },
  ]
  const content = await f.load(),
    sector = content.sectors[0]!
  assert.deepEqual(sector.runtimeSector, [3, 4])
  assert.equal(sector.sourceSha256, hash(words))
  assert.equal(sector.metadata, null)
  assert.equal(content.summary.staticLights, 2)
  assert.deepEqual(
    sector.lights.map(row => row.ordinal),
    [0, 1],
  )
  assert.deepEqual(sector.lights[0]!.location, { x: 10, y: 20 })
  assert.deepEqual(sector.lights[1]!.objectHandle, { low: 0x12340001, high: 0xabcd0001 })
  assert.deepEqual(sector.lights[0]!.color, { red: 0xab, blue: 0xcd, green: 0xef, padding: 0x77 })
  assert.equal(sector.lights[0]!.padding44, 0xfedcba98)
  assert.equal(Object.isFrozen(sector.lights[0]!.source), true)
  const duplicated = structuredClone(f.descriptor.sectors[0])
  duplicated.source.path = 'source/second.sec'
  f.files.set(duplicated.source.path, words)
  f.descriptor.sectors.push(duplicated)
  await assert.rejects(f.load(), /duplicate sector declaration/)
})
test('rehashed atlas geometry, palette and PNG payload corruption cannot impersonate source ART', async () => {
  const geometry = catalogFixture(),
    g = addArt(geometry),
    stage = g.declaration.records[0]!.stages[0]!
  geometry.rewrite(stage.stage, raw => {
    Object.values(raw.frames as any)[0] && (Object.values(raw.frames as any)[0] as any).delta.x++
  })
  await assert.rejects(geometry.load(), /geometry differs/)
  const payload = catalogFixture(),
    p = addArt(payload),
    png = p.declaration.records[0]!.stages[0]!.texture
  const bytes = Buffer.from(payload.files.get(png.path)!)
  bytes[bytes.length - 5] ^= 1
  payload.files.set(png.path, bytes)
  png.sha256 = hash(bytes)
  await assert.rejects(payload.load(), /checksum differs/)
  const identity = catalogFixture(),
    i = addArt(identity)
  i.declaration.records[0]!.source.sourceEntry = 'art/light/unlisted.art'
  await assert.rejects(identity.load(), /not named by source MES/)
  const alias = catalogFixture(),
    a = addArt(alias),
    copied = structuredClone(a.declaration.records[0]!)
  copied.source.sourceEntry = 'archive-B/art/light/owned-mask.art'
  a.declaration.records.push(copied)
  await assert.rejects(alias.load(), /duplicate canonical light ART source/)
})
test('literal zero resolves source Tile metadata and pixels independently from Light and FFFFFFFF', async () => {
  const f = catalogFixture(),
    zero = addZeroArt(f),
    content = await f.load(),
    art = content.art(0)
  assert.deepEqual(
    {
      aid: art.aid,
      fps: art.fps,
      frames: art.numFrames,
      frame: art.frame,
      rotation: art.rotation,
      hotspot: art.hotspot,
      motion: art.frameOffset,
    },
    { aid: 0, fps: 8, frames: 1, frame: 0, rotation: 0, hotspot: [1, 1], motion: [-2, 3] },
  )
  assert.equal(art.sourceSha256, hash(zero.raw))
  assert.equal(art.sourceEntry, 'Arcanum/art/tile/ownbse0a.art')
  assert.equal(art.visual.type, 'Tile')
  assert.equal(art.visual.rawId, 0)
  assert.equal(art.visual.frame, 0)
  assert.equal(art.textureSha256, zero.literalZero.stages[0]!.texture.sha256)
  assert.equal(content.art(0x90000000).visual.type, 'Light')
  assert.throws(() => content.art(0xffffffff), /live unsigned/)
  assert.equal(
    content.owner(f.sourcePath)!.slots[1]!.aid,
    0,
    'source literal zero is never rewritten to the absence marker',
  )
})
test('literal zero keeps all source animation metadata while its selected frame remains zero', async () => {
  const f = catalogFixture()
  addZeroArt(f, 2)
  const art = (await f.load()).art(0)
  assert.equal(art.numFrames, 2)
  assert.equal(art.fps, 8)
  assert.equal(art.frame, 0)
  assert.equal(art.aid, 0)
})
test('literal zero rejects an unrelated Tile name, source, atlas geometry or missing group300', async () => {
  for (const mutate of [
    (f: ReturnType<typeof catalogFixture>, zero: ReturnType<typeof addZeroArt>) => {
      zero.literalZero.source.sourceEntry = 'art/tile/wrongbse0a.art'
    },
    (f: ReturnType<typeof catalogFixture>, zero: ReturnType<typeof addZeroArt>) => {
      zero.literalZero.resourcePath = 'Original/tile/wrongbse0a'
    },
    (f: ReturnType<typeof catalogFixture>, zero: ReturnType<typeof addZeroArt>) => {
      Object.assign(zero.literalZero.tileNames, f.put('source/tilename.mes', Buffer.from('{0}{drt/n 0}\r\n')))
    },
    (f: ReturnType<typeof catalogFixture>, zero: ReturnType<typeof addZeroArt>) => {
      f.rewrite(zero.literalZero.stages[0]!.stage, raw => {
        ;(Object.values(raw.frames)[0] as any).center.x++
      })
    },
  ]) {
    const f = catalogFixture(),
      zero = addZeroArt(f)
    mutate(f, zero)
    await assert.rejects(f.load(), /literal zero|geometry differs/)
  }
})
test('literal zero rejects a used opaque index whose palette color aliases the native transparent key', async () => {
  const f = catalogFixture(),
    zero = addZeroArt(f)
  zero.raw.writeUInt32LE(zero.raw.readUInt32LE(132), 136)
  const built = buildArtAtlases(zero.raw, zero.literalZero.source.sourceEntry, zero.literalZero.resourcePath),
    sheet = built.sheets[0]!
  Object.assign(zero.literalZero.source, f.put(zero.literalZero.source.path, zero.raw))
  Object.assign(zero.literalZero.meta, f.put(zero.literalZero.meta.path, built.meta))
  Object.assign(zero.literalZero.stages[0]!.stage, f.put(zero.literalZero.stages[0]!.stage.path, sheet.stage))
  Object.assign(zero.literalZero.stages[0]!.texture, f.put(zero.literalZero.stages[0]!.texture.path, sheet.png))
  await assert.rejects(f.load(), /transparent palette color/)
})
test('nonzero RGB literal zero uses its exact Tile resource and other Tile identities are rejected', async () => {
  const f = catalogFixture()
  addZeroArt(f)
  const art = (await f.load()).art(0)
  const input = {
    descriptor: art.visual as import('../dist-types/shared/entity/components/Visual').VisualClass,
    sourceHash: art.sourceSha256,
    metaHash: art.metaSha256,
    stageHash: art.stageSha256,
    atlasHash: art.textureSha256,
  }
  const resource = api.createLightProjectionResource(input)
  const projection = api.readLightProjection({
    version: 1,
    epoch: 1,
    revision: 4,
    mapId: 'Owned',
    resources: [resource],
    emitters: [
      {
        id: 'opaque-zero-node',
        resource: resource.key,
        location: [7, 13],
        offset: [0, 0],
        rgb: [32, 128, 255],
        enabled: true,
        dark: false,
      },
    ],
  })
  assert.equal(projection.resources[0]!.descriptor.rawId, 0)
  assert.deepEqual(projection.emitters[0]!.rgb, [32, 128, 255])
  for (const change of [
    { rawId: 0x100 },
    { type: 'Light' },
    { frame: 1 },
    { stage: 'East' },
    { palette: 1 },
    { flipped: true },
    { resourcePath: 'Original/light/owned-mask' },
  ]) {
    assert.throws(
      () => api.createLightProjectionResource({ ...input, descriptor: { ...resource.descriptor, ...change } } as never),
      /descriptor|selector|rotation/,
    )
  }
})

module.exports = {}

test('native light pixels use source palette frame and RGB color-key equality without exposing storage', async () => {
  const f = catalogFixture(),
    a = addArt(f),
    content = await f.load(),
    first = content.art(0x90000000) as any,
    next = content.art(0x90001000) as any
  assert.equal(first.pixel(0, 0), 0x112233)
  assert.equal(first.pixel(1, 0), null)
  assert.equal(next.pixel(0, 0), null)
  assert.equal(next.pixel(1, 0), 0x112233)
  for (const [x, y] of [
    [-1, 0],
    [2, 0],
    [0, 1],
    [0.5, 0],
    [NaN, 0],
    [0, Infinity],
  ])
    assert.throws(() => first.pixel(x, y), /outside/)
  a.raw.fill(255)
  assert.equal(first.pixel(0, 0), 0x112233)
  assert.equal(Object.isFrozen(first), true)
  const duplicate = catalogFixture()
  addArt(duplicate, true)
  const keyed = (await duplicate.load()).art(0x90000000) as any
  assert.equal(
    keyed.pixel(0, 0),
    null,
    'a nonzero palette index equal to the color key is transparent to native sampling',
  )
})
