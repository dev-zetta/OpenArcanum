// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored version119 records; no retail content or recipes.
import type { AuthorityEntity, AuthorityMap } from '../dist-types/server/authority/AuthorityTypes'
import type { OriginalSocialWorldEntry } from '../dist-types/server/dialogue/OriginalSocialCatalog'
import type { RawEntityDocument } from '../dist-types/shared/entity/EntityData'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
type Native = ReturnType<typeof formats.parseOriginalObject>
type Fields = Record<string, Native['fields'][string]>
interface Ref {
  path: string
  sha256: string
}
interface PrototypeRef {
  prototypeId: number
  source: Ref
  facts: Ref
  runtime: Ref
}
interface Owner {
  sourceId: string
  mapId: string
  inventorySource: number
  source: Ref
  facts: Ref
  runtime: Ref
  prototype: PrototypeRef
}
interface Descriptor {
  format: string
  version: number
  sourceProfile: string
  owners: Owner[]
}
interface Reader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
  world: OriginalSocialWorldEntry[]
  entities: Map<string, AuthorityEntity>
}
let api: {
  loadOriginalInventorySources(value: unknown, reader: Reader): Promise<ReadonlyMap<string, number>>
  ContainerInteractions: Function
}
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalInventorySources'; export {default as ContainerInteractions} from './server/authority/ContainerInteractions';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-inventory-sources.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const guid = (number: number) => `A0000000-0000-4000-8000-${String(number).padStart(12, '0')}`
function oid(kind: number, value: string | number = 0): ReturnType<typeof formats.decodeOriginalObjectId> {
  const b = Buffer.alloc(24)
  b.writeInt16LE(kind)
  if (typeof value === 'number') b.writeUInt32LE(value, 8)
  else {
    const [a, c, d, e, f] = value.split('-')
    b.writeUInt32LE(parseInt(a!, 16), 8)
    b.writeUInt16LE(parseInt(c!, 16), 12)
    b.writeUInt16LE(parseInt(d!, 16), 14)
    Buffer.from(e! + f!, 'hex').copy(b, 16)
  }
  return formats.decodeOriginalObjectId(b)
}
function sparseInventory(identities: readonly string[]) {
  const mask = [0, 0],
    entries = identities.map((id, slot) => {
      const value = oid(2, id)
      mask[slot >>> 5] = (mask[slot >>> 5]! | (1 << (slot & 31))) >>> 0
      return { slot, value, bytes: value.raw }
    })
  return { kind: 'sparse-array' as const, elementSize: 24, serializedBitsetId: 17, mask, entries }
}
function native(storage: 'prototype' | 'mobile', fields: Fields, identity = guid(1)) {
  const schema = formats.ORIGINAL_OBJECT_SCHEMAS.find(row => row.name === 'Container')!,
    full: Fields = {}
  const sections = schema.sections.map(section => {
    const mask: number[] = Array(Math.ceil(section.fields.length / 32)).fill(0)
    for (const [bit, field] of section.fields.entries())
      if (storage === 'prototype' || Object.hasOwn(fields, field.name)) {
        full[field.name] =
          fields[field.name] ?? (Object.hasOwn(fields, field.name) ? null : field.storage === 'i' ? 0 : null)
        mask[bit >>> 5] = (mask[bit >>> 5]! | (1 << (bit & 31))) >>> 0
      }
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const sourceEntry = storage === 'prototype' ? 'owned/container.pro' : `owned/${identity}.mob`
  const record = {
    format: 'openarcanum-original-object',
    storage,
    version: 119,
    sourceEntry,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype: 3401,
    type: 'Container',
    typeId: schema.typeId,
    prototypeId: storage === 'prototype' ? oid(-1) : oid(1, 3401),
    serializedId: storage === 'prototype' ? oid(1, 3401) : oid(2, identity),
    fieldCount: storage === 'prototype' ? null : Object.keys(full).length,
    sections,
    fields: full,
    fieldSpans: {},
  } as Native
  const bytes = formats.encodeOriginalObject(record)
  return { bytes, record: formats.parseOriginalObject(bytes, { storage, sourceEntry }) }
}
function fixture(count = 1) {
  const files = new Map<string, Buffer>(),
    entities = new Map<string, AuthorityEntity>(),
    world: OriginalSocialWorldEntry[] = [],
    reads: string[] = []
  const mapId = 'Owned',
    map = { id: mapId, entityManager: { entities } } as unknown as AuthorityMap
  const put = (name: string, value: unknown): Ref => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const visual = { type: 'Container', rawId: 0x70000000 },
    resolveArt = (id: number) => ({ ...visual, rawId: id })
  const prototype = native('prototype', { CURRENT_AID: visual.rawId, CONTAINER_INVENTORY_SOURCE: 5 })
  const prototypeRaw = formats.projectOriginalEntity(prototype.record, prototype.record, {
    mapName: mapId,
    prototype: true,
    resolveArt,
  }).document
  const prototypeRef: PrototypeRef = {
    prototypeId: 3401,
    source: put('source/container.pro', prototype.bytes),
    facts: put('facts/container.pro.json', prototype.record),
    runtime: put('Prototypes/Container/3401.json', prototypeRaw),
  }
  const descriptor: Descriptor = {
    format: 'openarcanum-original-inventory-sources',
    version: 1,
    sourceProfile: 'archive-editor-mob-v1',
    owners: [],
  }
  const raws: RawEntityDocument[] = [],
    records: Native[] = []
  for (let index = 0; index < count; index++) {
    const identity = guid(index * 2 + 1),
      childId = `Owned/Sector/0/0/Generic/${guid(index * 2 + 2)}.json`
    const mobile = native(
      'mobile',
      {
        LOCATION: { kind: 'int64', low: 12, high: 10 + index },
        CONTAINER_INVENTORY_NUM: 1,
        CONTAINER_INVENTORY_LIST_IDX: sparseInventory([guid(index * 2 + 2)]),
        ...(index ? { CONTAINER_INVENTORY_SOURCE: 7 } : {}),
      },
      identity,
    )
    const projected = formats.projectOriginalEntity(mobile.record, prototype.record, { mapName: mapId, resolveArt }),
      raw = projected.document
    raw.Container!.inventory = [{ id: childId, slot: 0 }]
    const owner: Owner = {
      sourceId: projected.relativePath,
      mapId,
      inventorySource: index ? 7 : 5,
      source: put(`source/${identity}.mob`, mobile.bytes),
      facts: put(`facts/${identity}.json`, {
        format: 'openarcanum-original-inventory-source-facts',
        version: 1,
        sourcePath: projected.relativePath,
        type: 'Container',
        prototypeId: 3401,
        mobile: mobile.record,
        prototype: prototype.record,
        effectiveFields: formats.resolveOriginalEntityFields(mobile.record, prototype.record),
      }),
      runtime: put(projected.relativePath, raw),
      prototype: prototypeRef,
    }
    descriptor.owners.push(owner)
    raws.push(raw)
    records.push(mobile.record)
    const entity = {
      id: owner.sourceId,
      sourcePath: owner.sourceId,
      map,
      components: Object.keys(raw).map(componentName => ({ componentName })),
      ...Object.fromEntries(
        Object.entries(structuredClone(raw)).map(([name, value]) => [name[0]!.toLowerCase() + name.slice(1), value]),
      ),
    } as unknown as AuthorityEntity
    const flags = new Set(entity.base.flags as unknown as string[])
    entity.base.flags = {
      _set: flags,
      has: (flag: string) => flags.has(flag),
      hasAny: (values: string[]) => values.some(flag => flags.has(flag)),
    } as unknown as AuthorityEntity['base']['flags']
    entities.set(owner.sourceId, entity)
    entities.set(childId, {
      id: childId,
      sourcePath: childId,
      map,
      base: { type: 'Generic', prototype: 15001, location: { x: 10 + index, y: 12 } },
      item: { parent: owner.sourceId, invLocation: 0 },
    } as unknown as AuthorityEntity)
    world.push(
      { sourcePath: owner.sourceId, mapId, type: 'Container', prototype: 3401, role: 'source' },
      { sourcePath: childId, mapId, type: 'Generic', prototype: 15001, role: 'source' },
    )
  }
  const reader: Reader = {
    entities,
    world,
    async readBytes(name) {
      reads.push(name)
      const b = files.get(name)
      return b && Buffer.from(b)
    },
    async readJson(name) {
      return JSON.parse(files.get(name)!.toString('utf8'))
    },
  }
  const rewrite = (ref: Ref, change: (value: Record<string, any>) => void) => {
    const value = JSON.parse(files.get(ref.path)!.toString('utf8'))
    change(value)
    const bytes = Buffer.from(JSON.stringify(value))
    files.set(ref.path, bytes)
    ref.sha256 = hash(bytes)
  }
  return {
    files,
    reader,
    descriptor,
    raws,
    records,
    reads,
    map,
    rewrite,
    load: () => api.loadOriginalInventorySources(descriptor, reader),
  }
}
test('binary MOB inheritance preserves nonzero recipe IDs without granting stock access or transfer capabilities', async () => {
  const f = fixture(2),
    before = structuredClone(f.descriptor),
    objects = f.descriptor.owners.map(row => f.reader.entities.get(row.sourceId)!),
    result = await f.load()
  assert.deepEqual(
    [...result],
    f.descriptor.owners.map(row => [row.sourceId, row.inventorySource]),
  )
  assert.deepEqual(f.descriptor, before)
  assert.equal(
    Object.hasOwn(f.records[0]!.fields, 'CONTAINER_INVENTORY_SOURCE'),
    false,
    'first owner inherits recipe5 from PRO',
  )
  assert.equal(f.records[1]!.fields.CONTAINER_INVENTORY_SOURCE, 7, 'second MOB overrides the shared prototype')
  const interactions = Reflect.construct(api.ContainerInteractions, [f.map]) as {
    states: Map<string, unknown>
    policy(state: unknown): { code?: string }
  }
  for (const [index, entity] of objects.entries()) {
    assert.equal(entity.container!.inventorySource, index ? 7 : 5)
    assert.equal(Reflect.get(entity.container!, 'keyUseSupported'), undefined)
    assert.equal(interactions.policy(interactions.states.get(entity.sourcePath)).code, 'UNSUPPORTED_CONTAINER')
    assert.equal(Reflect.get(entity.container!, 'canTake'), undefined)
    assert.equal(Reflect.get(entity.container!, 'canPut'), undefined)
  }
  assert.equal((await api.loadOriginalInventorySources(null, f.reader)).size, 0)
})
test('wrong recipe, omitted nonzero owners and duplicate declarations reject admission', async () => {
  for (const kind of ['recipe', 'omitted', 'duplicate', 'duplicate-world', 'ambiguous-guid'] as const) {
    const f = fixture(2)
    if (kind === 'recipe') f.descriptor.owners[0]!.inventorySource = 6
    if (kind === 'omitted') f.descriptor.owners.pop()
    if (kind === 'duplicate') f.descriptor.owners.push(f.descriptor.owners[0]!)
    if (kind === 'duplicate-world') f.reader.world.push({ ...f.reader.world[0]! })
    if (kind === 'ambiguous-guid')
      f.reader.world.push({
        ...f.reader.world[0]!,
        sourcePath: f.reader.world[0]!.sourcePath.replace('Owned/', 'Other/'),
        mapId: 'Other',
      })
    await assert.rejects(f.load(), /recipe|catalogue|duplicate|ambiguous/i, kind)
  }
})
test('hash changes, conflicting prototypes, unsafe paths and forged rehashed inheritance cannot replace native bytes', async () => {
  for (const kind of ['bytes', 'prototype-conflict', 'path', 'inheritance', 'field-span'] as const) {
    const f = fixture(2),
      owner = f.descriptor.owners[0]!
    if (kind === 'bytes') f.files.get(owner.source.path)![0] ^= 1
    if (kind === 'prototype-conflict')
      f.descriptor.owners[1]!.prototype = {
        ...owner.prototype,
        source: { ...owner.prototype.source, sha256: '0'.repeat(64) },
      }
    if (kind === 'path') owner.source.path = '../source.mob'
    if (kind === 'inheritance')
      f.rewrite(owner.facts, facts => {
        facts.effectiveFields.CONTAINER_INVENTORY_SOURCE = 6
      })
    if (kind === 'field-span')
      f.rewrite(owner.prototype.facts, facts => {
        facts.fieldSpans.CONTAINER_INVENTORY_SOURCE.offset++
      })
    await assert.rejects(f.load(), /changed|conflicting|declaration|facts differ/i, kind)
  }
})
test('canonical forward inventory identities and slots must match the loaded source catalogue', async () => {
  for (const kind of ['missing-child', 'private-child', 'other-map', 'runtime-slot', 'runtime-order'] as const) {
    const f = fixture(),
      owner = f.descriptor.owners[0]!
    if (kind === 'missing-child') f.reader.world.pop()
    if (kind === 'private-child') f.reader.world[1] = { ...f.reader.world[1]!, role: 'controlled-prototype' }
    if (kind === 'other-map') f.reader.world[1] = { ...f.reader.world[1]!, mapId: 'Other' }
    if (kind === 'runtime-slot' || kind === 'runtime-order')
      f.rewrite(owner.runtime, raw => {
        if (kind === 'runtime-slot') raw.Container.inventory[0].slot = 1
        else raw.Container.inventory.push({ ...raw.Container.inventory[0] })
      })
    await assert.rejects(f.load(), /inventory|aliases/i, kind)
  }
})
test('rehashing source and aliases cannot admit inconsistent native inventory counts or repeated children', async () => {
  for (const kind of ['count', 'duplicate-child', 'sparse-forward-list'] as const) {
    const f = fixture(),
      owner = f.descriptor.owners[0]!,
      original = f.records[0]!,
      fields: Fields = structuredClone(original.fields)
    if (kind === 'count') fields.CONTAINER_INVENTORY_NUM = 2
    else {
      const list = sparseInventory(kind === 'duplicate-child' ? [guid(2), guid(2)] : [guid(2)])
      if (kind === 'duplicate-child') fields.CONTAINER_INVENTORY_NUM = 2
      else {
        list.mask = [4, 0]
        list.entries[0]!.slot = 2
      }
      fields.CONTAINER_INVENTORY_LIST_IDX = list
    }
    const bytes = formats.encodeOriginalObject({ ...original, fields }),
      parsed = formats.parseOriginalMobile(bytes, original.sourceEntry)
    f.files.set(owner.source.path, bytes)
    owner.source.sha256 = hash(bytes)
    f.rewrite(owner.facts, facts => {
      facts.mobile = parsed
      facts.effectiveFields = formats.resolveOriginalEntityFields(parsed, facts.prototype)
    })
    f.rewrite(owner.runtime, raw => {
      if (kind !== 'sparse-forward-list') raw.Container.inventoryIndex = 2
      if (kind === 'duplicate-child') raw.Container.inventory.push({ id: raw.Container.inventory[0].id, slot: 1 })
      if (kind === 'sparse-forward-list') raw.Container.inventory[0].slot = 2
      Object.assign(f.reader.entities.get(owner.sourceId)!.container!, structuredClone(raw.Container))
    })
    await assert.rejects(f.load(), /inventory|count|duplicate|dense/i, kind)
  }
})
test('JSON captures independently match hashed bytes and borrowed source buffers cannot change parsed facts', async () => {
  const f = fixture(),
    readJson = f.reader.readJson,
    owner = f.descriptor.owners[0]!
  f.reader.readJson = async name => {
    const value = await readJson(name)
    if (name === owner.facts.path) Reflect.set(value as object, 'version', 2)
    return value
  }
  await assert.rejects(f.load(), /JSON changed during capture/)
  const g = fixture(),
    source = g.descriptor.owners[0]!,
    read = g.reader.readBytes
  let borrowed: Uint8Array | undefined
  g.reader.readBytes = async name => {
    if (name === source.source.path) {
      borrowed = g.files.get(name)!
      return borrowed
    }
    return read(name)
  }
  const json = g.reader.readJson
  g.reader.readJson = async name => {
    if (name === source.runtime.path && borrowed) borrowed.fill(0)
    return json(name)
  }
  assert.equal((await g.load()).get(source.sourceId), 5)
})
test('late asynchronous reads cannot supersede previously reviewed entities or source registry rows', async () => {
  for (const kind of ['entity', 'registry', 'world'] as const) {
    const f = fixture(2),
      first = f.descriptor.owners[0]!,
      last = f.descriptor.owners[1]!,
      read = f.reader.readJson
    f.reader.readJson = async name => {
      const value = await read(name)
      if (name === last.runtime.path) {
        if (kind === 'entity') f.reader.entities.get(first.sourceId)!.container!.inventorySource = 99
        if (kind === 'registry')
          f.reader.entities.set(first.sourceId, { ...f.reader.entities.get(first.sourceId)! } as AuthorityEntity)
        if (kind === 'world') f.reader.world[0] = { ...f.reader.world[0]!, prototype: 3402 }
      }
      return value
    }
    await assert.rejects(f.load(), /changed during capture|loaded source|registry/i, kind)
  }
})
