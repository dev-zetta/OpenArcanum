// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored PRO/MES/ART bytes only; no retail payloads or ECS graph.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { native } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
const { artwork } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
type Api = typeof import('../dist-types/server/authority/OriginalContainerBirthContent')
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/OriginalContainerBirthContent.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
interface Ref {
  path: string
  sha256: string
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const sourceEntry = 'proto/003043 - Owned Container.pro',
  rawId = 0x70000000
const inactive = (count: number) => ({
  kind: 'sparse-array',
  elementSize: 4,
  serializedBitsetId: 23,
  mask: [2 ** count - 1],
  entries: Array.from({ length: count }, (_, slot) => ({ slot, bytes: 'ffffffff', value: 'ffffffff' })),
})
function fixture() {
  const files = new Map<string, Buffer>(),
    reads: string[] = []
  const put = (name: string, value: unknown): Ref => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const source = native('Container', 3043, sourceEntry, 'prototype', {
    CURRENT_AID: rawId,
    AID: rawId,
    DESTROYED_AID: -1,
    SHADOW: -1,
    LIGHT_AID: -1,
    LOCATION: null,
    OFFSET_X: 0,
    OFFSET_Y: 0,
    FLAGS: 0x404430,
    SPELL_FLAGS: 0,
    SCRIPTS_IDX: null,
    CONTAINER_FLAGS: 9,
    CONTAINER_INVENTORY_NUM: 0,
    CONTAINER_INVENTORY_LIST_IDX: null,
    CONTAINER_INVENTORY_SOURCE: 0,
    HP_PTS: 117,
    HP_ADJ: -8,
    HP_DAMAGE: 9,
    NAME: 730,
    DESCRIPTION: 42,
    MATERIAL: 2,
    SOUND_EFFECT: 312,
    BLIT_COLOR: 0x123456,
    BLIT_ALPHA: 213,
    BLIT_SCALE: 94,
    LIGHT_COLOR: 0xabcdef,
    OVERLAY_FORE: inactive(3),
    OVERLAY_BACK: inactive(2),
    UNDERLAY: null,
    OVERLAY_LIGHT_AID: inactive(1),
  })
  const art = artwork([{ width: 9, height: 5 }], { rotations: 1, palettes: [0] })
  art.writeInt32LE(3, 132 + 1024 + 12)
  art.writeInt32LE(4, 132 + 1024 + 16)
  const descriptor: any = {
    format: 'openarcanum-original-container-birth-content',
    version: 1,
    profile: 'original-junk-pile-3023-v1',
    prototype: {
      basicPrototypeId: 3023,
      prototypeId: 3043,
      source: put('source/owned3043.pro', source.bytes),
      facts: put('facts/owned3043.json', source.record),
    },
    visualSources: {
      container: put(
        'source/container.mes',
        Buffer.from('// Owned source table\n{0}{owned-junk.ART}\r\n{1}{unused-owned.ART}\r\n', 'ascii'),
      ),
      arts: [{ rawId, sourceEntry: 'art/container/owned-junk.ART', file: put('source/owned-junk.ART', art) }],
    },
  }
  let currentRecord: any = source.record
  const reader = {
    async readBytes(name: string): Promise<Uint8Array | undefined> {
      reads.push(name)
      const bytes = files.get(name)
      return bytes && Buffer.from(bytes)
    },
    async readJson(name: string): Promise<unknown> {
      return JSON.parse(files.get(name)!.toString('utf8'))
    },
  }
  const rewriteBytes = (ref: Ref, change: (bytes: Buffer) => Buffer) => {
    const bytes = change(Buffer.from(files.get(ref.path)!))
    files.set(ref.path, bytes)
    ref.sha256 = hash(bytes)
  }
  const rewriteJson = (ref: Ref, change: (value: any) => void) => {
    const value = JSON.parse(files.get(ref.path)!.toString('utf8'))
    change(value)
    ref.sha256 = put(ref.path, value).sha256
  }
  const install = (bytes: Buffer, record: any) => {
    files.set(descriptor.prototype.source.path, bytes)
    descriptor.prototype.source.sha256 = hash(bytes)
    descriptor.prototype.facts.sha256 = put(descriptor.prototype.facts.path, record).sha256
    currentRecord = record
  }
  const replaceNative = (change: (value: any) => void) => {
    const record = structuredClone(currentRecord)
    change(record)
    const bytes = formats.encodeOriginalObject(record)
    install(bytes, formats.parseOriginalPrototype(bytes, sourceEntry))
  }
  return {
    files,
    reads,
    put,
    source,
    descriptor,
    reader,
    rewriteBytes,
    rewriteJson,
    replaceNative,
    install,
    async load() {
      const result = await api.loadOriginalContainerBirthContent(descriptor, reader)
      if (!result) throw Error('Expected owned Container content')
      return result
    },
  }
}
const component = (raw: unknown, name: string) => Reflect.get(raw as object, name) as Record<string, any>

test('absent Container content grants no capability and requires no reader', async () => {
  assert.equal(await api.loadOriginalContainerBirthContent(null, undefined as never), null)
  assert.equal(await api.loadOriginalContainerBirthContent(undefined, undefined as never), null)
})
test('native Container intake derives complete source projection, empty aliases and actual ART without birth permissions', async () => {
  const f = fixture(),
    baseline = structuredClone(f.descriptor),
    content = await f.load(),
    t = api.originalContainerBirthTemplate(content, 3023)
  assert.equal(content.template === t, true)
  assert.equal(t.contentIdentity, content.identity)
  assert.equal(t.type, 'Container')
  assert.equal(t.prototypeId, 3043)
  assert.equal(t.sourceSha256, hash(f.source.bytes))
  assert.equal(t.sourceEntry, sourceEntry)
  assert.deepEqual(f.descriptor, baseline)
  assert.deepEqual(t.sourceRecord, f.source.record)
  assert.deepEqual(Object.keys(t.sourceRaw).sort(), ['Base', 'Container', 'Spell', 'Visual'])
  assert.deepEqual(component(t.sourceRaw, 'Base').location, [0, 0])
  assert.deepEqual(component(t.sourceRaw, 'Base').offset, [0, 0])
  assert.deepEqual(component(t.sourceRaw, 'Base').health, { points: 117, adjustment: -8, damage: 9 })
  assert.equal(component(t.sourceRaw, 'Base').nameIndex, 730)
  assert.equal(component(t.sourceRaw, 'Base').soundEffect, 312)
  assert.deepEqual(component(t.sourceRaw, 'Base').resistance, {
    damage: 0,
    fire: 0,
    electrical: 0,
    poison: 0,
    magic: 0,
  })
  assert.deepEqual(t.sourceFlags, ['SeeThrough', 'ShootThrough', 'NoBlock', 'ProvidesCover', 'Invulnerable'])
  assert.equal(t.sourceFlags.includes('Dynamic'), false)
  assert.equal(t.sourceFlags.includes('Wading'), false)
  assert.deepEqual(t.containerFlags, ['Locked', 'NeverLocked'])
  assert.deepEqual(component(t.sourceRaw, 'Container').inventory, [])
  assert.equal(component(t.sourceRaw, 'Container').inventoryIndex, 0)
  assert.equal(component(t.sourceRaw, 'Container').inventorySource, 0)
  assert.equal(component(t.sourceRaw, 'Container').canTake, undefined)
  assert.equal(component(t.sourceRaw, 'Container').usable, undefined)
  assert.equal(t.fields.LIGHT_COLOR, 0xabcdef)
  assert.equal(t.fields.SCRIPTS_IDX, null)
  assert.deepEqual(t.slots, {})
  assert.equal(t.attachmentProof.sourceSpan.presence, 0)
  assert.equal(t.inventoryProof.listSpan.presence, 0)
  assert.equal(t.lightProof.aid, -1)
  assert.deepEqual(t.attachmentProof.sourceSpan, f.source.record.fieldSpans.SCRIPTS_IDX)
  assert.equal((t.fields.OVERLAY_FORE as any)?.kind, 'sparse-array')
  assert.equal((t.fields.OVERLAY_FORE as any).entries.length, 3)
  assert.equal(t.currentArt.width, 9)
  assert.equal(t.currentArt.height, 5)
  assert.deepEqual(t.currentArt.hotspot, { x: 3, y: 4 })
  assert.equal(t.currentArt.rotation, 0)
  assert.equal(t.currentArt.palette, 0)
  assert.equal(t.currentArt.frame, 0)
  assert.equal(component(t.sourceRaw, 'Visual').classes.current.resourcePath, 'Original/container/owned-junk')
  assert.equal(component(t.sourceRaw, 'Visual').classes.current.flipped, false)
  assert.equal(component(t.sourceRaw, 'Visual').render.alpha, 213)
  assert.equal(t.arts.length, 1)
  assert.equal(t.arts[0] === t.currentArt, true)
  for (const value of [
    content,
    t,
    t.sourceRecord,
    t.fields,
    t.sourceRaw,
    t.sourceRaw.Base,
    t.sourceRaw.Container,
    component(t.sourceRaw, 'Container').inventory,
    t.slots,
    t.sourceFlags,
    t.containerFlags,
    t.currentArt,
    t.currentArt.hotspot,
    t.currentArt.provenance,
    t.inventoryProof,
    content.sourceHashes,
  ])
    assert.equal(Object.isFrozen(value), true)
})
test('catalog and template brands reject clones, flags, prototype-only definitions and cross-catalog reuse', async () => {
  const first = await fixture().load(),
    second = await fixture().load(),
    t = first.template
  api.assertOriginalContainerBirthContent(first)
  api.assertOriginalContainerBirthTemplate(t, first)
  assert.throws(() => api.assertOriginalContainerBirthContent(structuredClone(first)), /uncaptured/)
  assert.throws(() => api.assertOriginalContainerBirthTemplate(structuredClone(t)), /uncaptured/)
  assert.throws(
    () => api.assertOriginalContainerBirthTemplate({ basicPrototypeId: 3023, prototypeId: 3043, reviewed: true }),
    /uncaptured/,
  )
  assert.throws(() => api.assertOriginalContainerBirthTemplate(t, second), /another captured/)
  assert.throws(() => api.originalContainerBirthTemplate(first, 3024), /outside/)
  assert.throws(() => api.originalContainerBirthTemplate(structuredClone(first), 3023), /uncaptured/)
})
test('source identity binds full native values and complete MES bytes while excluding descriptor object order', async () => {
  const f = fixture(),
    first = await f.load()
  const d = f.descriptor
  d.prototype = { facts: d.prototype.facts, source: d.prototype.source, prototypeId: 3043, basicPrototypeId: 3023 }
  d.visualSources = { arts: d.visualSources.arts, container: d.visualSources.container }
  const second = await f.load()
  assert.equal(first.identity, second.identity)
  f.rewriteBytes(f.descriptor.visualSources.container, bytes =>
    Buffer.concat([bytes, Buffer.from('// retained unused source text\n')]),
  )
  const third = await f.load()
  assert.notEqual(first.identity, third.identity)
  assert.deepEqual(first.template.sourceRaw, third.template.sourceRaw)
  f.replaceNative(record => (record.fields.HP_ADJ = -17))
  const fourth = await f.load()
  assert.notEqual(third.identity, fourth.identity)
  assert.equal(component(fourth.template.sourceRaw, 'Base').health.adjustment, -17)
})
test('descriptor intake rejects unsafe, sparse, expanded, wrong-id and permission-authored declarations before reads', async () => {
  for (const kind of [
    'basic',
    'runtime',
    'profile',
    'path',
    'permission',
    'raw',
    'missing-art',
    'extra-art',
    'sparse-art',
    'expanded-row',
  ] as const) {
    const f = fixture(),
      d = f.descriptor
    if (kind === 'basic') d.prototype.basicPrototypeId = 3024
    if (kind === 'runtime') d.prototype.prototypeId = 3044
    if (kind === 'profile') d.profile = 'caller-reviewed'
    if (kind === 'path') d.prototype.source.path = '../source.pro'
    if (kind === 'permission') d.prototype.runtimeBirthSupported = true
    if (kind === 'raw') d.visualSources.arts[0].rawId = 0x60000000
    if (kind === 'missing-art') d.visualSources.arts = []
    if (kind === 'extra-art') d.visualSources.arts.push({ ...d.visualSources.arts[0] })
    if (kind === 'sparse-art') d.visualSources.arts = Array(1)
    if (kind === 'expanded-row') d.visualSources.arts[0].sourceRaw = { Item: {} }
    await assert.rejects(f.load(), /descriptor|profile/i, kind)
    assert.equal(f.reads.length, 0, kind)
  }
  const f = fixture()
  let calls = 0
  Object.defineProperty(f.descriptor.prototype, 'basicPrototypeId', {
    get() {
      calls++
      throw Error('must not execute')
    },
    enumerable: true,
  })
  await assert.rejects(f.load(), /descriptor/)
  assert.equal(calls, 0)
})
test('reparsed native record must match full facts, source identity, hash and byte spans', async () => {
  for (const kind of [
    'health',
    'span',
    'hash',
    'entry',
    'type',
    'source-hash',
    'bad-bytes',
    'conflicting-path',
  ] as const) {
    const f = fixture(),
      declaration = f.descriptor.prototype
    if (kind === 'health') f.rewriteJson(declaration.facts, value => value.fields.HP_PTS++)
    if (kind === 'span') f.rewriteJson(declaration.facts, value => value.fieldSpans.CONTAINER_INVENTORY_NUM.offset++)
    if (kind === 'hash') f.rewriteJson(declaration.facts, value => (value.sourceSha256 = '0'.repeat(64)))
    if (kind === 'entry') f.rewriteJson(declaration.facts, value => (value.sourceEntry = 'proto/003044 - Other.pro'))
    if (kind === 'type') {
      const wrong = native('Gold', 3043, sourceEntry, 'prototype', {})
      f.install(wrong.bytes, wrong.record)
    }
    if (kind === 'source-hash') declaration.source.sha256 = '0'.repeat(64)
    if (kind === 'bad-bytes') f.rewriteBytes(declaration.source, bytes => bytes.subarray(0, bytes.length - 1))
    if (kind === 'conflicting-path') declaration.source.path = declaration.facts.path
    await assert.rejects(f.load(), /native|prototype|changed|source|record|conflicting|Truncated/i, kind)
  }
})
test('rehashed native hooks, inventory, flags, pose and active light or overlays do not widen the captured profile', async () => {
  for (const field of [
    'FLAGS',
    'CONTAINER_FLAGS',
    'LOCATION',
    'OFFSET_X',
    'SCRIPTS_IDX',
    'SPELL_FLAGS',
    'CONTAINER_INVENTORY_NUM',
    'CONTAINER_INVENTORY_LIST_IDX',
    'CONTAINER_INVENTORY_SOURCE',
    'CONTAINER_KEY_ID',
    'CONTAINER_NOTIFY_NPC',
    'LIGHT_FLAGS',
    'LIGHT_AID',
    'SHADOW',
    'CURRENT_AID',
    'CONTAINER_PAD_I_1',
    'OVERLAY_FORE',
  ] as const) {
    const f = fixture()
    f.replaceNative(record => {
      if (field === 'LOCATION') record.fields[field] = { kind: 'int64', low: 3, high: 7 }
      else if (field === 'SCRIPTS_IDX')
        record.fields[field] = { kind: 'sparse-array', elementSize: 12, serializedBitsetId: 1, mask: [], entries: [] }
      else if (field === 'CONTAINER_INVENTORY_LIST_IDX')
        record.fields[field] = { kind: 'sparse-array', elementSize: 24, serializedBitsetId: 1, mask: [], entries: [] }
      else if (field === 'OVERLAY_FORE') {
        const bytes = Buffer.alloc(4)
        bytes.writeUInt32LE(rawId)
        record.fields[field] = {
          kind: 'sparse-array',
          elementSize: 4,
          serializedBitsetId: 1,
          mask: [1],
          entries: [{ slot: 0, bytes: bytes.toString('hex'), value: bytes.toString('hex') }],
        }
      } else if (field === 'FLAGS') record.fields[field] |= 0x2000
      else if (field === 'CONTAINER_FLAGS') record.fields[field] = 8
      else record.fields[field] = 1
    })
    await assert.rejects(f.load(), /captured|native|profile/i, field)
  }
})
test('Container ART requires original MES selection, complete actual pixels and declared hashes', async () => {
  for (const kind of [
    'filename',
    'mes',
    'duplicate-mes',
    'incomplete-mes',
    'wide-mes',
    'pixels',
    'palette',
    'hash',
  ] as const) {
    const f = fixture(),
      declaration = f.descriptor.visualSources.arts[0]
    if (kind === 'filename') declaration.sourceEntry = 'art/container/other.ART'
    if (kind === 'mes') f.rewriteBytes(f.descriptor.visualSources.container, () => Buffer.from('{0}{other.ART}'))
    if (kind === 'duplicate-mes')
      f.rewriteBytes(f.descriptor.visualSources.container, bytes =>
        Buffer.concat([bytes, Buffer.from('{0}{owned-junk.ART}')]),
      )
    if (kind === 'incomplete-mes')
      f.rewriteBytes(f.descriptor.visualSources.container, bytes => Buffer.concat([bytes, Buffer.from('{2}')]))
    if (kind === 'wide-mes')
      f.rewriteBytes(f.descriptor.visualSources.container, bytes => Buffer.concat([bytes, Buffer.from([0xe9])]))
    if (kind === 'pixels') f.rewriteBytes(declaration.file, bytes => bytes.subarray(0, bytes.length - 1))
    if (kind === 'palette') {
      const bytes = artwork([{ width: 2, height: 3 }], { rotations: 1, palettes: [1] })
      f.rewriteBytes(declaration.file, () => bytes)
    }
    if (kind === 'hash') declaration.file.sha256 = '0'.repeat(64)
    await assert.rejects(f.load(), /ART|MES|palette|changed|ASCII|Truncated|frame|pixels|pairs/i, kind)
  }
})
test('capture owns source buffers and stable reader callbacks across late caller mutation', async () => {
  const f = fixture(),
    bytes = f.reader.readBytes,
    json = f.reader.readJson
  let borrowed: Buffer | undefined
  f.reader.readBytes = async name => {
    if (name === f.descriptor.prototype.source.path) {
      borrowed = f.files.get(name)!
      return borrowed
    }
    if (borrowed) borrowed.fill(0)
    return bytes(name)
  }
  f.reader.readJson = async name => {
    const value = await json(name)
    f.descriptor.prototype.basicPrototypeId = 999
    f.reader.readBytes = async () => {
      throw Error('late replaced callback must not run')
    }
    return value
  }
  const content = await f.load()
  assert.equal(content.template.basicPrototypeId, 3023)
  assert.equal(content.template.fields.HP_PTS, 117)
  assert.equal(content.template.sourceSha256, hash(f.source.bytes))
  assert.equal(content.template.sourceRecord.sourceSha256, content.template.sourceSha256)
})
test('JSON reread drift and accessor-bearing facts cannot forge a captured native record', async () => {
  const f = fixture(),
    readJson = f.reader.readJson
  f.reader.readJson = async name => {
    const value: any = await readJson(name)
    value.fields.HP_PTS++
    return value
  }
  await assert.rejects(f.load(), /JSON facts changed/)
  const g = fixture(),
    json = g.reader.readJson
  let getterCalls = 0
  g.reader.readJson = async name => {
    const value: any = await json(name)
    Object.defineProperty(value.fields, 'HP_PTS', {
      get() {
        getterCalls++
        throw Error('must not execute')
      },
      enumerable: true,
    })
    return value
  }
  await assert.rejects(g.load(), /without accessors/)
  assert.equal(getterCalls, 0)
})
