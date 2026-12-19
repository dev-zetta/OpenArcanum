// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {default as InventoryOwnership,removeInventoryNativeEquipment,insertInventoryNativeEquipment} from './server/authority/InventoryOwnership';" +
          "export {default as AuthorityItemTransactions,coordinateAuthorityItemLifecycleDraft,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';" +
          "export {default as Manager} from './shared/entity/Manager';export {default as ScriptEngine} from './shared/scripting/ScriptEngine';" +
          "export {buildOriginalInventoryOccupancy} from './server/trade/OriginalInventoryGrid';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-native-equipment-ledger.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

/** Authored native-item ledger fixture. All actors/items are genuine Manager
 * allocations and every draft/registration/token is real. Its explicit owned
 * native profile is not an ordinary Source8152 enrollment or eligibility proof. */
async function fixture(t: import('node:test').TestContext, native = true) {
  const definitions = [
      { name: 'body', prototype: 900001, location: 1006 },
      { name: 'ring', prototype: 900002, location: 0 },
      { name: 'tail', prototype: 900003, location: 1 },
    ],
    documents: Record<string, any> = {
      16086: {
        Base: { type: 'Pc', prototype: 16086, location: [3, 4], offset: [0, 0], flags: [] },
        Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
      },
      17106: {
        Base: { type: 'Npc', prototype: 17106, location: [10, 10], offset: [0, 0], flags: [] },
        Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
        Npc: { flags: ['WaypointsDay', 'CheckWield'] },
      },
    }
  for (const row of definitions)
    documents[String(row.prototype)] = {
      Base: {
        type: 'Armor',
        prototype: row.prototype,
        location: [12, 8],
        offset: [-2, 3],
        flags: ['Inventory', 'NoBlock'],
      },
      Item: {
        parent: null,
        invLocation: row.location,
        flags: [],
        weight: 1,
        magicWeightAdj: 0,
        magicTechComplexity: 0,
      },
      Armor: { flags: [] },
    }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>(),
    map: any = {
      id: 'Owned native equipment',
      width: 4,
      height: 4,
      entityManager: manager,
      world: { events },
      getTile(x: number, y: number) {
        if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= 256 || y >= 256) return undefined
        const key = x + ',' + y
        if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
        return tiles.get(key)
      },
      getSectorFromLocation(location: any) {
        const key = (location.x >> 6) + ',' + (location.y >> 6)
        if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
        return sectors.get(key)
      },
      isTileBlocked() {
        return false
      },
    }
  const register = (entity: any, sourcePath: string) => {
    entity.sourcePath = sourcePath
    entity.map = map
    const tile = map.getTile(entity.base.location.x, entity.base.location.y)
    ;(tile[entity.base.type] ||= Object.create(null))[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    return entity
  }
  const player = register(await manager.newEntity('0', { Base: { prototype: 16086 } }), '16086.json'),
    holderId = 'Owned/ordinary-npc.json',
    holder = register(
      await manager.newEntity('owned-npc', {
        Base: { prototype: 17106 },
        Critter: {
          inventory: definitions.map((row, slot) => ({ id: 'Owned/' + row.name + '.json', slot })),
          inventoryIndex: definitions.length,
        },
      }),
      holderId,
    ),
    items = new Map<string, any>()
  for (const row of definitions)
    items.set(
      row.name,
      register(
        await manager.newEntity('gear:' + row.name, {
          Base: { prototype: row.prototype, location: [12 + definitions.indexOf(row), 8] },
          Item: { parent: holderId, invLocation: row.location },
        }),
        'Owned/' + row.name + '.json',
      ),
    )
  const ownership = new api.InventoryOwnership(map, player),
    sources = new Map(definitions.map(row => ['Owned/' + row.name + '.json', row]))
  const identity = (entity: any) => {
    const row = sources.get(entity.sourcePath)
    return (
      !!row &&
      items.get(row.name) === entity &&
      entity.base.type === 'Armor' &&
      entity.base.prototype === row.prototype &&
      entity.item.weight === 1 &&
      entity.item.magicWeightAdj === 0
    )
  }
  if (native) ownership.bindNativeItemProfile(identity)
  ownership.bindOriginalItemGrid(
    (entity: any) => {
      const row = sources.get(entity.sourcePath)
      if (!identity(entity) || !row) throw Error('Owned item source changed')
      return row.location
    },
    (saved: any, records: ReadonlyMap<string, any>) => {
      for (const owner of saved.owners)
        api.buildOriginalInventoryOccupancy(
          owner.id === holderId ? 'Npc' : 'Pc',
          owner.items.map((entry: any) => {
            const record = records.get(entry.id),
              row = saved.items.find((value: any) => value.id === entry.id)
            if (!record || !sources.has(entry.id) || !row) throw Error('Owned inventory footprint missing')
            return {
              id: entry.id,
              inventoryLocation: row.inventoryLocation,
              footprint: () => Object.freeze({ columns: 1, rows: 1 }),
            }
          }),
        )
    },
  )
  const transactions = new api.AuthorityItemTransactions(ownership, manager)
  const engine = new api.ScriptEngine({
    resolver: {
      contentIdentity: 'owned-native-equipment-ledger-v1',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject(id: string, draft?: Draft) {
        const view = ownership.itemView(id, draft),
          entity =
            view?.entity ??
            (id === '0' || id === player.sourcePath ? player : id === holder.sourcePath ? holder : undefined)
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              location: view?.location ?? [entity.base.location.x, entity.base.location.y],
            }
          : null
      },
      isOff() {
        return false
      },
      prepareObjectWrites(writes: readonly unknown[]) {
        assert.equal(writes.length, 0)
        return { apply() {}, rollback() {} }
      },
      finalizeDraft(draft: Draft) {
        transactions.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
      emitPresentation() {},
    },
  })
  transactions.bindScriptEngine(engine)
  const prepare = (action: (draft: Draft) => void) => engine.prepareDraft(action),
    save = () => structuredClone(ownership.checkpointStates()),
    remove = (draft: Draft, item = items.get('ring'), owner = holder, coordinator = transactions) =>
      api.removeInventoryNativeEquipment(ownership, coordinator, item, owner, draft),
    insert = (
      draft: Draft,
      token: any,
      location = 1001,
      item = items.get('ring'),
      owner = holder,
      coordinator = transactions,
    ) => api.insertInventoryNativeEquipment(ownership, coordinator, item, owner, location, draft, token),
    equip = (location = 1001) =>
      prepare((draft: Draft) => {
        const token = remove(draft)
        insert(draft, token, location)
      })
  t.after(() => {
    engine.dispose()
    ownership.clear()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    items.clear()
    tiles.clear()
    sectors.clear()
  })
  return {
    manager,
    map,
    player,
    holder,
    holderId,
    items,
    ownership,
    transactions,
    engine,
    prepare,
    save,
    remove,
    insert,
    equip,
  }
}
function publish(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}
function projected(f: any, draft?: Draft) {
  const owner = f.ownership.inventoryOwnerView(f.holderId, draft),
    view = f.ownership.itemView(f.items.get('ring').sourcePath, draft)
  return {
    order: owner.entries.map((row: any) => row.id),
    slots: owner.entries.map((row: any) => row.slot),
    count: owner.inventoryIndex,
    parent: view.parent,
    location: view.invLocation,
    inventory: view.projectedInventory,
  }
}
const refused =
  /equipment|continuation|coordinator|draft|allocation|reviewed|occupied|slot|grid|worn|unavailable|same-holder/i

