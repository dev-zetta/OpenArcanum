const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
type ScriptDraft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
type Invocation = import('../dist-types/shared/scripting/ScriptApi').ScriptInvocation
type Entity = import('../dist-types/server/authority/AuthorityTypes').AuthorityEntity
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export {default as InventoryOwnership} from './server/authority/InventoryOwnership.ts';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle.ts';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine.ts';
    export {flow} from './shared/scripting/ScriptApi.ts'; export {default as Flags} from './shared/Flags.ts';
    export {default as Location} from './shared/Location.ts';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope.ts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-item-lifecycle-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
interface ItemSpec {
  id: string
  name?: number
  slot?: number
  owner?: string | null
  type?: string
  location?: [number, number]
  ground?: boolean
  flags?: string[]
  quantity?: number
  prototype?: number
}
function fixture(
  specs: ItemSpec[] = [
    { id: 'first', name: 3608, slot: 8 },
    { id: 'second', name: 3608, slot: 1 },
    { id: 'other', name: 999, slot: 15 },
  ],
  options: any = {},
) {
  const flags = (names: string[] = []) => {
    const value = new api.Flags()
    value.add(names)
    return value
  }
  const manager = { entities: new Map() },
    tiles = new Map(),
    sectors = new Map()
  const map: any = {
    id: 'owned-items',
    width: 4,
    height: 4,
    entityManager: manager,
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 256 || y >= 256) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(point: any) {
      const key = `${Math.floor(point.x / 64)},${Math.floor(point.y / 64)}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
  }
  const owner = (id: string, type: string, location: [number, number]) => {
    const entity: any = {
      id: id === '16086.json' ? '0' : `ecs:${id}`,
      sourcePath: id,
      map,
      base: { type, prototype: 1, location: new api.Location(location), offset: { x: 0, y: 0 }, flags: flags() },
      [type === 'Container' ? 'container' : 'critter']: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
    }
    if (type === 'Npc') entity.npc = { flags: flags() }
    manager.entities.set(entity.id, entity)
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    const tile = map.getTile(...location)
    ;(tile[type] ||= {})[entity.id] = entity
    return entity
  }
  const actor = owner('16086.json', 'Pc', [5, 5]),
    follower = owner('follower', 'Npc', [8, 8]),
    box = owner('box', 'Container', [6, 6])
  const owners: any = { '16086.json': actor, follower, box },
    items = new Map<string, any>()
  for (let index = 0; index < specs.length; index++) {
    const spec = specs[index],
      parent = spec.owner === undefined ? '16086.json' : spec.owner,
      type = spec.type ?? 'Generic'
    const location = spec.location ?? [2 + index, 2]
    const entity: any = {
      id: `ecs:${spec.id}`,
      sourcePath: spec.id,
      map,
      base: {
        type,
        prototype: spec.prototype ?? 900001,
        nameIndex: spec.name ?? 3608,
        location: new api.Location(location),
        offset: { x: 7, y: -4 },
        flags: flags([...(parent === null ? [] : ['Inventory']), 'NoBlock']),
      },
      item: {
        parent,
        invLocation: 3,
        flags: flags(spec.flags ?? []),
        groundTransferSupported: type === 'Generic',
        weight: 1,
        magicTechComplexity: 0,
      },
      visual: {
        getCurrent: () => ({
          type: 'Item',
          category: 'Generic',
          subcat: 'Base',
          number: 1,
          display: 'Ground',
          stage: 'North',
          frame: 0,
        }),
      },
    }
    if (type === 'Gold') entity.gold = { quantity: spec.quantity ?? 2 }
    if (type === 'Ammo') entity.ammo = { quantity: spec.quantity ?? 2 }
    if (parent !== null) {
      const component = owners[parent].critter ?? owners[parent].container
      component.inventory.push({ id: spec.id, slot: spec.slot ?? index })
      component.inventoryIndex++
    }
    items.set(spec.id, entity)
    manager.entities.set(entity.id, entity)
    const tile = map.getTile(...location)
    ;(tile[type] ||= {})[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
  }
  if (options.inheritedComponents)
    for (const entity of items.values()) {
      const originalBase = entity.base,
        originalItem = entity.item
      if (options.inheritedComponents === 'proxy') {
        entity.base = new Proxy(
          { location: originalBase.location, offset: originalBase.offset },
          {
            get: (object, key) =>
              Reflect.has(object, key) ? Reflect.get(object, key) : Reflect.get(originalBase, key),
          },
        )
        entity.item = new Proxy(
          {},
          {
            get: (object, key) =>
              Reflect.has(object, key) ? Reflect.get(object, key) : Reflect.get(originalItem, key),
          },
        )
      } else {
        entity.base = Object.create(originalBase)
        entity.item = Object.create(originalItem)
      }
      Object.defineProperty(entity.item, 'parent', {
        value: originalItem.parent,
        writable: true,
        configurable: true,
        enumerable: true,
      })
    }
  if (options.invalidInventory) actor.critter.inventoryIndex++
  const ownership = new api.InventoryOwnership(map, actor, {
    canTakeFrom: (entity: Entity) => entity.base.type === 'Container',
  })
  const definitions = new Map<string, any>(),
    events: any[] = [],
    emitted: any[] = []
  let engine: any, lifecycle: any
  const invocation: Invocation = { scriptId: 'owned:outer', triggererId: '0', playerId: '0' }
  const hook = (point: 2 | 28, itemId: string, triggererId: string, draft: ScriptDraft, outer: Invocation) => {
    events.push({
      point,
      itemId,
      triggererId,
      playerId: outer.playerId,
      view: ownership.itemView(itemId, draft),
      names: ownership.inventoryNames(triggererId, draft),
    })
    if (options.hook)
      return options.hook(point, itemId, triggererId, draft, outer, {
        ownership,
        lifecycle,
        engine,
        definitions,
        events,
      })
    return true
  }
  lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    ...(options.reviewItem ? { reviewItem: options.reviewItem } : {}),
    invokeHook: hook,
    stageNpcCheckWield: (id: string, draft: ScriptDraft, outer: Invocation) => {
      events.push({ checkWield: id })
      options.stageNpcCheckWield?.(id, draft, outer)
    },
  })
  engine = new api.ScriptEngine({
    resolver: { contentIdentity: 'owned-lifecycle-v1', resolve: (id: string) => definitions.get(id) },
    host: {
      getObject(id: string, draft?: ScriptDraft) {
        const view = ownership.itemView(id, draft)
        const entity = view?.entity ?? (id === '0' ? actor : owners[id])
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              location: view?.location ?? [entity.base.location.x, entity.base.location.y],
              mapId: view?.map.id ?? entity.map.id,
            }
          : null
      },
      items: lifecycle,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: (draft: ScriptDraft) => ownership.finalizeDraft(draft),
      emitPresentation: (effect: unknown) => emitted.push(effect),
    },
  })
  const define = (id: string, handler: any) => {
    definitions.set(id, { id, name: id, realm: 'server', entryPoints: { 0: handler } })
    return id
  }
  define('owned:outer', () => api.flow.runDefault())
  const prepare = (action: (draft: ScriptDraft) => void) => engine.prepareDraft(action)
  return {
    map,
    actor,
    follower,
    box,
    owners,
    items,
    ownership,
    lifecycle,
    engine,
    events,
    emitted,
    invocation,
    definitions,
    define,
    prepare,
    flags,
    sectors,
  }
}

test('named destruction uses first original list NAME, immediate owner, and signed no-match values', () => {
  const f = fixture([
    { id: 'first', name: 3608, slot: 8, prototype: 12 },
    { id: 'second', name: 3608, slot: 1 },
    { id: 'prototype-only', name: 999, prototype: 3608 },
    { id: 'follower-wine', name: 3608, owner: 'follower' },
  ])
  assert.equal(f.ownership.findNamedOwnedItem('0', 3608), 'first')
  const tx = f.prepare((draft: ScriptDraft) => {
    f.lifecycle.destroyNamed(3608, '0', draft, f.invocation)
    assert.equal(f.ownership.findNamedOwnedItem('0', 3608, draft), 'second')
    assert.equal(f.ownership.findNamedOwnedItem('follower', 3608, draft), 'follower-wine')
    f.lifecycle.destroyNamed(-1, '0', draft, f.invocation)
    f.lifecycle.destroyNamed(3608, null, draft, f.invocation)
    f.lifecycle.destroyNamed(3608, 'missing', draft, f.invocation)
  })
  tx.commit()
  assert.equal(f.ownership.isDestroyed('first'), true)
  assert.equal(f.ownership.isDestroyed('second'), false)
  assert.equal(f.ownership.isDestroyed('prototype-only'), false)
  assert.equal(f.ownership.isDestroyed('follower-wine'), false)
  assert.deepEqual(f.actor.critter.inventory, [
    { id: 'second', slot: 1 },
    { id: 'prototype-only', slot: 2 },
  ])
})

test('same-draft repeated destruction is idempotent, keeps sparse slots and exact rollback references', () => {
  const f = fixture(),
    first = f.items.get('first'),
    entries = f.actor.critter.inventory,
    baseFlags = first.base.flags,
    location = first.base.location,
    offset = first.base.offset,
    sourceTile = f.map.getTile(location.x, location.y),
    bucket = sourceTile.Generic
  const initial = f.ownership.checkpointStates(),
    revision = f.ownership.lifecycleRevision
  const tx = f.prepare((draft: ScriptDraft) => {
    f.lifecycle.destroy('first', draft, f.invocation)
    f.lifecycle.destroy('first', draft, f.invocation)
    assert.equal(f.lifecycle.isDestroyed('first', draft), true)
    assert.equal(f.lifecycle.isDestroyed('first'), false)
    assert.deepEqual(f.ownership.inventoryNames('0', draft), [3608, 999])
    assert.deepEqual(f.ownership.pendingDestructionHolders(draft), ['0'])
    assert.equal(f.ownership.hasPendingItemLifecycle(draft), true)
  })
  assert.equal(f.actor.critter.inventory === entries, true)
  assert.equal(first.base.flags === baseFlags, true)
  tx.commit()
  assert.equal(f.ownership.lifecycleRevision, revision + 1)
  assert.equal(f.map.entityManager.entities.get(first.id) === first, true)
  assert.equal(first.item.invLocation, -1)
  assert.equal(first.item.parent, null)
  assert.equal(first.base.flags.has('Inventory'), false)
  assert.equal(first.base.flags.has('Destroyed'), true)
  assert.deepEqual([first.base.location.x, first.base.location.y], [5, 5])
  assert.deepEqual(first.base.offset, { x: 0, y: 0 })
  assert.equal(f.actor.critter.inventoryIndex, 2)
  tx.rollback()
  assert.equal(f.ownership.lifecycleRevision === revision, true)
  assert.equal(f.actor.critter.inventory === entries, true)
  assert.equal(first.base.flags === baseFlags, true)
  assert.equal(first.base.location === location, true)
  assert.equal(first.base.offset === offset, true)
  assert.equal(sourceTile.Generic === bucket, true)
  assert.deepEqual(f.ownership.checkpointStates(), initial)
})

test('Destroy veto keeps hook effects and outer flow while no item mutation or generation escapes', () => {
  const f = fixture(undefined, {
    hook: (point, _id, _triggerer, draft, _outer, state) => {
      if (point === 2) return draft.invoke({ scriptId: 'owned:veto', playerId: '0' })
      return true
    },
  })
  f.define('owned:veto', (ctx: any) => {
    ctx.shared.variable(10).value += 1
    ctx.ui.message('veto effect')
    return api.flow.skipDefault()
  })
  const initial = f.ownership.checkpointStates(),
    refs = f.actor.critter.inventory
  const tx = f.prepare((draft: ScriptDraft) => {
    f.lifecycle.destroy('first', draft, f.invocation)
    assert.equal(f.ownership.hasPendingItemLifecycle(draft), false)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.actor.critter.inventory === refs, true)
  assert.deepEqual(f.ownership.checkpointStates(), initial)
  assert.equal(f.ownership.lifecycleRevision, 0)
  assert.equal(f.events.length, 1)
  assert.equal(f.emitted.length, 1)
  assert.equal(f.engine.snapshot().shared.variables['owned:10'], 1)
})

test('RemoveItem notification sees candidate removal, keeps real PC audience and may nest another destruction', () => {
  const f = fixture(undefined, {
    hook: (point, id, _triggerer, draft, outer, state) => {
      if (point === 28 && id === 'first') {
        assert.equal(state.ownership.itemView(id, draft).parent, '16086.json')
        assert.equal(state.ownership.itemView(id, draft).invLocation, -1)
        assert.equal(state.ownership.itemView(id, draft).projectedInventory, true)
        assert.equal(
          state.ownership.ownedEntries('16086.json', draft).some((entry: any) => entry.id === id),
          false,
        )
        assert.equal(state.ownership.itemView(id, draft).destroyed, false)
        state.lifecycle.destroy('second', draft, outer)
        return false
      }
      return true
    },
  })
  const tx = f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('first', draft, f.invocation))
  tx.commit()
  assert.equal(f.ownership.isDestroyed('first'), true)
  assert.equal(f.ownership.isDestroyed('second'), true)
  assert.deepEqual(f.actor.critter.inventory, [{ id: 'other', slot: 15 }])
  assert.deepEqual(
    f.events.map(row => [row.point, row.itemId, row.triggererId, row.playerId]),
    [
      [2, 'first', 'first', '0'],
      [28, 'first', '0', '0'],
      [2, 'second', 'second', '0'],
      [28, 'second', '0', '0'],
    ],
  )
})

test('a late nested script fault discards earlier script, ownership and presentation effects', () => {
  const f = fixture(),
    initial = f.ownership.checkpointStates(),
    flags = f.items.get('first').base.flags,
    entries = f.actor.critter.inventory
  f.define('owned:fault', (ctx: any) => {
    ctx.shared.variable(7).value = 20
    ctx.ui.message('must not escape')
    ctx.game.destroy({ id: 'first' })
    throw new Error('late failure')
  })
  assert.throws(() => f.engine.prepare({ scriptId: 'owned:fault', triggererId: '0', playerId: '0' }), /late failure/)
  assert.deepEqual(f.ownership.checkpointStates(), initial)
  assert.equal(f.items.get('first').base.flags === flags, true)
  assert.equal(f.actor.critter.inventory === entries, true)
  assert.deepEqual(f.engine.snapshot().shared.variables, {})
  assert.deepEqual(f.emitted, [])
})

test('last participant failure restores every ownership, pose, flags and registry reference', () => {
  const f = fixture(),
    initial = f.ownership.checkpointStates(),
    item = f.items.get('first'),
    flags = item.base.flags,
    entries = f.actor.critter.inventory,
    location = item.base.location,
    sector = f.map.getSectorFromLocation(location),
    sectorMap = sector.entities
  const tx = f.prepare((draft: ScriptDraft) => {
    f.lifecycle.destroy('first', draft, f.invocation)
    draft.enlist({
      apply() {
        throw new Error('last failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /last failure/)
  assert.deepEqual(f.ownership.checkpointStates(), initial)
  assert.equal(item.base.flags === flags, true)
  assert.equal(f.actor.critter.inventory === entries, true)
  assert.equal(item.base.location === location, true)
  assert.equal(sector.entities === sectorMap, true)
  assert.equal(f.ownership.lifecycleRevision, 0)
})

test('same-content owner replacement supersedes prepared selection before any write', () => {
  const f = fixture(),
    item = f.items.get('first'),
    flags = item.base.flags,
    parent = item.item.parent
  const tx = f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('first', draft, f.invocation))
  const replacement = f.actor.critter.inventory.map(row => ({ ...row }))
  f.actor.critter.inventory = replacement
  assert.throws(() => tx.commit(), /reference changed|superseded/)
  assert.equal(f.actor.critter.inventory === replacement, true)
  assert.equal(item.base.flags === flags, true)
  assert.equal(item.item.parent === parent, true)
  assert.equal(f.ownership.isDestroyed('first'), false)
})

test('rollback supersession preflights the entire ownership write set', () => {
  const f = fixture(),
    item = f.items.get('first')
  const prepared = f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('first', draft, f.invocation))
  prepared.commit()
  const flags = item.base.flags,
    location = item.base.location,
    entries = f.actor.critter.inventory
  item.item.parent = 'forged'
  assert.throws(() => prepared.rollback(), /Destroyed item state changed|superseded/)
  assert.equal(item.base.flags === flags, true)
  assert.equal(item.base.location === location, true)
  assert.equal(f.actor.critter.inventory === entries, true)
  assert.equal(item.item.parent, 'forged')
  assert.equal(f.ownership.lifecycleRevision, 1)
})

test('fresh and consumed hosts restore live and destroyed partitions transactionally', () => {
  const f = fixture(),
    live = f.ownership.checkpointStates()
  const tx = f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('first', draft, f.invocation))
  tx.commit()
  const dead = f.ownership.checkpointStates()
  assert.deepEqual(dead.destroyed, [{ id: 'first', location: [5, 5] }])
  assert.deepEqual(
    dead.items.find(row => row.id === 'first'),
    {
      id: 'first',
      parent: null,
      groundLocation: null,
      nativePose: { mapId: 'owned-items', location: [5, 5], offset: [0, 0] },
    },
  )
  const fresh = fixture(),
    freshTx = fresh.ownership.validateCheckpoint(dead)
  freshTx.apply()
  assert.deepEqual(fresh.ownership.checkpointStates(), dead)
  freshTx.rollback()
  assert.deepEqual(fresh.ownership.checkpointStates(), live)
  const revive = f.ownership.validateCheckpoint(live)
  revive.apply()
  assert.deepEqual(f.ownership.checkpointStates(), live)
  revive.rollback()
  assert.deepEqual(f.ownership.checkpointStates(), dead)
})

test('forged duplicate, missing, unknown and still-owned tombstones are rejected', () => {
  const f = fixture(),
    live = f.ownership.checkpointStates()
  for (const change of [
    state => state.destroyed.push({ id: 'unknown', location: [5, 5] }),
    state => state.destroyed.push({ id: 'first', location: [5, 5] }),
    state => state.items.pop(),
    state => state.destroyed.push({ id: 'first', location: [5, 5] }, { id: 'first', location: [5, 5] }),
  ]) {
    const state = structuredClone(live)
    change(state)
    assert.throws(() => f.ownership.validateCheckpoint(state))
  }
})

test('unsupported first NAME match faults instead of skipping equipment or a stack', () => {
  for (const type of ['Weapon', 'Armor', 'Gold', 'Ammo']) {
    const f = fixture([
      { id: 'unsupported', name: 3608, type, slot: 8 },
      { id: 'convenient', name: 3608, slot: 1 },
    ])
    assert.throws(
      () => f.prepare((draft: ScriptDraft) => f.lifecycle.destroyNamed(3608, '0', draft, f.invocation)),
      /reviewed ordinary lifecycle|Ownership content/,
    )
    assert.equal(f.ownership.isDestroyed('convenient'), false)
  }
})

test('NPC removal stages CheckWield before its RemoveItem notification with the same draft', () => {
  const seen: unknown[] = []
  const f = fixture([{ id: 'npc-item', owner: 'follower' }], {
    stageNpcCheckWield: (id, draft) => seen.push([id, draft]),
  })
  let outerDraft: ScriptDraft
  const tx = f.prepare((draft: ScriptDraft) => {
    outerDraft = draft
    f.lifecycle.destroy('npc-item', draft, f.invocation)
  })
  tx.commit()
  assert.deepEqual(seen, [['follower', outerDraft!]])
  assert.deepEqual(
    f.events.map(row => row.checkWield ?? row.point),
    [2, 'follower', 28],
  )
  assert.equal(f.events[2].triggererId, 'follower')
  assert.deepEqual(f.items.get('npc-item').base.offset, { x: 0, y: 0 })
  assert.deepEqual([f.items.get('npc-item').base.location.x, f.items.get('npc-item').base.location.y], [8, 8])
})

test('source-reviewed unworn Food may be destroyed without invoking its Use flags', () => {
  const f = fixture([{ id: 'wine', type: 'Food', owner: 'follower', flags: ['CanUseBox', 'NeedsTarget'] }], {
    reviewItem: (entity: Entity) => entity.sourcePath === 'wine' && entity.base.type === 'Food',
  })
  const tx = f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('wine', draft, f.invocation))
  tx.commit()
  assert.equal(f.ownership.isDestroyed('wine'), true)
  assert.deepEqual(
    f.events.map(row => row.checkWield ?? row.point),
    [2, 'follower', 28],
  )
  assert.deepEqual([...f.items.get('wine').item.flags], ['CanUseBox', 'NeedsTarget'])
  assert.doesNotThrow(() => f.ownership.checkpointStates())
})

test('worlds isolate tombstones and stale transfer/drop commands cannot resurrect an item', () => {
  const a = fixture(),
    b = fixture()
  a.prepare((draft: ScriptDraft) => a.lifecycle.destroy('first', draft, a.invocation)).commit()
  assert.equal(a.ownership.isDestroyed('first'), true)
  assert.equal(b.ownership.isDestroyed('first'), false)
  assert.equal(a.ownership.canDrop('first'), false)
  assert.equal(a.ownership.put(a.box, 'first').code, 'UNKNOWN_ITEM')
  assert.equal(a.ownership.groundTarget('first').code, 'UNKNOWN_TARGET')
})

test('public lifecycle roster retains initially-ground identity and never reveals initially-held IDs', () => {
  const f = fixture([{ id: 'private-held' }, { id: 'public-ground', owner: null, location: [10, 10] }])
  assert.deepEqual(f.ownership.publicObjects(), [
    { id: 'public-ground', mapId: 'owned-items', location: [10, 10], destroyed: false },
  ])
  const tx = f.prepare((draft: ScriptDraft) => {
    f.lifecycle.destroy('private-held', draft, f.invocation)
    f.lifecycle.destroy('public-ground', draft, f.invocation)
    assert.deepEqual(f.ownership.publicObjects(draft), [
      { id: 'public-ground', mapId: 'owned-items', location: [10, 10], destroyed: true },
    ])
  })
  tx.commit()
  assert.deepEqual(f.ownership.publicObjects(), [
    { id: 'public-ground', mapId: 'owned-items', location: [10, 10], destroyed: true },
  ])
})

test('cross-sector destruction retains exact object membership and restores both registries', () => {
  const f = fixture([{ id: 'far', location: [70, 70] }]),
    item = f.items.get('far'),
    source = f.map.getSectorFromLocation(item.base.location),
    target = f.map.getSectorFromLocation(f.actor.base.location),
    originalSource = source.entities,
    originalTarget = target.entities
  const tx = f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('far', draft, f.invocation))
  tx.commit()
  assert.equal(source.entities.has(item.id), false)
  assert.equal(target.entities.get(item.id) === item, true)
  assert.equal(f.map.entityManager.entities.get(item.id) === item, true)
  tx.rollback()
  assert.equal(source.entities === originalSource, true)
  assert.equal(target.entities === originalTarget, true)
  assert.equal(source.entities.get(item.id) === item, true)
})

test('gaining unsupported spell effects after preparation fails before any ownership change', () => {
  const f = fixture(),
    item = f.items.get('first'),
    entries = f.actor.critter.inventory
  const tx = f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('first', draft, f.invocation))
  item.spell = { flags: f.flags(['Maintaining']) }
  assert.throws(() => tx.commit(), /metadata changed/)
  assert.equal(f.actor.critter.inventory === entries, true)
  assert.equal(item.item.parent, '16086.json')
  assert.equal(f.ownership.isDestroyed('first'), false)
})

test('an unfinished self-destruction hook fails explicitly within the same draft budget', () => {
  const f = fixture(undefined, {
    hook: (point, id, _triggerer, draft, outer, state) => {
      if (point === 2) state.lifecycle.destroy(id, draft, outer)
      return true
    },
  })
  assert.throws(
    () => f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('first', draft, f.invocation)),
    /Reentrant destruction/,
  )
  assert.equal(f.ownership.isDestroyed('first'), false)
})

test('Destroy2 veto runs before unsupported equipment cleanup and never consumes a later match', () => {
  const f = fixture(
    [
      { id: 'weapon', type: 'Weapon', name: 3608 },
      { id: 'later', name: 3608 },
    ],
    { hook: point => point !== 2 },
  )
  const before = f.ownership.checkpointStates()
  f.prepare((draft: ScriptDraft) => f.lifecycle.destroyNamed(3608, '0', draft, f.invocation)).commit()
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(
    f.events.map(row => row.itemId),
    ['weapon'],
  )
})

test('last unwritable item offset fails preparation before a single live write', () => {
  const f = fixture(),
    item = f.items.get('first'),
    entries = f.actor.critter.inventory,
    flags = item.base.flags
  Object.defineProperty(item.base, 'offset', {
    value: item.base.offset,
    writable: false,
    configurable: false,
    enumerable: true,
  })
  assert.throws(
    () => f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('first', draft, f.invocation)),
    /not writable/,
  )
  assert.equal(f.actor.critter.inventory === entries, true)
  assert.equal(item.base.flags === flags, true)
  assert.equal(item.item.parent, '16086.json')
  assert.equal(f.ownership.isDestroyed('first'), false)
})

test('mutating a detached original inventory prevents rollback before restoring any field', () => {
  const f = fixture(),
    original = f.actor.critter.inventory,
    item = f.items.get('first')
  const tx = f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('first', draft, f.invocation))
  tx.commit()
  const current = f.actor.critter.inventory,
    flags = item.base.flags,
    point = item.base.location
  original[0].slot = 99
  assert.throws(() => tx.rollback(), /contents changed/)
  assert.equal(f.actor.critter.inventory === current, true)
  assert.equal(item.base.flags === flags, true)
  assert.equal(item.base.location === point, true)
})

test('superseded sector rollback leaves every committed ownership field intact', () => {
  const f = fixture([{ id: 'far', location: [70, 70] }]),
    item = f.items.get('far'),
    source = f.map.getSectorFromLocation(item.base.location),
    detached = source.entities
  const tx = f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('far', draft, f.invocation))
  tx.commit()
  const entries = f.actor.critter.inventory,
    flags = item.base.flags,
    point = item.base.location
  detached.set('foreign', f.actor)
  assert.throws(() => tx.rollback(), /Sector placement was superseded/)
  assert.equal(f.actor.critter.inventory === entries, true)
  assert.equal(item.base.flags === flags, true)
  assert.equal(item.base.location === point, true)
  assert.equal(f.ownership.isDestroyed('far'), true)
})

test('an initially-ground public identity remains projected while held and after destruction', () => {
  const f = fixture([{ id: 'public-ground', owner: null, location: [5, 6] }])
  assert.equal(f.ownership.pickup('public-ground').code, undefined)
  assert.deepEqual(f.ownership.publicObjects(), [
    { id: 'public-ground', mapId: 'owned-items', location: [5, 6], destroyed: false },
  ])
  f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('public-ground', draft, f.invocation)).commit()
  assert.deepEqual(f.ownership.publicObjects(), [
    { id: 'public-ground', mapId: 'owned-items', location: [5, 5], destroyed: true },
  ])
})

test('missing NAME evidence cannot skip an earlier unknown item to consume a later match', () => {
  const f = fixture()
  delete f.items.get('first').base.nameIndex
  assert.throws(
    () => f.prepare((draft: ScriptDraft) => f.lifecycle.destroyNamed(3608, '0', draft, f.invocation)),
    /NAME is unavailable/,
  )
  assert.equal(f.ownership.isDestroyed('second'), false)
})

test('cross-map item tombstones save destination identity and restore exact manager and sector references', () => {
  const f = fixture([{ id: 'travelled', location: [70, 70] }]),
    item = f.items.get('travelled'),
    tiles = new Map(),
    sectors = new Map()
  const second: any = {
    ...f.map,
    id: 'second-map',
    getTile(x: number, y: number) {
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(point: any) {
      const key = `${Math.floor(point.x / 64)},${Math.floor(point.y / 64)}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
  }
  api.bindAuthorityWorld(
    new Map([
      [f.map.id, f.map],
      [second.id, second],
    ]),
    f.map,
  )
  f.map.getSectorFromLocation(f.actor.base.location).entities.delete(f.actor.id)
  delete f.map.getTile(f.actor.base.location.x, f.actor.base.location.y).Pc[f.actor.id]
  f.actor.map = second
  f.actor.base.location = new api.Location([9, 9])
  second.getTile(9, 9).Pc = { [f.actor.id]: f.actor }
  second.getSectorFromLocation(f.actor.base.location).entities.set(f.actor.id, f.actor)
  const sourceSector = f.map.getSectorFromLocation(item.base.location),
    sourceRegistry = sourceSector.entities,
    targetSector = second.getSectorFromLocation(f.actor.base.location),
    targetRegistry = targetSector.entities
  const tx = f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('travelled', draft, f.invocation))
  tx.commit()
  const saved = f.ownership.checkpointStates()
  assert.deepEqual(saved.destroyed, [{ id: 'travelled', location: [9, 9], mapId: 'second-map' }])
  assert.deepEqual(saved.items, [
    {
      id: 'travelled',
      parent: null,
      groundLocation: null,
      groundMapId: null,
      nativePose: { mapId: 'second-map', location: [9, 9], offset: [0, 0] },
    },
  ])
  assert.equal(f.ownership.itemView('travelled').map === second, true)
  assert.equal(sourceSector.entities.has(item.id), false)
  assert.equal(targetSector.entities.get(item.id) === item, true)
  tx.rollback()
  assert.equal(item.map === f.map, true)
  assert.equal(sourceSector.entities === sourceRegistry, true)
  assert.equal(targetSector.entities === targetRegistry, true)
  assert.equal(f.map.entityManager.entities.get(item.id) === item, true)
})

