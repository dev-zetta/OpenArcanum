// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native bytes and real Manager objects; no retail data.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { native, oid, sparse, ids } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalKeyContent';
    export * from './server/authority/OriginalKeyAccess'; export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine'; export {defineScript} from './shared/scripting/ScriptApi';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-fixed-key-content.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
async function fixture(includeRing = true) {
  const files = new Map<string, Buffer>(),
    world: any[] = [],
    entities = new Map<string, any>(),
    records: any[] = []
  const put = (name: string, value: unknown) => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const descriptor: any = {
    format: 'openarcanum-original-keys',
    version: 1,
    profile: 'fixed-source-keys-v1',
    sourceProfile: 'archive-editor-mob-v1',
    prototypes: [],
    items: [],
  }
  const documents = new Map<string, any>(),
    prototypes = new Map<number, any>()
  for (const [type, id] of [['Key', 12080], ...(includeRing ? [['KeyRing', 13080]] : [])] as [string, number][]) {
    const source = native(type, id, `owned/${id}.pro`, 'prototype', { KEY_KEY_ID: 7, KEY_RING_FLAGS: 1 })
    prototypes.set(id, source.record)
    descriptor.prototypes.push({
      prototypeId: id,
      source: put(`source/${id}.pro`, source.bytes),
      facts: put(`facts/${id}.json`, source.record),
    })
    documents.set(String(id), {
      Base: { type, prototype: id, flags: [], location: [1, 2], offset: [0, 0] },
      Item: { parent: null, flags: [], invLocation: 0 },
      [type]: type === 'Key' ? { flags: [], keyId: 7 } : { flags: ['PrimaryRing'], keys: [] },
    })
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents.get(id))
        },
      },
    })
  for (const id of documents.keys()) await manager.loadPrototype(id, id)
  const map: any = { id: 'Owned', entityManager: manager, world: { events } },
    i32 = (n: number) => {
      const bytes = Buffer.alloc(4)
      bytes.writeInt32LE(n)
      return bytes
    }
  for (const [index, type, prototypeId, fields] of [
    [0, 'Key', 12080, { KEY_KEY_ID: -1 }],
    ...(includeRing
      ? [
          [
            1,
            'KeyRing',
            13080,
            {
              KEY_RING_LIST_IDX: sparse(4, [
                { slot: 1, bytes: i32(-2147483647) },
                { slot: 7, bytes: i32(1) },
              ]),
            },
          ],
        ]
      : []),
  ] as [number, string, number, Record<string, any>][]) {
    const sourceId = `Owned/Sector/0/0/${type}/${ids[index]}.json`,
      source = native(
        type,
        prototypeId,
        `owned/${ids[index]}.mob`,
        'mobile',
        { LOCATION: { kind: 'int64', high: 1, low: 2 }, ITEM_PARENT: oid(0), ...fields },
        ids[index]!,
      )
    const prototype = prototypes.get(prototypeId),
      effectiveFields = formats.resolveOriginalEntityFields(source.record, prototype)
    const facts = {
      format: 'openarcanum-original-key-object-facts',
      version: 1,
      sourcePath: sourceId,
      type,
      prototypeId,
      mobile: source.record,
      prototype,
      effectiveFields,
    }
    descriptor.items.push({
      sourceId,
      source: put(`source/${ids[index]}.mob`, source.bytes),
      facts: put(`facts/${ids[index]}.json`, facts),
    })
    records.push(source.record)
    world.push({ sourcePath: sourceId, mapId: 'Owned', type, prototype: prototypeId, role: 'source' })
    const raw: any = {
      Base: { prototype: prototypeId },
      [type]:
        type === 'Key'
          ? { keyId: -1 }
          : {
              keys: [
                { slot: 1, keyId: -2147483647 },
                { slot: 7, keyId: 1 },
              ],
            },
    }
    const entity = await manager.newEntity(`owned:key:${index}`, raw)
    entity.sourcePath = sourceId
    entity.map = map
    entities.set(sourceId, entity)
  }
  const reader = {
    world,
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      return JSON.parse(files.get(name)!.toString())
    },
  }
  const rewrite = (ref: any, change: (value: any) => void) => {
    const value = JSON.parse(files.get(ref.path)!.toString())
    change(value)
    ref.sha256 = put(ref.path, value).sha256
  }
  return {
    files,
    world,
    entities,
    records,
    descriptor,
    manager,
    map,
    reader,
    rewrite,
    load: () => api.loadOriginalKeyContent(descriptor, reader),
  }
}