test('owned native equipment changes a real slot and dense order through the genuine coordinator', async t => {
  const f = await fixture(t),
    before = f.save(),
    ring = f.items.get('ring'),
    body = f.items.get('body'),
    tail = f.items.get('tail'),
    registry = f.manager.entities,
    lease = f.manager.captureEntityAllocation(ring),
    pose = [ring.base.location.x, ring.base.location.y, ring.base.offset.x, ring.base.offset.y]
  let draft!: Draft, removed: any
  const tx = f.prepare((value: Draft) => {
    draft = value
    const token = f.remove(value)
    removed = projected(f, value)
    assert.equal(token.holder === f.holder, true)
    f.insert(value, token)
  })
  assert.deepEqual(f.save(), before)
  assert.deepEqual(removed, {
    order: [body.sourcePath, tail.sourcePath],
    slots: [0, 1],
    count: 2,
    parent: f.holderId,
    location: -1,
    inventory: true,
  })
  assert.deepEqual(projected(f, draft), {
    order: [body.sourcePath, tail.sourcePath, ring.sourcePath],
    slots: [0, 1, 2],
    count: 3,
    parent: f.holderId,
    location: 1001,
    inventory: true,
  })
  assert.equal(
    api.readAuthorityItemFinalCandidate(f.transactions.finalCandidate(draft), f.transactions).phase,
    'prepared',
  )
  publish(tx)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(lease.isCurrent(), true)
  assert.equal(ring.item.invLocation, 1001)
  assert.equal(ring.item.parent, f.holderId)
  assert.deepEqual([ring.base.location.x, ring.base.location.y, ring.base.offset.x, ring.base.offset.y], pose)
  assert.deepEqual(projected(f), projected(f, draft))
  const saved = f.save()
  assert.throws(
    () =>
      f.prepare((value: Draft) => {
        api.coordinateAuthorityItemLifecycleDraft(f.transactions, f.ownership, value)
        const token = f.ownership.stageForcedRemoval(ring.sourcePath, f.holderId, value)
        f.ownership.stageItemInsertion(ring.sourcePath, f.holderId, 1002, value, token)
      }),
    /grid cannot change worn|worn or hotkey/,
  )
  assert.deepEqual(f.save(), saved)
})