test('inherited and fallback-proxy item metadata survives tombstone normalization and both restore directions', () => {
  for (const inheritedComponents of ['class', 'proxy']) {
    const f = fixture(undefined, { inheritedComponents }),
      item = f.items.get('first'),
      base = item.base,
      component = item.item,
      flags = base.flags,
      live = f.ownership.checkpointStates()
    assert.equal(Object.hasOwn(base, 'type'), false)
    assert.equal(Object.hasOwn(component, 'weight'), false)
    f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('first', draft, f.invocation)).commit()
    assert.equal(item.base === base, true)
    assert.equal(item.item === component, true)
    assert.doesNotThrow(() => f.ownership.validateCurrent())
    const dead = f.ownership.checkpointStates()
    const restore = f.ownership.validateCheckpoint(live)
    restore.apply()
    assert.deepEqual(f.ownership.checkpointStates(), live)
    restore.rollback()
    assert.deepEqual(f.ownership.checkpointStates(), dead)
    assert.equal(flags.has('Inventory'), true, 'source prototype flags were not overwritten')
  }
})

test('eager cross-sector drop preserves sector membership for subsequent checkpoint and destruction', () => {
  const f = fixture([{ id: 'carried', location: [70, 70] }]),
    item = f.items.get('carried'),
    source = f.map.getSectorFromLocation(item.base.location),
    target = f.map.getSectorFromLocation(f.actor.base.location)
  assert.equal(f.ownership.drop('carried').code, undefined)
  assert.equal(source.entities.has(item.id), false)
  assert.equal(target.entities.get(item.id) === item, true)
  assert.doesNotThrow(() => f.ownership.checkpointStates())
  f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('carried', draft, f.invocation)).commit()
  assert.equal(f.ownership.isDestroyed('carried'), true)
  assert.equal(target.entities.get(item.id) === item, true)
})

