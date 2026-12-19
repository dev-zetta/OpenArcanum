const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
type Invocation = import('../dist-types/shared/scripting/ScriptApi').ScriptInvocation
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {flow} from './shared/scripting/ScriptApi'; export {default as Flags} from './shared/Flags';
    export {default as Location} from './shared/Location';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-item-reset.ts',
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
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

interface ItemSpec {
  id: string
  owner?: string
  location?: [number, number]
  flags?: string[]
}
interface HookState {
  ownership: any
  lifecycle: any
  engine: any
  items: Map<string, any>
  events: any[]
}
interface Options {
  hook?(point: 2 | 28, id: string, triggerer: string, draft: Draft, invocation: Invocation, state: HookState): unknown
  maintenance?: false | ((id: string, draft: Draft) => unknown)
}

/** Independently authored fixture source, not retail stock admission. The exact
 * registered allocations/components and complete immutable source fields grant
 * native lifecycle permission; ownership validates their mutable projections. */
function fixture(specs: ItemSpec[] = [{ id: 'herb' }], options: Options = {}) {
  const flags = (names: string[] = []) => {
    const value = new api.Flags()
    value.add(names)
    return value
  }
  const manager = { entities: new Map<string, any>() },
    tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  const map: any = {
    id: 'authored-native-items',
    width: 4,
    height: 4,
    entityManager: manager,
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 256 || y >= 256) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(point: { x: number; y: number }) {
      const key = `${Math.floor(point.x / 64)},${Math.floor(point.y / 64)}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
  }
  const owner = (sourcePath: string, type: string, location: [number, number]) => {
    const entity: any = {
      id: type === 'Pc' ? '0' : `ecs:${sourcePath}`,
      sourcePath,
      map,
      base: { type, prototype: 1, location: new api.Location(location), offset: { x: 0, y: 0 }, flags: flags() },
      [type === 'Container' ? 'container' : 'critter']: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
    }
    if (type === 'Npc') entity.npc = { flags: flags() }
    manager.entities.set(entity.id, entity)
    ;(map.getTile(...location)[type] ||= {})[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    return entity
  }
  const actor = owner('pc-source', 'Pc', [5, 5]),
    stock = owner('stock', 'Container', [6, 6]),
    npc = owner('npc', 'Npc', [8, 8])
  const owners: Record<string, any> = { 'pc-source': actor, stock, npc },
    items = new Map<string, any>(),
    proofs = new Map<any, any>()
  for (const [index, spec] of specs.entries()) {
    const parent = spec.owner ?? 'stock',
      location = spec.location ?? [70 + index, 70]
    const entity: any = {
      id: `ecs:${spec.id}`,
      sourcePath: spec.id,
      map,
      base: {
        type: 'Food',
        prototype: 100001,
        nameIndex: 3608,
        location: new api.Location(location),
        offset: { x: 7, y: -4 },
        flags: flags(['Inventory', 'NoBlock']),
      },
      item: {
        parent,
        invLocation: 3 + index,
        flags: flags(spec.flags ?? ['NoDrop']),
        weight: 1,
        magicWeightAdj: 0,
        magicTechComplexity: 0,
      },
      food: { flags: flags() },
      visual: {
        getCurrent: () => ({
          type: 'Item',
          category: 'Food',
          subcat: 'Base',
          number: 1,
          display: 'Ground',
          stage: 'North',
          frame: 0,
        }),
      },
    }
    const component = owners[parent].critter ?? owners[parent].container
    component.inventory.push({ id: spec.id, slot: index })
    component.inventoryIndex++
    manager.entities.set(entity.id, entity)
    items.set(spec.id, entity)
    ;(map.getTile(...location).Food ||= {})[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    proofs.set(entity, {
      base: entity.base,
      item: entity.item,
      food: entity.food,
      itemFlags: entity.item.flags,
      flags: JSON.stringify([...entity.item.flags]),
      foodFlags: entity.food.flags,
      visual: entity.visual,
      baseKeys: JSON.stringify(Object.keys(entity.base).sort()),
      itemKeys: JSON.stringify(Object.keys(entity.item).sort()),
      foodKeys: JSON.stringify(Object.keys(entity.food).sort()),
      immutable: JSON.stringify([
        entity.id,
        entity.sourcePath,
        entity.base.type,
        entity.base.prototype,
        entity.base.nameIndex,
        entity.item.weight,
        entity.item.magicWeightAdj,
        entity.item.magicTechComplexity,
      ]),
    })
  }
  const ownership = new api.InventoryOwnership(map, actor)
  const review = (entity: any) => {
    const proof = proofs.get(entity)
    return (
      !!proof &&
      manager.entities.get(entity.id) === entity &&
      entity.base === proof.base &&
      entity.item === proof.item &&
      entity.food === proof.food &&
      entity.visual === proof.visual &&
      entity.item.flags === proof.itemFlags &&
      JSON.stringify([...entity.item.flags]) === proof.flags &&
      entity.food.flags === proof.foodFlags &&
      [...entity.food.flags].length === 0 &&
      JSON.stringify(Object.keys(entity.base).sort()) === proof.baseKeys &&
      JSON.stringify(Object.keys(entity.item).sort()) === proof.itemKeys &&
      JSON.stringify(Object.keys(entity.food).sort()) === proof.foodKeys &&
      JSON.stringify([...entity.base.flags].filter((flag: string) => flag !== 'Inventory' && flag !== 'Destroyed')) ===
        '["NoBlock"]' &&
      JSON.stringify([
        entity.id,
        entity.sourcePath,
        entity.base.type,
        entity.base.prototype,
        entity.base.nameIndex,
        entity.item.weight,
        entity.item.magicWeightAdj,
        entity.item.magicTechComplexity,
      ]) === proof.immutable
    )
  }
  ownership.bindNativeItemProfile(review)
  const events: any[] = [],
    emitted: unknown[] = [],
    definitions = new Map<string, any>()
  const maintenance = typeof options.maintenance === 'function' ? options.maintenance : undefined
  let lifecycle: any, engine: any
  const invocation: Invocation = { scriptId: 'owned:outer', triggererId: '0', playerId: '0' }
  lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: review,
    invokeHook(point: 2 | 28, id: string, triggerer: string, draft: Draft, outer: Invocation) {
      events.push({ point, id, triggerer, view: ownership.itemView(id, draft) })
      return options.hook
        ? options.hook(point, id, triggerer, draft, outer, { ownership, lifecycle, engine, items, events })
        : true
    },
    ...(options.maintenance === false
      ? {}
      : {
          stageNpcCheckWield(id: string, draft: Draft) {
            events.push({ maintenance: id })
            return maintenance?.(id, draft)
          },
        }),
  })
  engine = new api.ScriptEngine({
    resolver: { contentIdentity: 'authored-native-item-reset-v1', resolve: (id: string) => definitions.get(id) },
    host: {
      getObject(id: string, draft?: Draft) {
        const view = ownership.itemView(id, draft),
          entity = view?.entity ?? (id === '0' ? actor : owners[id])
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              location: view?.location ?? [entity.base.location.x, entity.base.location.y],
              mapId: view?.map.id ?? map.id,
            }
          : null
      },
      items: lifecycle,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: (draft: Draft) => ownership.finalizeDraft(draft),
      emitPresentation: (effect: unknown) => emitted.push(effect),
    },
  })
  const define = (id: string, handler: any) =>
    definitions.set(id, { id, name: id, realm: 'server', entryPoints: { 0: handler } })
  define('owned:outer', () => api.flow.runDefault())
  const prepare = (action: (draft: Draft) => void) => engine.prepareDraft(action)
  const target = (location: [number, number] = [6, 6]) => ({ mapId: map.id as string, location })
  return {
    map,
    actor,
    stock,
    npc,
    items,
    ownership,
    lifecycle,
    engine,
    events,
    emitted,
    invocation,
    prepare,
    target,
    define,
  }
}

test('forced NoDrop reset notifies before ground-visible Destroy2 and retains a vetoed real item', () => {
  let supplied: { mapId: string; location: [number, number] }
  const f = fixture(undefined, {
    hook(point, id, triggerer, draft, _outer, state) {
      const view = state.ownership.itemView(id, draft)
      assert.equal(view.parent, point === 28 ? 'stock' : null)
      assert.equal(view.invLocation, -1)
      assert.equal(view.destroyed, false)
      assert.equal(view.projectedInventory, point === 28)
      if (point === 28) {
        assert.equal(triggerer, 'stock')
        assert.deepEqual(view.location, [70, 70])
        supplied.location[0] = 100
        supplied.mapId = 'changed-by-hook'
      } else {
        assert.equal(triggerer, id)
        assert.deepEqual(view.location, [6, 6])
      }
      return false
    },
  })
  supplied = f.target()
  const item = f.items.get('herb'),
    tx = f.prepare(draft => f.lifecycle.resetDropDestroy('herb', 'stock', supplied, draft, f.invocation))
  assert.equal(item.item.parent, 'stock')
  tx.commit()
  assert.deepEqual(
    f.events.map(row => row.point),
    [28, 2],
  )
  assert.deepEqual(f.stock.container.inventory, [])
  assert.equal(item.item.parent, null)
  assert.equal(item.item.invLocation, -1)
  assert.equal(item.ground, true)
  assert.equal(item.base.flags.has('Inventory'), false)
  assert.equal(item.base.flags.has('Destroyed'), false)
  assert.equal(item.item.flags.has('NoDrop'), true)
  assert.deepEqual(item.base.offset, { x: 0, y: 0 })
  assert.deepEqual([item.base.location.x, item.base.location.y], [6, 6])
  assert.ok(f.map.getTile(6, 6).Food[item.id] === item, 'drop tile retains the exact item')
  assert.ok(f.map.entityManager.entities.get(item.id) === item, 'Manager retains the exact item')
})

test('native veto survivors overlap the solid holder and survive saved, fresh and rewind validation', () => {
  const specs: ItemSpec[] = [{ id: 'first' }, { id: 'second' }],
    options: Options = { hook: point => point !== 2 }
  const f = fixture(specs, options),
    live = f.ownership.checkpointStates()
  f.prepare(draft => {
    for (const { id } of specs) f.lifecycle.resetDropDestroy(id, 'stock', f.target(), draft, f.invocation)
  }).commit()
  const saved = f.ownership.checkpointStates()
  assert.equal(Object.keys(f.map.getTile(6, 6).Food).length, 2)
  for (const { id } of specs) {
    const view = f.ownership.itemView(id)
    assert.equal(view.parent, null)
    assert.equal(view.invLocation, -1)
    assert.deepEqual(view.location, [6, 6])
    assert.equal(view.destroyed, false)
  }
  const fresh = fixture(specs, options)
  fresh.ownership.validateCheckpoint(saved).apply()
  assert.deepEqual(fresh.ownership.checkpointStates(), saved)
  const rewind = f.ownership.validateCheckpoint(live)
  rewind.apply()
  assert.deepEqual(f.ownership.checkpointStates(), live)
  rewind.rollback()
  assert.deepEqual(f.ownership.checkpointStates(), saved)
})

test('ordinary native destruction compacts an NPC list without requiring Gold recipient enrollment', () => {
  const specs: ItemSpec[] = [
    { id: 'first', owner: 'npc' },
    { id: 'second', owner: 'npc' },
  ]
  const f = fixture(specs),
    before = f.ownership.checkpointStates()
  f.prepare(draft => f.lifecycle.destroy('first', draft, f.invocation)).commit()
  assert.deepEqual(f.npc.critter.inventory, [{ id: 'second', slot: 0 }])
  assert.equal(f.npc.critter.inventoryIndex, 1)
  assert.equal(f.items.get('second').item.invLocation, 4)
  assert.deepEqual(
    f.events.map(row => (row.maintenance ? 'CheckWield' : row.point)),
    [2, 'CheckWield', 28],
  )
  assert.deepEqual(f.ownership.checkpointStates().destroyed, [{ id: 'first', location: [8, 8] }])
  const saved = f.ownership.checkpointStates(),
    fresh = fixture(specs)
  fresh.ownership.validateCheckpoint(saved).apply()
  assert.deepEqual(fresh.ownership.checkpointStates(), saved)
  f.ownership.validateCheckpoint(before).apply()
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(f.npc.critter.inventory, [
    { id: 'first', slot: 0 },
    { id: 'second', slot: 1 },
  ])
})

test('forced removal captures PC triggerer alias and NPC CheckWield precedes notification', () => {
  const pc = fixture([{ id: 'herb', owner: 'pc-source' }])
  pc.prepare(draft => {
    const token = pc.lifecycle.forceRemove('herb', '0', draft, pc.invocation)
    assert.equal(token.itemId, 'herb')
    assert.equal(token.holderId, '0')
    assert.ok(token.holder === pc.actor, 'removal captures the exact PC')
    pc.ownership.finishDrop('herb', token, pc.target([5, 5]), draft)
  }).commit()
  assert.deepEqual(
    pc.events.map(row => [row.point, row.triggerer]),
    [[28, '0']],
  )
  const npc = fixture([{ id: 'herb', owner: 'npc' }])
  npc
    .prepare(draft => npc.lifecycle.resetDropDestroy('herb', 'npc', npc.target([8, 8]), draft, npc.invocation))
    .commit()
  assert.deepEqual(
    npc.events.map(row => (row.maintenance ? ['CheckWield', row.maintenance] : [row.point, row.triggerer])),
    [
      ['CheckWield', 'npc'],
      [28, 'npc'],
      [2, 'herb'],
    ],
  )
  assert.equal(npc.ownership.isDestroyed('herb'), true)
})

test('Remove28 can destroy its still-parented item; the outer drop preserves the nested captured-holder pose', () => {
  const f = fixture(undefined, {
    hook(point, id, _triggerer, draft, outer, state) {
      if (point === 28) state.lifecycle.destroy(id, draft, outer)
      return true
    },
  })
  f.prepare(draft => f.lifecycle.resetDropDestroy('herb', 'stock', f.target(), draft, f.invocation)).commit()
  assert.deepEqual(
    f.events.map(row => row.point),
    [28, 2],
  )
  const view = f.ownership.itemView('herb')
  assert.equal(view.destroyed, true)
  assert.deepEqual(view.location, [6, 6])
  assert.equal(view.parent, null)
  assert.equal(f.items.get('herb').ground, false)
  assert.deepEqual(f.stock.container.inventory, [])
})

test('ordinary Destroy2 resolves the candidate parent after a hook forced and dropped the item', () => {
  const f = fixture(undefined, {
    hook(point, id, _triggerer, draft, outer, state) {
      if (point === 2) {
        const token = state.lifecycle.forceRemove(id, 'stock', draft, outer)
        state.ownership.finishDrop(id, token, { mapId: 'authored-native-items', location: [90, 90] }, draft)
      }
      return true
    },
  })
  f.prepare(draft => f.lifecycle.destroy('herb', draft, f.invocation)).commit()
  assert.deepEqual(
    f.events.map(row => row.point),
    [2, 28],
  )
  assert.equal(f.ownership.isDestroyed('herb'), true)
  assert.deepEqual(f.ownership.itemView('herb').location, [90, 90])
})

test('caught removal-hook faults poison the draft and publish no script or ownership effects', async () => {
  for (const mode of ['late-fault', 'async-hook', 'async-maintenance'] as const) {
    const f = fixture([{ id: 'herb', owner: 'npc' }], {
      maintenance: mode === 'async-maintenance' ? () => Promise.reject(Error('async maintenance')) : undefined,
      hook(point, _id, _triggerer, draft) {
        if (point !== 28) return true
        if (mode === 'async-hook') return Promise.reject(Error('async hook'))
        draft.invoke({ scriptId: 'owned:effect', playerId: '0' })
        throw Error('late removal fault')
      },
    })
    f.define('owned:effect', (ctx: any) => {
      ctx.shared.variable(7).value = 9
      ctx.ui.message('must stay private')
      return api.flow.runDefault()
    })
    const before = f.ownership.checkpointStates(),
      saved = f.engine.snapshot(),
      entries = f.npc.critter.inventory
    assert.throws(
      () =>
        f.prepare(draft => {
          try {
            f.lifecycle.resetDropDestroy('herb', 'npc', f.target([8, 8]), draft, f.invocation)
          } catch {}
        }),
      mode === 'late-fault' ? /late removal fault/ : /synchronously/,
    )
    await Promise.resolve()
    assert.deepEqual(f.ownership.checkpointStates(), before)
    assert.deepEqual(f.engine.snapshot(), saved)
    assert.ok(f.npc.critter.inventory === entries, 'rejected maintenance preserves the inventory reference')
    assert.deepEqual(f.emitted, [])
  }
})

test('late participant failure restores exact source and destination references after a vetoed reset', () => {
  const f = fixture(undefined, { hook: point => point !== 2 }),
    item = f.items.get('herb'),
    before = f.ownership.checkpointStates(),
    saved = f.engine.snapshot(),
    entries = f.stock.container.inventory,
    flags = item.base.flags,
    location = item.base.location,
    offset = item.base.offset,
    sourceTile = f.map.getTile(70, 70),
    sourceBucket = sourceTile.Food,
    targetTile = f.map.getTile(6, 6),
    targetBucket = targetTile.Food,
    sourceSector = f.map.getSectorFromLocation(location),
    sourceRegistry = sourceSector.entities,
    targetSector = f.map.getSectorFromLocation(new api.Location(6, 6)),
    targetRegistry = targetSector.entities,
    revision = f.ownership.lifecycleRevision
  const tx = f.prepare(draft => {
    f.lifecycle.resetDropDestroy('herb', 'stock', f.target(), draft, f.invocation)
    draft.enlist({
      apply() {
        throw Error('last participant failed')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /last participant failed/)
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.ok(f.stock.container.inventory === entries, 'rollback restores the exact inventory')
  assert.ok(item.base.flags === flags, 'rollback restores the exact flags')
  assert.ok(item.base.location === location, 'rollback restores the exact location')
  assert.ok(item.base.offset === offset, 'rollback restores the exact offset')
  assert.ok(sourceTile.Food === sourceBucket, 'rollback restores the source bucket')
  assert.ok(targetTile.Food === targetBucket, 'rollback restores the target bucket')
  assert.ok(sourceSector.entities === sourceRegistry, 'rollback restores the source sector')
  assert.ok(targetSector.entities === targetRegistry, 'rollback restores the target sector')
  assert.equal(f.ownership.lifecycleRevision, revision)
  assert.deepEqual(f.emitted, [])
})

test('direct native removal-to-insertion preserves held pose and survives fresh restore and rewind', () => {
  const specs: ItemSpec[] = [{ id: 'first' }, { id: 'second' }],
    f = fixture(specs),
    before = f.ownership.checkpointStates()
  f.prepare(draft => {
    const token = f.lifecycle.forceRemove('first', 'stock', draft, f.invocation)
    f.ownership.stageItemInsertion('first', '0', 8, draft, token)
    const view = f.ownership.itemView('first', draft)
    assert.equal(view.parent, 'pc-source')
    assert.equal(view.invLocation, 8)
    assert.deepEqual(view.location, [70, 70])
  }).commit()
  const item = f.items.get('first'),
    saved = f.ownership.checkpointStates()
  assert.equal(item.item.parent, 'pc-source')
  assert.equal(item.item.invLocation, 8)
  assert.equal(item.ground, false)
  assert.deepEqual([item.base.location.x, item.base.location.y], [70, 70])
  assert.deepEqual(item.base.offset, { x: 7, y: -4 })
  assert.deepEqual(f.stock.container.inventory, [{ id: 'second', slot: 0 }])
  assert.equal(f.items.get('second').item.invLocation, 4)
  assert.deepEqual(f.actor.critter.inventory, [{ id: 'first', slot: 0 }])
  const fresh = fixture(specs)
  fresh.ownership.validateCheckpoint(saved).apply()
  assert.deepEqual(fresh.ownership.checkpointStates(), saved)
  const rewind = f.ownership.validateCheckpoint(before)
  rewind.apply()
  assert.deepEqual(f.ownership.checkpointStates(), before)
  rewind.rollback()
  assert.deepEqual(f.ownership.checkpointStates(), saved)
})

test('native insertion rejects forged, reused, foreign and missing removal continuations atomically', () => {
  for (const mode of ['forged', 'reused', 'foreign', 'missing'] as const) {
    const f = fixture(),
      before = f.ownership.checkpointStates(),
      source = f.stock.container.inventory
    assert.throws(
      () =>
        f.prepare(draft => {
          const token = f.lifecycle.forceRemove('herb', 'stock', draft, f.invocation)
          if (mode === 'foreign') {
            const other = fixture()
            other.prepare(otherDraft => other.ownership.stageItemInsertion('herb', '0', 8, otherDraft, token))
          } else if (mode === 'missing') f.ownership.stageItemInsertion('herb', '0', 8, draft)
          else if (mode === 'forged') f.ownership.stageItemInsertion('herb', '0', 8, draft, { ...token })
          else {
            f.ownership.stageItemInsertion('herb', '0', 8, draft, token)
            f.ownership.stageItemInsertion('herb', 'stock', 9, draft, token)
          }
        }),
      /continuation changed|detached reviewed item/,
    )
    assert.deepEqual(f.ownership.checkpointStates(), before)
    assert.ok(f.stock.container.inventory === source, 'invalid continuation preserves the original list reference')
  }
})

test('source owner projection follows committed participants and rejects equal-content raw array swaps', () => {
  const f = fixture(),
    before = f.ownership.nativeOwnerSourceProjection(f.stock)
  assert.deepEqual(before, { inventory: [{ id: 'herb', slot: 0 }], inventoryIndex: 1 })
  assert.equal(Object.isFrozen(before.inventory[0]), true)
  f.prepare(draft => {
    const token = f.lifecycle.forceRemove('herb', 'stock', draft, f.invocation)
    f.ownership.stageItemInsertion('herb', '0', 8, draft, token)
  }).commit()
  assert.deepEqual(f.ownership.nativeOwnerSourceProjection(f.stock), { inventory: [], inventoryIndex: 0 })
  assert.deepEqual(before, { inventory: [{ id: 'herb', slot: 0 }], inventoryIndex: 1 })
  const original = f.stock.container.inventory
  f.stock.container.inventory = [...original]
  assert.throws(() => f.ownership.nativeOwnerSourceProjection(f.stock), /owner inventory projection changed/)
  f.stock.container.inventory = original
  assert.deepEqual(f.ownership.nativeOwnerSourceProjection(f.stock), { inventory: [], inventoryIndex: 0 })
})

test('direct insertion rolls back owner projections and pose after a late participant fault', () => {
  const f = fixture(),
    before = f.ownership.checkpointStates(),
    projection = f.ownership.nativeOwnerSourceProjection(f.stock)
  const source = f.stock.container.inventory,
    destination = f.actor.critter.inventory,
    item = f.items.get('herb'),
    offsets = item.base.offset
  const tx = f.prepare(draft => {
    const token = f.lifecycle.forceRemove('herb', 'stock', draft, f.invocation)
    f.ownership.stageItemInsertion('herb', '0', 8, draft, token)
    draft.enlist({
      apply() {
        throw Error('late insertion participant')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late insertion participant/)
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.ok(
    f.ownership.nativeOwnerSourceProjection(f.stock) === projection,
    'rollback restores exact source projection',
  )
  assert.ok(
    f.stock.container.inventory === source && f.actor.critter.inventory === destination,
    'rollback restores both list references',
  )
  assert.ok(item.base.offset === offsets, 'rollback restores exact native offsets')
})
