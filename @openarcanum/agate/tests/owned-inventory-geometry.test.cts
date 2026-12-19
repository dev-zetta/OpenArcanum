// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalPotionsFixture } =
  require('./fixtures/original-potions.cts') as import('./fixtures/original-potions.cts').OwnedOriginalPotionsFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalPotionContent'; export * from './server/authority/OwnedInventoryGeometry';
    export {default as OriginalPotionInventoryProfile} from './server/authority/OriginalPotionInventoryProfile';
    export {default as Manager} from './shared/entity/Manager'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {checkOriginalInventoryInsertion,buildOriginalInventoryOccupancy} from './server/trade/OriginalInventoryGrid';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-inventory-geometry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
async function fixture(options: { omittedSlot?: boolean } = {}) {
  const source = originalPotionsFixture(api),
    content = await source.load(),
    base = await source.instantiate(content)
  base.profile.dispose()
  base.ownership.clear()
  const descriptor: any = { format: 'openarcanum-owned-inventory-geometry', version: 1, items: [] },
    files = new Map<string, Buffer>(),
    entities: any[] = [],
    documents: any[] = []
  const types = ['Weapon', 'Armor', 'Generic', 'Key'],
    shapes = [
      [2, 3],
      [2, 2],
      [1, 2],
      [1, 1],
    ],
    positions = [0, 3, 6, 9]
  for (let index = 0; index < types.length; index++) {
    const type = types[index]!,
      prototypeId = 30001 + index,
      id = `Owned/gear-${type.toLowerCase()}.json`
    const prototype: any = {
      Base: { type, prototype: prototypeId, location: [10, 10], offset: [0, 0], flags: ['Inventory'] },
      Item: {
        flags: [],
        parent: source.actorId,
        invLocation: positions[index],
        weight: 10,
        magicWeightAdj: 0,
        magicTechComplexity: 0,
      },
      [type]: { flags: [], ...(type === 'Key' ? { keyId: 77 } : {}) },
    }
    base.prototypeDocuments.set(String(prototypeId), prototype)
    await base.manager.loadPrototype(String(prototypeId), String(prototypeId))
    const document: any = {
      Base: { prototype: prototypeId },
      Item: { parent: source.actorId, invLocation: positions[index] },
    }
    if (options.omittedSlot && index === 0) delete document.Item.invLocation
    const bytes = Buffer.from(JSON.stringify(document))
    const entity = await base.manager.newEntity(`owned:${index}`, structuredClone(document))
    entity.sourcePath = id
    entity.map = base.map
    base.entities.set(id, entity)
    base.player.critter.inventory.push({ id, slot: index })
    entities.push(entity)
    documents.push(document)
    files.set(id, bytes)
    descriptor.items.push({
      id,
      document: { path: id, sha256: digest(bytes) },
      columns: shapes[index]![0],
      rows: shapes[index]![1],
    })
  }
  base.player.critter.inventoryIndex = entities.length
  const ownership = new api.InventoryOwnership(base.map, base.player, {
      equipmentItems: entities.slice(0, 2).map(entity => entity.sourcePath),
      getCarryCapacity: () => 1000,
    }),
    transactions = new api.AuthorityItemTransactions(ownership, base.manager)
  const reader: any = {
    manager: base.manager,
    ownership,
    async readBytes(file: string) {
      const bytes = files.get(file)
      return bytes && Buffer.from(bytes)
    },
  }
  let geometry: any = null,
    profile: any = null,
    engine: any = null
  const load = async () => {
    geometry = await api.loadOwnedInventoryGeometry(descriptor, reader)
    return geometry
  }
  const enrollFood = () => {
    profile = new api.OriginalPotionInventoryProfile(content, {
      manager: base.manager,
      entities: base.entities,
      ownership,
      actorId: source.actorId,
      transactions,
      carryCapacity: () => 1000,
      backgroundId: () => 0,
      fallbackWeight: (entity: any) => ownership.reviewedItemWeight(entity),
      fallbackFootprint: (entity: any) => geometry.footprint(entity),
    })
    ownership.bindNativeItemProfile(
      (entity: any) => profile.reviewNativeItem(entity),
      (entity: any) => profile.weight(entity),
    )
    ownership.bindIdentificationProfile((entity: any) => profile.source(entity)?.sourceFlags ?? null)
    ownership.bindOriginalItemGrid(
      (entity: any) => profile.inventoryLocation(entity) ?? geometry?.inventoryLocation(entity) ?? null,
      (snapshot: any, records: any, owners: any) => profile.validateOwnership(snapshot, records, owners),
    )
    engine = new api.ScriptEngine({
      resolver: {
        contentIdentity: content.identity,
        resolve() {
          return undefined
        },
      },
      host: {
        getObject(id: string, draft?: Draft) {
          const view = ownership.itemView(id, draft),
            entity = view?.entity ?? (id === '0' || id === source.actorId ? base.player : base.entities.get(id))
          return entity
            ? {
                id,
                type: entity.base.type,
                prototype: entity.base.prototype,
                location: view?.location ?? [entity.base.location.x, entity.base.location.y],
              }
            : null
        },
        isOff: () => false,
        prepareObjectWrites(writes: readonly unknown[]) {
          assert.equal(writes.length, 0)
          return { apply() {}, rollback() {} }
        },
        finalizeDraft(draft: Draft) {
          transactions.finalizeDraft(draft)
          ownership.prepareNativeItemDraft(draft, base.manager.entities)
          ownership.finalizeDraft(draft)
        },
        emitPresentation() {},
      },
    })
    return { profile, engine }
  }
  return {
    ...base,
    source,
    content,
    ownership,
    transactions,
    descriptor,
    reader,
    files,
    gear: entities,
    documents,
    load,
    enrollFood,
    close() {
      engine?.dispose()
      geometry?.dispose()
      profile?.dispose()
      ownership.clear()
      base.close()
      files.clear()
    },
  }
}
test('absent declaration grants no fallback and explicit geometry stays detached and ordered by stable ID', async t => {
  assert.equal(await api.loadOwnedInventoryGeometry(null, undefined), null)
  const f = await fixture()
  t.after(() => f.close())
  const cap = await f.load()
  assert.deepEqual(
    f.gear.map(entity => cap.footprint(entity)),
    [
      { columns: 2, rows: 3 },
      { columns: 2, rows: 2 },
      { columns: 1, rows: 2 },
      { columns: 1, rows: 1 },
    ],
  )
  assert.deepEqual(
    f.gear.map(entity => cap.inventoryLocation(entity)),
    [0, 3, 6, 9],
  )
  assert.equal(Object.isFrozen(cap), true)
  assert.equal(Object.isFrozen(cap.sources), true)
  assert.equal(Object.isFrozen(cap.footprint(f.gear[0])), true)
  const identity = cap.identity
  f.descriptor.items[0].columns = 9
  assert.equal(cap.footprint(f.gear[0]).columns, 2)
  assert.equal(cap.identity, identity)
  assert.throws(() => cap.footprint(f.entities.get(f.content.items[0].id)), /no exact authored/)
  assert.equal(cap.inventoryLocation(f.entities.get(f.content.items[0].id)), null)
})
test('real fixed Food can join owned gear without inventing one-cell footprints and forged overlap fails', async t => {
  const f = await fixture()
  t.after(() => f.close())
  await f.load()
  const { profile, engine } = f.enrollFood(),
    id = f.content.items[0].id
  let placement: any
  const tx = engine.prepareDraft((draft: Draft) => {
    placement = api.checkOriginalInventoryInsertion(profile.nativeItemInsertionHost(id, f.source.actorId, draft))
    assert.deepEqual(placement, { code: 0, inventoryLocation: 7 })
    f.ownership.stageItemPickup(id, f.source.actorId, draft)
    f.ownership.stageItemInsertion(id, f.source.actorId, placement.inventoryLocation, draft)
  })
  tx.commit()
  assert.equal(f.entities.get(id).item.parent, f.source.actorId)
  const checkpoint = f.ownership.checkpointStates()
  profile.validateOwnership(checkpoint, f.ownership.items, f.ownership.owners)
  const overlap = structuredClone(checkpoint)
  overlap.items.find((row: any) => row.id === id).inventoryLocation = 0
  assert.throws(() => f.ownership.validateCheckpoint(overlap), /overlap/)
  tx.rollback()
  assert.equal(f.entities.get(id).item.parent, null)
  assert.deepEqual(profile.footprint(f.gear[0]), { columns: 2, rows: 3 })
})
test('whole JSON hashes and actual loader inputs both bind the authored dimensions', async t => {
  for (const kind of ['hash', 'loader'] as const) {
    const f = await fixture()
    t.after(() => f.close())
    const row = f.descriptor.items[0]
    if (kind === 'hash') f.files.get(row.document.path)![0] ^= 1
    else {
      const bytes = Buffer.from(JSON.stringify({ ...f.documents[0], Item: { ...f.documents[0].Item, weight: 10 } }))
      f.files.set(row.document.path, bytes)
      row.document.sha256 = digest(bytes)
    }
    await assert.rejects(f.load(), kind === 'hash' ? /whole document hash/ : /loader-time input/)
  }
})
test('an inherited current slot cannot replace an explicit byte-pinned authored initial slot', async t => {
  const f = await fixture({ omittedSlot: true })
  t.after(() => f.close())
  assert.equal(f.gear[0].item.invLocation, 0)
  await assert.rejects(f.load(), /must author.*Item.invLocation/)
})
test('allocation replacement, record replacement and component or canonical PRO substitution revoke geometry', async t => {
  for (const kind of ['lease', 'record', 'base', 'item', 'type', 'prototype', 'canonical'] as const) {
    const f = await fixture()
    t.after(() => f.close())
    const cap = await f.load(),
      entity = f.gear[0]
    const base = entity.base,
      item = entity.item,
      type = base.type,
      prototypeId = base.prototype,
      record = f.ownership.items.get(entity.sourcePath),
      prototype = f.manager.prototypes.get('30001')
    if (kind === 'lease') f.manager.entities.delete(entity.id)
    if (kind === 'record') f.ownership.items.set(entity.sourcePath, { ...f.ownership.items.get(entity.sourcePath) })
    if (kind === 'base') entity.base = Object.create(entity.base)
    if (kind === 'item') entity.item = Object.create(entity.item)
    if (kind === 'type') entity.base.type = 'Generic'
    if (kind === 'prototype') entity.base.prototype++
    if (kind === 'canonical') f.manager.prototypes.set('30001', f.manager.prototypes.get('30002'))
    assert.throws(() => cap.footprint(entity), /changed/, kind)
    // Cleanup follows actual allocations/components rather than forged values.
    if (kind === 'lease') f.manager.entities.set(entity.id, entity)
    f.ownership.items.set(entity.sourcePath, record)
    entity.base = base
    entity.item = item
    base.type = type
    base.prototype = prototypeId
    f.manager.prototypes.set('30001', prototype)
  }
})
test('Food and native-profile records cannot be relabeled as owned authored geometry', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const row = f.descriptor.items[0],
    original = f.ownership.items.get(row.id)
  f.ownership.items.set(row.id, { ...original, nativeItem: true })
  await assert.rejects(f.load(), /existing owned/)
  f.ownership.items.set(row.id, original)
  f.enrollFood()
  const food = f.content.items[0],
    bytes = f.source.files.get(`placements/${food.prototypeId}.json`)!
  f.files.set(food.id, bytes)
  f.descriptor.items = [{ id: food.id, document: { path: food.id, sha256: digest(bytes) }, columns: 2, rows: 2 }]
  await assert.rejects(f.load(), /existing owned/)
})
test('invalid dimensions, duplicate identities, sparse/accessor descriptors and unsafe paths reject before reads', async t => {
  for (const kind of ['zero', 'fraction', 'overflow', 'duplicate', 'sparse', 'accessor', 'path'] as const) {
    const f = await fixture()
    t.after(() => f.close())
    let reads = 0,
      getters = 0
    f.reader.readBytes = async () => {
      reads++
      throw Error('must not read')
    }
    if (kind === 'zero') f.descriptor.items[0].columns = 0
    if (kind === 'fraction') f.descriptor.items[0].rows = 1.5
    if (kind === 'overflow') f.descriptor.items[0].rows = 0x80000000
    if (kind === 'duplicate') f.descriptor.items[1].id = f.descriptor.items[0].id
    if (kind === 'sparse') delete f.descriptor.items[0]
    if (kind === 'accessor')
      Object.defineProperty(f.descriptor.items[0], 'columns', {
        enumerable: true,
        get() {
          getters++
          return 2
        },
      })
    if (kind === 'path') f.descriptor.items[0].document.path = '../foreign.json'
    await assert.rejects(f.load(), /descriptor|duplicate/)
    assert.equal(reads, 0)
    assert.equal(getters, 0)
  }
})
test('reader and declarations are captured before awaiting, while genuine allocation changes reject', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const original = f.reader.readBytes
  let release!: () => void
  const gate = new Promise<void>(resolve => {
    release = resolve
  })
  f.reader.readBytes = async (file: string) => {
    await gate
    return original(file)
  }
  const pending = f.load()
  f.reader.readBytes = async () => {
    throw Error('replacement reader')
  }
  f.descriptor.items[0].columns = 8
  release()
  const cap = await pending
  assert.equal(cap.footprint(f.gear[0]).columns, 2)
  const other = await fixture()
  t.after(() => other.close())
  let next!: () => void
  const wait = new Promise<void>(resolve => {
      next = resolve
    }),
    read = other.reader.readBytes
  other.reader.readBytes = async (file: string) => {
    await wait
    return read(file)
  }
  const stale = other.load()
  other.ownership.items.set(other.gear[0].sourcePath, { ...other.ownership.items.get(other.gear[0].sourcePath) })
  next()
  await assert.rejects(stale, /changed/)
})
test('byte bounds precede copies, ignore byte-view getters, and disposal revokes held fallback', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const read = f.reader.readBytes
  let shadowReads = 0
  f.reader.readBytes = async (file: string) => {
    const bytes = await read(file)
    Object.defineProperty(bytes, 'byteLength', {
      get() {
        shadowReads++
        throw Error('shadow byteLength')
      },
    })
    return bytes
  }
  const cap = await f.load()
  assert.equal(shadowReads, 0)
  cap.dispose()
  assert.throws(() => cap.footprint(f.gear[0]), /disposed/)
  assert.throws(() => cap.inventoryLocation(f.gear[0]), /disposed/)
  const other = await fixture()
  t.after(() => other.close())
  other.reader.readBytes = async () => new Uint8Array(4 * 1024 * 1024 + 1)
  await assert.rejects(other.load(), /budget/)
})