test('invalid recovered ownership disables optional destruction without preventing world construction', () => {
  const f = fixture(undefined, { invalidInventory: true })
  assert.equal(f.ownership.invalidBaseline, true)
  assert.equal(f.ownership.canDestroy('first'), false)
  assert.throws(
    () => f.prepare((draft: ScriptDraft) => f.lifecycle.destroy('first', draft, f.invocation)),
    /reviewed ordinary lifecycle|Ownership content/,
  )
  assert.throws(() => f.ownership.checkpointStates(), /Ownership content is inconsistent/)
  assert.throws(() => f.ownership.bindDestructionProfile(() => true), /already bound/)
  assert.equal(f.ownership.isDestroyed('first'), false)
})

test('checkpoint cannot reorder same-NAME NPC items or surviving entries after compaction', () => {
  const specs: ItemSpec[] = [
    { id: 'npc-first', owner: 'follower', name: 3608, slot: 8 },
    { id: 'npc-second', owner: 'follower', name: 3608, slot: 1 },
    { id: 'npc-third', owner: 'follower', name: 3608, slot: 6 },
  ]
  const f = fixture(specs),
    live = f.ownership.checkpointStates()
  assert.equal(f.ownership.findNamedOwnedItem('follower', 3608), 'npc-first')
  const reordered = structuredClone(live)
  reordered.owners.find(row => row.id === 'follower').items.reverse()
  assert.throws(() => f.ownership.validateCheckpoint(reordered), /Immovable inventory order changed/)
  f.prepare((draft: ScriptDraft) => f.lifecycle.destroyNamed(3608, 'follower', draft, f.invocation)).commit()
  const consumed = f.ownership.checkpointStates(),
    remaining = consumed.owners.find(row => row.id === 'follower').items
  assert.deepEqual(remaining, [
    { id: 'npc-second', slot: 1 },
    { id: 'npc-third', slot: 6 },
  ])
  assert.equal(f.ownership.findNamedOwnedItem('follower', 3608), 'npc-second')
  const forgedSurvivors = structuredClone(consumed)
  forgedSurvivors.owners.find(row => row.id === 'follower').items.reverse()
  assert.throws(() => f.ownership.validateCheckpoint(forgedSurvivors), /Immovable inventory order changed/)
  const fresh = fixture(specs)
  fresh.ownership.validateCheckpoint(consumed).apply()
  assert.equal(fresh.ownership.findNamedOwnedItem('follower', 3608), 'npc-second')
  assert.deepEqual(fresh.ownership.checkpointStates(), consumed)
})