test('owned native equipment checkpoints keep only the current same-holder projection and undo its replacement', async t => {
  const f = await fixture(t),
    initial = f.save()
  publish(f.equip())
  const worn = f.save(),
    ring = f.items.get('ring')
  const bad = structuredClone(worn)
  bad.items.find((row: any) => row.id === ring.sourcePath)!.inventoryLocation = 1002
  assert.throws(() => f.ownership.validateCheckpoint(bad), /worn or hotkey/)
  const foreign = structuredClone(worn),
    from = foreign.owners.find((row: any) => row.id === f.holderId)!,
    to = foreign.owners.find((row: any) => row.id === f.player.sourcePath)!
  from.items = from.items
    .filter((row: any) => row.id !== ring.sourcePath)
    .map((row: any, slot: number) => ({ ...row, slot }))
  from.inventoryIndex = from.items.length
  to.items = [{ id: ring.sourcePath, slot: 0 }]
  to.inventoryIndex = 1
  foreign.items.find((row: any) => row.id === ring.sourcePath)!.parent = f.player.sourcePath
  assert.throws(() => f.ownership.validateCheckpoint(foreign), /worn or hotkey/)
  const same = f.ownership.validateCheckpoint(worn)
  same.apply()
  same.preflight(true)
  same.rollback()
  assert.deepEqual(f.save(), worn)
  const older = f.ownership.validateCheckpoint(initial)
  older.apply()
  assert.deepEqual(f.save(), initial)
  assert.throws(() => f.ownership.validateCheckpoint(worn), /worn or hotkey/)
  older.rollback()
  assert.deepEqual(f.save(), worn)
  assert.doesNotThrow(() => f.ownership.validateCheckpoint(worn))
  const fresh = await fixture(t)
  assert.throws(
    () => fresh.ownership.validateCheckpoint(worn),
    /worn or hotkey/,
    'a current-world ledger allowance is not a fresh Source restore grant',
  )
})