test('optional key declaration never reads unavailable services', async () => {
  assert.equal(await api.loadOriginalKeyContent(null, undefined), null)
  assert.equal(await api.loadOriginalKeyContent(undefined, undefined), null)
})
test('full native MOB/PRO inheritance preserves negative key DWORDs and sparse ring slots', async () => {
  const f = await fixture(),
    content = await f.load(),
    capture = api.captureOriginalKeyItems(content, f.entities)
  assert.equal(content.items.length, 2)
  assert.equal(content.items[0].prototypeId, 12080)
  assert.deepEqual(capture.item(f.descriptor.items[0].sourceId), { type: 'Key', keyId: -1 })
  assert.deepEqual(capture.item(f.descriptor.items[1].sourceId), {
    type: 'KeyRing',
    keys: [
      { slot: 1, keyId: -2147483647 },
      { slot: 7, keyId: 1 },
    ],
  })
  assert.equal(Object.isFrozen(content.items[1].item.keys[0]), true)
  assert.equal(Object.isFrozen(content.items[1].fields), true)
  api.assertOriginalKeyContent(content)
  api.assertOriginalKeyContentWorld(content, f.world)
  assert.throws(() => api.assertOriginalKeyContent(structuredClone(content)), /uncaptured/)
  assert.throws(() => api.captureOriginalKeyItems(structuredClone(content), f.entities), /uncaptured/)
})
test('complete census includes every fixed key and rejects omitted, extra, duplicate or dynamic identities', async () => {
  for (const kind of ['missing', 'extra', 'duplicate', 'role', 'prototype', 'unused-prototype'] as const) {
    const f = await fixture()
    if (kind === 'missing') f.descriptor.items.pop()
    if (kind === 'extra') f.descriptor.items[0].sourceId = 'unregistered.json'
    if (kind === 'duplicate') f.descriptor.items[1] = f.descriptor.items[0]
    if (kind === 'role') f.world[0].role = 'controlled-prototype'
    if (kind === 'prototype') f.world[0].prototype++
    if (kind === 'unused-prototype') {
      f.descriptor.items.pop()
      f.world.pop()
    }
    await assert.rejects(f.load(), /fixed|census|identity|prototype/, kind)
  }
})
test('six-key style empty-ring census needs no ring prototype or fabricated capability', async () => {
  const f = await fixture(false),
    content = await f.load(),
    capture = api.captureOriginalKeyItems(content, f.entities)
  assert.equal(content.items.length, 1)
  assert.equal(
    content.items.every((row: any) => row.type === 'Key'),
    true,
  )
  assert.throws(() => capture.item('born:key:12080'), /dynamic keys unsupported/)
})
test('byte hashes, full parsed facts, inherited fields and native GUID are independently checked', async () => {
  for (const kind of ['hash', 'key', 'span', 'prototype', 'inheritance', 'guid'] as const) {
    const f = await fixture(),
      row = f.descriptor.items[0]
    if (kind === 'hash') row.source.sha256 = '0'.repeat(64)
    else
      f.rewrite(row.facts, v => {
        if (kind === 'key') v.mobile.fields.KEY_KEY_ID = 1
        if (kind === 'span') v.mobile.fieldSpans.KEY_KEY_ID.offset++
        if (kind === 'prototype') v.prototype.fields.KEY_KEY_ID = 1
        if (kind === 'inheritance') v.effectiveFields.KEY_KEY_ID = 1
        if (kind === 'guid') v.mobile.serializedId = oid(2, ids[8]!)
      })
    await assert.rejects(f.load(), /changed|native|inherited/, kind)
  }
})
test('descriptor getters and oversized arrays reject before observing source capabilities', async () => {
  const f = await fixture()
  let calls = 0
  Object.defineProperty(f.descriptor.items[0], 'sourceId', {
    get() {
      calls++
      return 'forged'
    },
    enumerable: true,
  })
  await assert.rejects(f.load(), /invalid descriptor/)
  assert.equal(calls, 0)
  const g = await fixture()
  g.descriptor.items = new Proxy(Array(4097), {
    ownKeys() {
      calls++
      throw Error('unreachable enumeration')
    },
  })
  await assert.rejects(g.load(), /invalid descriptor/)
  assert.equal(calls, 0)
})
test('source world and JSON changes during asynchronous intake cannot mint content', async () => {
  const f = await fixture(),
    original = f.reader.readBytes
  f.reader.readBytes = async name => {
    const value = await original(name)
    f.world[0].mapId = 'Foreign'
    return value
  }
  await assert.rejects(f.load(), /source world changed/)
  const g = await fixture()
  g.reader.readJson = async () => ({ forged: true })
  await assert.rejects(g.load(), /JSON changed/)
})
test('matching type/prototype or another world cannot substitute for the captured fixed allocation', async () => {
  const f = await fixture(),
    content = await f.load(),
    capture = api.captureOriginalKeyItems(content, f.entities),
    id = f.descriptor.items[0].sourceId,
    original = f.entities.get(id)
  f.entities.set(id, { ...original })
  assert.throws(() => capture.item(id), /identity/)
  f.entities.set(id, original)
  const g = await fixture()
  g.entities.get(id).key.keyId = 1
  assert.throws(() => api.captureOriginalKeyItems(content, g.entities), /Key ID/)
  f.manager.entities.delete(original.id)
  assert.throws(() => capture.item(id), /identity/)
})
test('same-value component, ring array and row replacements invalidate the lifetime source capture', async () => {
  for (const kind of ['component', 'array', 'row', 'slot', 'value', 'flags', 'descriptor'] as const) {
    const f = await fixture(),
      content = await f.load(),
      capture = api.captureOriginalKeyItems(content, f.entities),
      id = f.descriptor.items[1].sourceId,
      entity = f.entities.get(id)
    if (kind === 'component') entity.keyRing = { ...entity.keyRing }
    if (kind === 'array') entity.keyRing.keys = structuredClone(entity.keyRing.keys)
    if (kind === 'row') entity.keyRing.keys[0] = { ...entity.keyRing.keys[0] }
    if (kind === 'slot') entity.keyRing.keys[0].slot = 0
    if (kind === 'value') entity.keyRing.keys[0].keyId = 1
    if (kind === 'flags') entity.keyRing.flags._set.clear()
    if (kind === 'descriptor')
      Object.defineProperty(entity.keyRing.keys[0], 'keyId', {
        get: () => -2147483647,
        enumerable: true,
        configurable: true,
      })
    assert.throws(() => capture.assertCurrent(id), /changed/, kind)
  }
})
test('immutable key proof permits ownership-managed parent, held-pose and same-world map changes', async () => {
  const f = await fixture(),
    content = await f.load(),
    capture = api.captureOriginalKeyItems(content, f.entities),
    id = f.descriptor.items[0].sourceId,
    entity = f.entities.get(id)
  entity.item.parent = 'new-owner'
  entity.item.invLocation = 17
  entity.base.location.set([99, 100])
  entity.base.offset.set([3, -7])
  entity.base.flags.add('Inventory')
  entity.map = { id: 'Other', entityManager: f.manager, world: f.map.world }
  assert.deepEqual(capture.item(id), { type: 'Key', keyId: -1 })
  assert.equal(entity.item.parent, 'new-owner')
  assert.deepEqual([entity.base.location.x, entity.base.location.y], [99, 100])
})
function guardedEngine(content: any) {
  const definition = api.defineScript({
    id: 'key:write',
    name: 'owned source read transaction',
    realm: 'server',
    entryPoints: {
      0(ctx: any) {
        ctx.shared.variable(7).value = 9
        ctx.game.random(1, 10)
      },
    },
  })
  return new api.ScriptEngine({
    seed: 19,
    resolver: {
      contentIdentity: content.identity,
      resolve(id: string) {
        return id === definition.id ? definition : undefined
      },
    },
    host: {
      getObject() {
        return null
      },
      prepareObjectWrites(writes: readonly unknown[]) {
        assert.equal(writes.length, 0, 'this source-read fixture stages no object writes')
        return { apply() {}, rollback() {} }
      },
    },
  })
}
test('actual ScriptEngine commit and committed rollback revalidate reached source key data', async () => {
  const f = await fixture(),
    content = await f.load(),
    capture = api.captureOriginalKeyItems(content, f.entities),
    id = f.descriptor.items[1].sourceId
  const engine = guardedEngine(content)
  const before = engine.snapshot(),
    tx = engine.prepareDraft((draft: any) => {
      draft.invoke({ scriptId: 'key:write' })
      draft.enlist(capture.review(id))
    })
  tx.commit()
  assert.equal(engine.snapshot().shared.variables['key:7'], 9)
  const keys = f.entities.get(id).keyRing.keys,
    row = keys[0]
  row.keyId = 1
  assert.throws(() => tx.rollback(), /changed/)
  assert.equal(engine.snapshot().shared.variables['key:7'], 9)
  row.keyId = -2147483647
  tx.rollback()
  assert.deepEqual(engine.snapshot(), before)
  assert.ok(keys[0] === row, 'the restored source row is the exact captured row')
})
test('a late source fault prevents publication and rolls back earlier real engine writes', async () => {
  const f = await fixture(),
    content = await f.load(),
    capture = api.captureOriginalKeyItems(content, f.entities),
    id = f.descriptor.items[0].sourceId
  let published = 0
  const engine = guardedEngine(content)
  const before = engine.snapshot(),
    tx = engine.prepareDraft((draft: any) => {
      draft.invoke({ scriptId: 'key:write' })
      draft.enlist(capture.review(id))
      draft.enlist({
        apply() {
          throw Error('last source test fault')
        },
        rollback() {},
        publish() {
          published++
        },
      })
    })
  assert.throws(() => tx.commit(), /last source test fault/)
  assert.deepEqual(engine.snapshot(), before)
  assert.equal(published, 0)
  capture.assertCurrent(id)
})