test('owned native equipment rejects copied ordinary foreign stale and wrong-slot continuations', async t => {
  const f = await fixture(t),
    before = f.save(),
    ring = f.items.get('ring'),
    cases: [string, (draft: Draft, token: any) => void][] = [
      ['copied', (d, k) => f.insert(d, { ...k })],
      ['holder', (d, k) => f.insert(d, k, 1001, ring, f.player)],
      ['occupied', (d, k) => f.insert(d, k, 1006)],
      ['hotkey', (d, k) => f.insert(d, k, 2000)],
      ['negative', (d, k) => f.insert(d, k, -1)],
      ['grid-only', (d, k) => f.insert(d, k, 2)],
      ['fake coordinator', (d, k) => f.insert(d, k, 1001, ring, f.holder, { ...f.transactions })],
    ]
  let fakeGuards = 0,
    fakeEnlists = 0,
    fakeToken: any
  const fake = {
    guard(action: () => unknown) {
      fakeGuards++
      if (fakeGuards === 1) return undefined
      return action()
    },
    enlist() {
      fakeEnlists++
    },
  }
  assert.throws(() => {
    fakeToken = api.removeInventoryNativeEquipment(f.ownership, f.transactions, ring, f.holder, fake)
  }, /active draft/)
  assert.equal(fakeGuards, 0, 'authenticate the actual engine draft before any caller guard')
  assert.equal(fakeEnlists, 0)
  assert.equal(fakeToken, undefined)
  assert.deepEqual(f.save(), before)
  const alternate = new api.AuthorityItemTransactions(f.ownership, f.manager)
  alternate.bindScriptEngine(f.engine)
  cases.push(['different genuine coordinator', (d, k) => f.insert(d, k, 1001, ring, f.holder, alternate)])
  for (const [name, action] of cases) {
    assert.throws(
      () =>
        f.prepare((d: Draft) => {
          const k = f.remove(d)
          action(d, k)
        }),
      refused,
      name,
    )
    assert.deepEqual(f.save(), before)
  }
  assert.throws(
    () =>
      f.prepare((d: Draft) => {
        api.coordinateAuthorityItemLifecycleDraft(f.transactions, f.ownership, d)
        const k = f.ownership.stageForcedRemoval(ring.sourcePath, f.holderId, d)
        f.insert(d, k)
      }),
    refused,
  )
  assert.deepEqual(f.save(), before)
  let old: any, oldDraft!: Draft
  const tx = f.prepare((d: Draft) => {
    oldDraft = d
    old = f.remove(d)
    f.insert(d, old)
  })
  tx.rollback()
  assert.throws(
    () => api.insertInventoryNativeEquipment(f.ownership, f.transactions, ring, f.holder, 1001, oldDraft, old),
    refused,
  )
  assert.throws(() => f.prepare((d: Draft) => f.insert(d, old)), refused)
  assert.deepEqual(f.save(), before)
  assert.throws(
    () =>
      f.engine.prepareDraft((d: Draft) =>
        api.removeInventoryNativeEquipment(f.ownership, { ...f.transactions }, ring, f.holder, d),
      ),
    refused,
  )
  assert.deepEqual(f.save(), before)
})

test('owned native equipment rewinds an actual late apply fault and permits an exact retry', async t => {
  const f = await fixture(t),
    initial = f.save(),
    ring = f.items.get('ring'),
    registry = f.manager.entities,
    lease = f.manager.captureEntityAllocation(ring)
  let applied: any
  f.engine.host.prepareFinalizedWorld = () => ({
    apply() {
      applied = f.save()
      assert.equal(ring.item.invLocation, 1001)
      throw Error('owned equipment late HOST fault')
    },
    rollback() {},
    discard() {},
  })
  const failed = f.equip()
  assert.throws(() => failed.commit(), /owned equipment late HOST fault/)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(lease.isCurrent(), true)
  assert.deepEqual(f.save(), initial)
  assert.throws(
    () => f.ownership.validateCheckpoint(applied),
    /worn or hotkey/,
    'undone slot authorization must not survive the physical rollback',
  )
  delete f.engine.host.prepareFinalizedWorld
  publish(f.equip())
  assert.equal(ring.item.invLocation, 1001)
  assert.equal(lease.isCurrent(), true)
})

test('owned native equipment drop revokes the old held worn checkpoint allowance', async t => {
  const f = await fixture(t)
  publish(f.equip())
  const worn = f.save(),
    ring = f.items.get('ring')
  const drop = f.prepare((d: Draft) => {
    const token = f.remove(d)
    f.ownership.finishDrop(ring.sourcePath, token, { mapId: f.map.id, location: [20, 20] }, d)
  })
  publish(drop)
  const view = f.ownership.itemView(ring.sourcePath)
  assert.equal(view.parent, null)
  assert.equal(view.invLocation, -1)
  assert.equal(view.projectedInventory, false)
  assert.deepEqual(view.location, [20, 20])
  assert.throws(() => f.ownership.validateCheckpoint(worn), /worn or hotkey/)
  assert.doesNotThrow(() => f.save())
})

test('owned native equipment refuses unbound native records and expired real allocation leases', async t => {
  const f = await fixture(t, false),
    before = f.save()
  assert.throws(() => f.equip(), refused)
  assert.deepEqual(f.save(), before)
  const g = await fixture(t),
    ring = g.items.get('ring'),
    lease = g.manager.captureEntityAllocation(ring)
  assert.throws(
    () =>
      g.prepare((d: Draft) => {
        const token = g.remove(d)
        g.manager.removeEntity(ring)
        assert.equal(lease.isCurrent(), false)
        g.insert(d, token)
      }),
    /allocation expired/,
  )
})
