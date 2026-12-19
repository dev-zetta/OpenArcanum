// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native items. No retail stock or decay admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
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
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {isAuthorityNativeItemBatchRefusal} from './server/authority/AuthorityWholeItemTransfer';
    export {default as AuthorityNamedItemTransfers} from './server/authority/AuthorityNamedItemTransfers';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {flow} from './shared/scripting/ScriptApi'; export {default as Flags} from './shared/Flags';
    export {default as Location} from './shared/Location';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-native-transfer.ts',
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

interface Spec {
  id: string
  owner?: string | null
  flags?: string[]
  inventoryLocation?: number
  reviewed?: boolean
  type?: string
  nameId?: number | null
  logicalSlot?: number
}
interface State {
  ownership: any
  lifecycle: any
  transfer: any
  engine: any
  items: Map<string, any>
  events: any[]
}
interface Options {
  hook?(
    point: 2 | 4 | 21 | 28 | 32,
    id: string,
    triggerer: string,
    extra: string | null,
    draft: Draft,
    invocation: Invocation,
    state: State,
  ): unknown
  maintenance?(id: string, draft: Draft, state: State): unknown
  insertion?(host: any, draft: Draft, state: State): any
  npcInsertion?(id: string, recipient: string, draft: Draft, state: State): unknown
  npcInsertionBoundary?(
    phase: 'before' | 'after',
    id: string,
    recipient: string,
    location: number,
    draft: Draft,
    state: State,
  ): unknown
  npcInsertionCompletion?(id: string, recipient: string, location: number, draft: Draft, state: State): unknown
  cancel?(id: string, draft: Draft, state: State): unknown
  schedule?(id: string, delayMs: number, draft: Draft, state: State): unknown
  finalizeKeyInsertion?(id: string, recipient: string, draft: Draft, invocation: Invocation, state: State): unknown
}

function fixture(specs: Spec[] = [{ id: 'herb' }], options: Options = {}) {
  const flags = (names: string[] = []) => {
    const value = new api.Flags()
    value.add(names)
    return value
  }
  const manager = { entities: new Map<string, any>() },
    tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  const map: any = {
    id: 'owned-native-transfer',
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
      base: {
        type,
        prototype: 1,
        nameIndex: 0,
        location: new api.Location(location),
        offset: { x: 0, y: 0 },
        flags: flags(),
      },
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
    npc = owner('npc', 'Npc', [8, 8]),
    otherNpc = owner('other-npc', 'Npc', [9, 9])
  const owners: Record<string, any> = { 'pc-source': actor, stock, npc, 'other-npc': otherNpc },
    items = new Map<string, any>(),
    proofs = new Map<any, any>()
  for (const [index, spec] of specs.entries()) {
    const parent = spec.owner === undefined ? 'stock' : spec.owner,
      location: [number, number] = [70 + index, 70],
      type = spec.type ?? 'Food'
    const entity: any = {
      id: `ecs:${spec.id}`,
      sourcePath: spec.id,
      map,
      base: {
        type,
        prototype: 100001 + index,
        nameIndex: spec.nameId === undefined ? 3608 + index : spec.nameId,
        location: new api.Location(location),
        offset: { x: 7, y: -4 },
        flags: flags(parent === null ? ['NoBlock'] : ['Inventory', 'NoBlock']),
      },
      item: {
        parent,
        invLocation: spec.inventoryLocation ?? (parent === null ? 0 : index + 3),
        flags: flags(spec.flags),
        weight: 1,
        magicWeightAdj: 0,
        magicTechComplexity: 0,
      },
      [type.toLowerCase()]:
        type === 'Gold'
          ? { quantity: 1, flags: flags() }
          : type === 'Key'
            ? { keyId: 700001, flags: flags() }
            : { flags: flags() },
      visual: {
        getCurrent: () => ({
          type: 'Item',
          category: type,
          subcat: 'Base',
          number: 1,
          display: 'Ground',
          stage: 'North',
          frame: 0,
        }),
      },
    }
    if (parent !== null) {
      const component = owners[parent].critter ?? owners[parent].container
      component.inventory.push({ id: spec.id, slot: spec.logicalSlot ?? component.inventory.length })
      component.inventoryIndex++
    }
    manager.entities.set(entity.id, entity)
    items.set(spec.id, entity)
    // Reviewed initial ground Food is captured by bindNativeItemProfile,
    // including its real tile/sector baseline. Other detached pending births
    // are placed by their authoritative ownership participant below.
    if (parent !== null || type === 'Food') {
      ;(map.getTile(...location)[type] ||= {})[entity.id] = entity
      map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    }
    if (spec.reviewed !== false)
      proofs.set(entity, {
        base: entity.base,
        item: entity.item,
        specific: entity[type.toLowerCase()],
        itemFlags: entity.item.flags,
        flags: JSON.stringify([...entity.item.flags]),
        visual: entity.visual,
        baseKeys: JSON.stringify(Object.keys(entity.base).sort()),
        itemKeys: JSON.stringify(Object.keys(entity.item).sort()),
        immutable: JSON.stringify([
          entity.id,
          entity.sourcePath,
          entity.base.type,
          entity.base.prototype,
          entity.base.nameIndex,
          entity.item.weight,
          entity.item.magicWeightAdj,
          entity.item.magicTechComplexity,
          entity.key?.keyId,
        ]),
      })
  }
  const ownership = new api.InventoryOwnership(map, actor),
    events: any[] = [],
    emitted: unknown[] = [],
    definitions = new Map<string, any>()
  const review = (entity: any) => {
    const proof = proofs.get(entity)
    return (
      !!proof &&
      manager.entities.get(entity.id) === entity &&
      entity.base === proof.base &&
      entity.item === proof.item &&
      entity[entity.base.type.toLowerCase()] === proof.specific &&
      entity.visual === proof.visual &&
      entity.item.flags === proof.itemFlags &&
      JSON.stringify([...entity.item.flags]) === proof.flags &&
      JSON.stringify(Object.keys(entity.base).sort()) === proof.baseKeys &&
      JSON.stringify(Object.keys(entity.item).sort()) === proof.itemKeys &&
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
        entity.key?.keyId,
      ]) === proof.immutable
    )
  }
  ownership.bindNativeItemProfile(review)
  const transactions = new api.AuthorityItemTransactions(ownership, manager)
  const invocation: Invocation = { scriptId: 'owned:outer', triggererId: '0', playerId: '0' }
  let lifecycle: any, transfer: any, engine: any
  const state = (): State => ({ ownership, lifecycle, transfer, engine, items, events })
  const hook = (
    point: 2 | 4 | 21 | 28 | 32,
    id: string,
    triggerer: string,
    extra: string | null,
    draft: Draft,
    outer: Invocation,
  ) => {
    events.push({ point, id, triggerer, extra, parent: ownership.itemView(extra ?? id, draft)?.parent ?? null })
    return options.hook ? options.hook(point, id, triggerer, extra, draft, outer, state()) : true
  }
  const maintenance = (id: string, draft: Draft) => {
    events.push({ maintenance: id })
    return options.maintenance?.(id, draft, state())
  }
  lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: review,
    invokeHook: (point: 2 | 28, id: string, triggerer: string, draft: Draft, outer: Invocation) =>
      hook(point, id, triggerer, null, draft, outer),
    stageNpcCheckWield: maintenance,
  })
  const transferOptions = {
    ownership,
    lifecycle,
    insertionHost(id: string, recipient: string, draft: Draft) {
      events.push({ grid: recipient })
      const ownerId = recipient === '0' ? 'pc-source' : recipient,
        ownerEntity = owners[ownerId]
      const host = {
        itemId: id,
        itemType: items.get(id).base.type,
        holderType: ownerEntity.base.type,
        keyRingPresent: () => false,
        readCurrentWeight: () => ownership.ownedEntries(ownerId, draft).length,
        readIncomingWeight: () => 1,
        readCarryCapacity: () => 100,
        readMagicTechComplexity: () => 0,
        readBackgroundId: () => 0,
        findMatchingStack: () => {
          throw Error('ordinary item must not request stack merging')
        },
        readEntries: () =>
          ownership.ownedEntries(ownerId, draft).map((entry: any) => ({
            id: entry.id,
            inventoryLocation: ownership.itemView(entry.id, draft).invLocation,
            footprint: () => ({ columns: 1, rows: 1 }),
          })),
        readIncomingFootprint: () => ({ columns: 1, rows: 1 }),
      }
      return options.insertion?.(host, draft, state()) ?? host
    },
    ...(options.npcInsertion
      ? {
          checkNpcInsertion(id: string, recipient: string, draft: Draft) {
            events.push({ npcGrid: recipient })
            return options.npcInsertion!(id, recipient, draft, state())
          },
        }
      : {}),
    ...(options.npcInsertionBoundary
      ? {
          reviewNpcInsertion(phase: 'before' | 'after', id: string, recipient: string, location: number, draft: Draft) {
            events.push({ npcBoundary: phase })
            return options.npcInsertionBoundary!(phase, id, recipient, location, draft, state())
          },
        }
      : {}),
    ...(options.npcInsertionCompletion
      ? {
          completeNpcInsertion(id: string, recipient: string, location: number, draft: Draft) {
            events.push({ npcCompletion: recipient })
            return options.npcInsertionCompletion!(id, recipient, location, draft, state())
          },
        }
      : {}),
    invokeHook: hook,
    stageNpcCheckWield: maintenance,
    cancelDecay(id: string, draft: Draft) {
      events.push({ cancel: id, parent: ownership.itemView(id, draft)?.parent })
      return options.cancel?.(id, draft, state())
    },
    scheduleDecay(id: string, delayMs: number, draft: Draft) {
      events.push({ schedule: id, delayMs, parent: ownership.itemView(id, draft)?.parent })
      return options.schedule?.(id, delayMs, draft, state())
    },
    ...(options.finalizeKeyInsertion
      ? {
          finalizeKeyInsertion(id: string, recipient: string, draft: Draft, outer: Invocation) {
            events.push({ finalizeKey: id, recipient, parent: ownership.itemView(id, draft)?.parent })
            return options.finalizeKeyInsertion!(id, recipient, draft, outer, state())
          },
        }
      : {}),
  }
  transfer = new api.AuthorityWholeItemTransfer(transferOptions)
  const named = new api.AuthorityNamedItemTransfers(ownership, transfer, transactions)
  engine = new api.ScriptEngine({
    resolver: { contentIdentity: 'owned-native-item-transfer-v1', resolve: (id: string) => definitions.get(id) },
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
      itemTransfers: named,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: (draft: Draft) => {
        transactions.finalizeDraft(draft)
        ownership.prepareNativeItemDraft(draft, manager.entities)
        ownership.finalizeDraft(draft)
      },
      emitPresentation: (effect: unknown) => emitted.push(effect),
    },
  })
  const define = (id: string, handler: any) =>
    definitions.set(id, { id, name: id, realm: 'server', entryPoints: { 0: handler } })
  define('owned:outer', () => api.flow.runDefault())
  define('owned:effect', (ctx: any) => {
    ctx.shared.variable(7).value = 9
    ctx.ui.message('owned effect')
    return api.flow.runDefault()
  })
  const prepare = (action: (draft: Draft) => void) => engine.prepareDraft(action)
  // Families not captured as fixed initial Food use real private births.
  const ground = specs.filter(
    spec => spec.owner === null && spec.reviewed !== false && spec.type !== 'Gold' && !ownership.items.has(spec.id),
  )
  if (ground.length)
    prepare(draft => {
      for (const spec of ground) ownership.stageItemBirth(ownership.nativeItemRecord(items.get(spec.id)), draft)
    }).commit()
  const run = (recipient = '0', id = 'herb') => {
    let result: any
    const transaction = prepare(draft => {
      result = transfer.transfer(id, recipient, draft, invocation)
    })
    return { result, transaction }
  }
  return {
    map,
    actor,
    stock,
    npc,
    otherNpc,
    items,
    ownership,
    lifecycle,
    transfer,
    transferOptions,
    transactions,
    named,
    engine,
    events,
    emitted,
    invocation,
    prepare,
    run,
    define,
  }
}

function order(events: any[]): unknown[] {
  return events.map(
    row =>
      row.point ??
      (row.grid
        ? 'grid'
        : row.maintenance
          ? `CheckWield:${row.maintenance}`
          : row.finalizeKey
            ? 'finalize-key'
            : row.cancel
              ? 'cancel'
              : 'schedule'),
  )
}

test('owned native Take All selects every real Container item in wire order through the native transfer hooks', () => {
  const f = fixture([
    { id: 'third', type: 'Written', logicalSlot: 2 },
    { id: 'first', type: 'Generic', logicalSlot: 0 },
    { id: 'second', logicalSlot: 1 },
  ])
  let selected: readonly string[] = []
  const tx = f.prepare(draft => {
    selected = f.transfer.takeAll('stock', draft, f.invocation)
  })
  assert.deepEqual(selected, ['first', 'second', 'third'])
  assert.equal(Object.isFrozen(selected), true)
  assert.equal(f.ownership.itemView('first').parent, 'stock', 'preparation leaves committed ownership untouched')
  assert.deepEqual(
    f.events.filter(row => row.point === 32).map(row => row.extra),
    selected,
  )
  assert.deepEqual(
    f.events.filter(row => row.point === 28).map(row => row.id),
    selected,
  )
  assert.deepEqual(
    f.events.filter(row => row.point === 21).map(row => row.id),
    selected,
  )
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.deepEqual(f.ownership.ownedEntries('stock'), [])
  assert.deepEqual(
    f.ownership.ownedEntries('0').map((row: any) => row.id),
    selected,
  )
  for (const id of selected) assert.equal(f.ownership.itemView(id).parent, 'pc-source')
})

test('a late Take All veto rolls back preceding transfers and shared script effects, even when caught inside its draft', () => {
  for (const caught of [false, true]) {
    const f = fixture([{ id: 'first' }, { id: 'second' }], {
        hook(point, id, _triggerer, extra, draft) {
          if (point === 32 && extra === 'second') {
            draft.invoke({ scriptId: 'owned:effect', triggererId: '0' })
            return false
          }
          return true
        },
      }),
      before = f.ownership.checkpointStates(),
      scripts = f.engine.snapshot()
    let refusal: unknown
    assert.throws(
      () =>
        f.prepare(draft => {
          if (caught) {
            try {
              f.transfer.takeAll('stock', draft, f.invocation)
            } catch {
              /* The real guard must poison finalization. */
            }
          } else f.transfer.takeAll('stock', draft, f.invocation)
        }),
      (error: unknown) => {
        refusal = error
        return error instanceof Error && /prevented Take All|fault|poison/i.test(error.message)
      },
    )
    assert.equal(
      api.isAuthorityNativeItemBatchRefusal(refusal),
      true,
      'the actual defining refusal survives ScriptEngine diagnostic wrapping',
    )
    assert.deepEqual(f.ownership.checkpointStates(), before)
    assert.deepEqual(f.engine.snapshot(), scripts)
    assert.deepEqual(f.emitted, [])
    assert.equal(f.events.filter(row => row.point === 21).length, 1, 'first insertion really ran before the later veto')
  }
})

test('native batch refusals cannot be forged with error codes or getter causes', () => {
  let reads = 0
  assert.equal(api.isAuthorityNativeItemBatchRefusal({ code: 'TRANSFER_REJECTED' }), false)
  assert.equal(
    api.isAuthorityNativeItemBatchRefusal({
      get cause() {
        reads++
        throw Error('unreached cause getter')
      },
    }),
    false,
  )
  assert.equal(
    api.isAuthorityNativeItemBatchRefusal(
      new Proxy(
        {},
        {
          get() {
            reads++
            throw Error('unreached cause proxy')
          },
        },
      ),
    ),
    false,
  )
  assert.equal(reads, 0)
})

test('Take All preflights all source families before hooks, and a native NoDrop or grid rejection rolls back the batch', () => {
  for (const type of ['Gold', 'Key']) {
    const f = fixture([{ id: 'first' }, { id: 'unsupported', type }]),
      before = f.ownership.checkpointStates()
    assert.throws(
      () => f.prepare(draft => f.transfer.takeAll('stock', draft, f.invocation)),
      /ordinary|source|Take All/,
    )
    assert.deepEqual(f.events, [])
    assert.deepEqual(f.ownership.checkpointStates(), before)
  }
  for (const kind of ['NoDrop', 'grid']) {
    const f = fixture([{ id: 'first' }, { id: 'second', flags: kind === 'NoDrop' ? ['NoDrop'] : [] }], {
        insertion(host) {
          return kind === 'grid' && host.itemId === 'second' ? { ...host, readCarryCapacity: () => 0 } : host
        },
      }),
      before = f.ownership.checkpointStates()
    assert.throws(() => f.prepare(draft => f.transfer.takeAll('stock', draft, f.invocation)), /Take All was refused/)
    assert.deepEqual(f.ownership.checkpointStates(), before)
  }
})

test('an earlier insertion hook cannot substitute a later Take All member or commit its nested move', () => {
  const f = fixture([{ id: 'first' }, { id: 'second' }], {
      hook(point, id, _triggerer, _extra, draft, invocation, state) {
        if (point === 21 && id === 'first')
          assert.equal(state.transfer.transfer('second', '0', draft, invocation).ok, true)
        return true
      },
    }),
    before = f.ownership.checkpointStates(),
    scripts = f.engine.snapshot()
  assert.throws(
    () => f.prepare(draft => f.transfer.takeAll('stock', draft, f.invocation)),
    /changed during a transfer hook/,
  )
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
})

test('a late world apply fault undoes the whole native batch and permits the same exact retry', () => {
  const f = fixture([{ id: 'first' }, { id: 'second' }]),
    before = f.ownership.checkpointStates()
  const tx = f.prepare(draft => {
    f.transfer.takeAll('stock', draft, f.invocation)
    draft.enlist({
      apply() {
        throw Error('owned late native batch fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late native batch fault/)
  tx.rollback()
  assert.deepEqual(f.ownership.checkpointStates(), before)
  const retry = f.prepare(draft => {
    f.transfer.takeAll('stock', draft, f.invocation)
  })
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(
    f.ownership.ownedEntries('0').map((row: any) => row.id),
    ['first', 'second'],
  )
})

test('direct native pile insertion consumes forced removal without ordinary permissions or a second notification', () => {
  const f = fixture([{ id: 'herb', owner: 'pc-source', flags: ['NoDrop'] }], {
      hook(point) {
        assert.notEqual(point, 32)
        assert.notEqual(point, 4)
        return point !== 21
      },
    }),
    item = f.items.get('herb'),
    transaction = f.prepare(draft => {
      const token = f.lifecycle.forceRemove('herb', '0', draft, f.invocation)
      f.transfer.insertNative('herb', 'stock', 41, draft, f.invocation, token)
      assert.equal(f.ownership.itemView('herb', draft).parent, 'stock')
    })
  assert.deepEqual(order(f.events), [28, 21])
  transaction.commit()
  assert.equal(f.ownership.itemView('herb').parent, 'stock')
  assert.equal(item.item.invLocation, 41)
  assert.deepEqual(
    [item.base.location.x, item.base.location.y, item.base.offset.x, item.base.offset.y],
    [70, 70, 7, -4],
  )
  assert.equal(f.actor.critter.inventory.length, 0)
  assert.deepEqual(
    f.stock.container.inventory.map((row: any) => row.id),
    ['herb'],
  )
})

test('a fault in direct insertion rolls back its removal, insertion and nested script effects together', () => {
  const f = fixture([{ id: 'herb', owner: 'pc-source' }], {
      hook(point, _id, _triggerer, _extra, draft) {
        if (point === 21) {
          draft.invoke({ scriptId: 'owned:effect', triggererId: '0' })
          throw Error('owned direct insertion fault')
        }
        return true
      },
    }),
    before = f.ownership.checkpointStates(),
    scripts = f.engine.snapshot()
  assert.throws(
    () =>
      f.prepare(draft => {
        const token = f.lifecycle.forceRemove('herb', '0', draft, f.invocation)
        f.transfer.insertNative('herb', 'stock', 0, draft, f.invocation, token)
      }),
    /owned direct insertion fault/,
  )
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(f.emitted, [])
})

test('Remove28 sees the old effective parent and Inventory after owner-list removal, before insertion', () => {
  const seen: unknown[] = [],
    f = fixture(undefined, {
      hook(point, id, _triggerer, _extra, draft, _invocation, state) {
        if (point === 28 || point === 21) {
          const view = state.ownership.itemView(id, draft)
          seen.push([
            point,
            view.parent,
            view.projectedInventory,
            view.invLocation,
            state.ownership.ownedEntries('stock', draft).map((entry: any) => entry.id),
            state.ownership.ownedEntries('0', draft).map((entry: any) => entry.id),
          ])
        }
        return true
      },
    }),
    { transaction } = f.run()
  assert.deepEqual(seen, [
    [28, 'stock', true, -1, [], []],
    [21, 'pc-source', true, 0, [], ['herb']],
  ])
  transaction.commit()
  assert.equal(f.ownership.itemView('herb').parent, 'pc-source')
})

test('held destruction preserves the removal-hook parent and captured holder pose until drop', () => {
  const seen: unknown[] = [],
    f = fixture(undefined, {
      hook(point, id, _triggerer, _extra, draft, _invocation, state) {
        if (point === 2 || point === 28) {
          const view = state.ownership.itemView(id, draft)
          seen.push([
            point,
            view.parent,
            view.projectedInventory,
            view.invLocation,
            state.ownership.ownedEntries('stock', draft).map((entry: any) => entry.id),
          ])
        }
        return true
      },
    }),
    transaction = f.prepare(draft => f.lifecycle.destroy('herb', draft, f.invocation))
  assert.deepEqual(seen, [
    [2, 'stock', true, 3, ['herb']],
    [28, 'stock', true, -1, []],
  ])
  transaction.commit()
  const view = f.ownership.itemView('herb')
  assert.equal(view.parent, null)
  assert.equal(view.projectedInventory, false)
  assert.equal(view.destroyed, true)
  assert.deepEqual(view.location, [6, 6])
  assert.equal(f.stock.container.inventory.length, 0)
})

test('nested destruction from Remove28 skips a second missing-list removal notification and completes the outer reset', () => {
  const seen: unknown[] = [],
    f = fixture(undefined, {
      hook(point, id, _triggerer, _extra, draft, invocation, state) {
        const view = state.ownership.itemView(id, draft)
        seen.push([point, view?.parent, view?.projectedInventory])
        if (point === 28) state.lifecycle.destroy(id, draft, invocation)
        return true
      },
    }),
    transaction = f.prepare(draft =>
      f.lifecycle.resetDropDestroy('herb', 'stock', { mapId: f.map.id, location: [44, 45] }, draft, f.invocation),
    )
  assert.deepEqual(seen, [
    [28, 'stock', true],
    [2, 'stock', true],
  ])
  transaction.commit()
  // The nested Destroy captured the old holder's location before its remover
  // missed. The outer reset does not move the already-destroyed item again.
  assert.deepEqual(f.ownership.itemView('herb').location, [6, 6])
  assert.equal(f.ownership.itemView('herb').destroyed, true)
})

test('held source-backed transfer is one draft and preserves native location and offsets', () => {
  const f = fixture([{ id: 'herb' }, { id: 'retained' }]),
    item = f.items.get('herb'),
    before = f.ownership.checkpointStates(),
    { result, transaction } = f.run()
  assert.deepEqual(result, { ok: true, source: 'held', inventoryLocation: 0 })
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.equal(item.item.parent, 'stock')
  transaction.commit()
  assert.deepEqual(order(f.events), [32, 'grid', 28, 21, 'cancel', 'schedule'])
  assert.deepEqual(f.stock.container.inventory, [{ id: 'retained', slot: 0 }])
  assert.equal(f.stock.container.inventoryIndex, 1)
  assert.deepEqual(f.actor.critter.inventory, [{ id: 'herb', slot: 0 }])
  assert.equal(item.item.parent, 'pc-source')
  assert.equal(item.item.invLocation, 0)
  assert.deepEqual([item.base.location.x, item.base.location.y], [70, 70])
  assert.deepEqual(item.base.offset, { x: 7, y: -4 })
  assert.equal(item.base.flags.has('Inventory'), true)
  assert.equal(item.ground, false)
  assert.deepEqual(
    f.events.filter(row => row.point).map(row => [row.point, row.id, row.triggerer, row.extra]),
    [
      [32, '0', 'stock', 'herb'],
      [28, 'herb', 'stock', null],
      [21, 'herb', '0', null],
    ],
  )
  assert.deepEqual(f.events.at(-1), { schedule: 'herb', delayMs: 172800000, parent: 'pc-source' })
})

test('ground prototype grid zero and NoDrop permit Get4; NPC maintenance precedes Insert21 without held decay', () => {
  const f = fixture([{ id: 'herb', owner: null, flags: ['NoDrop'] }]),
    item = f.items.get('herb')
  assert.equal(item.item.invLocation, 0)
  assert.equal(item.ground, true)
  const { result, transaction } = f.run('npc')
  transaction.commit()
  assert.deepEqual(result, { ok: true, source: 'ground', inventoryLocation: 0 })
  assert.deepEqual(order(f.events), [4, 'grid', 'CheckWield:npc', 21, 'cancel'])
  assert.equal(item.item.parent, 'npc')
  assert.equal(item.item.flags.has('NoDrop'), true)
  assert.deepEqual([item.base.location.x, item.base.location.y], [70, 70])
  assert.deepEqual(item.base.offset, { x: 7, y: -4 })
  assert.equal(item.ground, false)
  assert.equal(item.base.flags.has('Inventory'), true)
  assert.ok(
    f.map.getTile(70, 70).Food?.[item.id] === item,
    'the retained spatial registry keeps the exact hidden inventory object',
  )
})

test('NPC removal and insertion maintain both live holders; notification false never vetoes', () => {
  const f = fixture([{ id: 'herb', owner: 'npc' }], { hook: point => point !== 28 && point !== 21 })
  const { result, transaction } = f.run('other-npc')
  transaction.commit()
  assert.equal(result.ok, true)
  assert.equal(f.items.get('herb').item.parent, 'other-npc')
  assert.deepEqual(order(f.events), [
    32,
    'grid',
    'CheckWield:npc',
    28,
    'CheckWield:other-npc',
    21,
    'cancel',
    'schedule',
  ])
})

// The independently authored Key source and optional finalizer below prove
// branch selection only. They do not admit retail Keys, Rings or Containers.
// Primary004669D9 tests the ORIGINAL recipient TYPE before00466A00; Insert21
// can reparent the retained item without changing that selected branch.
test('reviewed owned Key delivery to a Container skips the post-Insert21 finalizer', () => {
  const f = fixture([{ id: 'owned-key', type: 'Key', owner: 'npc' }], {
      hook: point => point !== 21,
      finalizeKeyInsertion() {
        throw Error('Container must not reach Key finalizer')
      },
    }),
    { result, transaction } = f.run('stock', 'owned-key')
  assert.equal(result.ok, true)
  assert.equal(f.ownership.itemView('owned-key').parent, 'npc')
  transaction.commit()
  assert.equal(f.ownership.itemView('owned-key').parent, 'stock')
  assert.equal(f.items.get('owned-key').key.keyId, 700001)
  assert.equal(f.events.filter(row => row.finalizeKey).length, 0)
  assert.equal(order(f.events).join(','), '32,grid,CheckWield:npc,28,21,cancel,schedule')
  assert.equal(f.stock.container.inventory[0].id, 'owned-key')
  assert.equal(f.npc.critter.inventory.length, 0)
})

test('reviewed owned Key delivery to PC and NPC calls the original recipient finalizer after Insert21', () => {
  for (const recipient of ['0', 'npc']) {
    const observed: { id: string; recipient: string; parent: string; script: string }[] = []
    const f = fixture([{ id: 'owned-key', type: 'Key' }], {
        finalizeKeyInsertion(id, originalRecipient, draft, invocation, state) {
          observed.push({
            id,
            recipient: originalRecipient,
            parent: state.ownership.itemView(id, draft).parent,
            script: invocation.scriptId,
          })
        },
      }),
      { result, transaction } = f.run(recipient, 'owned-key')
    assert.equal(result.ok, true)
    assert.equal(observed.length, 1)
    assert.equal(observed[0]!.id, 'owned-key')
    assert.equal(observed[0]!.recipient, recipient)
    assert.equal(observed[0]!.parent, recipient === '0' ? 'pc-source' : 'npc')
    assert.equal(observed[0]!.script, 'owned:outer')
    const sequence = order(f.events),
      insertIndex = sequence.indexOf(21),
      finalizeIndex = sequence.indexOf('finalize-key')
    assert.equal(finalizeIndex, insertIndex + 1)
    assert.equal(sequence[finalizeIndex + 1], 'cancel')
    transaction.commit()
    assert.equal(f.ownership.itemView('owned-key').parent, observed[0]!.parent)
  }
})

test('Insert21 nested Container-to-PC transfer does not add a finalizer for the original Container recipient', () => {
  const finalizers: { recipient: string; parent: string }[] = [],
    f = fixture([{ id: 'owned-key', type: 'Key', owner: 'npc' }], {
      hook(point, id, triggerer, _extra, draft, invocation, state) {
        if (point === 21 && triggerer === 'stock') {
          const result = state.transfer.transfer(id, '0', draft, invocation)
          assert.equal(result.ok, true, 'a real nested transfer moves the candidate into the PC inventory')
        }
        return true
      },
      finalizeKeyInsertion(id, recipient, draft, _invocation, state) {
        finalizers.push({ recipient, parent: state.ownership.itemView(id, draft).parent })
      },
    }),
    { result, transaction } = f.run('stock', 'owned-key')
  assert.equal(result.ok, true)
  assert.equal(finalizers.length, 1, 'only the nested PC transfer finalizes')
  assert.equal(finalizers[0]!.recipient, '0')
  assert.equal(finalizers[0]!.parent, 'pc-source')
  assert.equal(f.events.filter(row => row.point === 21).length, 2)
  transaction.commit()
  assert.equal(f.ownership.itemView('owned-key').parent, 'pc-source')
  assert.equal(f.stock.container.inventory.length, 0)
  assert.equal(f.actor.critter.inventory[0].id, 'owned-key')
})

test('Insert21 nested PC-to-Container transfer still finalizes the original PC after the candidate changes parent', () => {
  const finalizers: { recipient: string; parent: string }[] = [],
    f = fixture([{ id: 'owned-key', type: 'Key' }], {
      hook(point, id, triggerer, _extra, draft, invocation, state) {
        if (point === 21 && triggerer === '0') {
          const result = state.transfer.transfer(id, 'stock', draft, invocation)
          assert.equal(result.ok, true, 'a real nested transfer moves the candidate back into the Container')
        }
        return true
      },
      finalizeKeyInsertion(id, recipient, draft, _invocation, state) {
        finalizers.push({ recipient, parent: state.ownership.itemView(id, draft).parent })
      },
    }),
    { result, transaction } = f.run('0', 'owned-key')
  assert.equal(result.ok, true)
  assert.equal(finalizers.length, 1)
  assert.equal(finalizers[0]!.recipient, '0', 'the original PC argument survives the nested reparenting')
  assert.equal(finalizers[0]!.parent, 'stock')
  assert.equal(f.events.filter(row => row.point === 21).length, 2)
  transaction.commit()
  assert.equal(f.ownership.itemView('owned-key').parent, 'stock')
  assert.equal(f.actor.critter.inventory.length, 0)
  assert.equal(f.stock.container.inventory[0].id, 'owned-key')
})

test('owned Key source admission still requires an explicit finalizer capability even when the recipient is a Container', () => {
  const f = fixture([{ id: 'owned-key', type: 'Key', owner: 'npc' }])
  assert.throws(() => f.run('stock', 'owned-key'), /privately reviewed ordinary source/)
  assert.equal(f.events.length, 0)
  assert.equal(f.ownership.itemView('owned-key').parent, 'npc')
  assert.equal(f.npc.critter.inventory[0].id, 'owned-key')
  assert.equal(f.stock.container.inventory.length, 0)
})

test('held NoDrop rejects after Transfer32 and commits permitted prior script effects', () => {
  const f = fixture([{ id: 'herb', flags: ['NoDrop'] }], {
      hook(point, _id, _triggerer, _extra, draft) {
        if (point === 32) draft.invoke({ scriptId: 'owned:effect', playerId: '0' })
        return true
      },
    }),
    before = f.ownership.checkpointStates(),
    { result, transaction } = f.run()
  assert.deepEqual(result, { ok: false, reason: 'cannot-remove', code: 11 })
  transaction.commit()
  transaction.flushEffects()
  assert.deepEqual(order(f.events), [32])
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.equal(f.emitted.length, 1)
})

test('Transfer32 and Get4 vetoes preserve ownership without insertion or decay', () => {
  for (const owner of ['stock', null]) {
    const f = fixture([{ id: 'herb', owner }], { hook: point => point !== 4 && point !== 32 }),
      before = f.ownership.checkpointStates(),
      { result, transaction } = f.run()
    assert.deepEqual(result, { ok: false, reason: 'script-veto' })
    transaction.commit()
    assert.deepEqual(f.ownership.checkpointStates(), before)
    assert.deepEqual(order(f.events), [owner === null ? 4 : 32])
  }
})

test('reviewed weight, rectangle-space and Technophobia rejections leave the held item intact', () => {
  for (const code of [1, 2, 15]) {
    const f = fixture(undefined, {
        insertion(host) {
          if (code === 1) host.readCarryCapacity = () => 0
          if (code === 2) host.readIncomingFootprint = () => ({ columns: 11, rows: 1 })
          if (code === 15) {
            host.readMagicTechComplexity = () => -1
            host.readBackgroundId = () => 0x48
          }
          return host
        },
      }),
      before = f.ownership.checkpointStates(),
      { result, transaction } = f.run()
    assert.deepEqual(result, { ok: false, reason: 'cannot-insert', code })
    transaction.commit()
    assert.deepEqual(f.ownership.checkpointStates(), before)
    assert.deepEqual(order(f.events), [32, 'grid'])
  }
})

test('Transfer32 may complete a drop; outer held transfer reuses its new pose and still schedules held decay', () => {
  const f = fixture(undefined, {
      hook(point, _id, _triggerer, _extra, draft, invocation, state) {
        if (point === 32) {
          const token = state.lifecycle.forceRemove('herb', 'stock', draft, invocation)
          state.ownership.finishDrop('herb', token, { mapId: 'owned-native-transfer', location: [90, 91] }, draft)
        }
        return true
      },
    }),
    { result, transaction } = f.run()
  transaction.commit()
  assert.equal(result.source, 'held')
  assert.deepEqual(order(f.events), [32, 28, 'grid', 21, 'cancel', 'schedule'])
  const item = f.items.get('herb')
  assert.equal(item.item.parent, 'pc-source')
  assert.deepEqual([item.base.location.x, item.base.location.y], [90, 91])
  assert.deepEqual(item.base.offset, { x: 0, y: 0 })
})

test('held removal resolves the new live parent after Transfer32 instead of reusing its triggerer', () => {
  const f = fixture(undefined, {
      hook(point, _id, _triggerer, _extra, draft, invocation, state) {
        if (point === 32) {
          const token = state.lifecycle.forceRemove('herb', 'stock', draft, invocation)
          state.ownership.stageItemInsertion('herb', 'npc', 0, draft, token)
        }
        return true
      },
    }),
    { transaction } = f.run()
  transaction.commit()
  assert.deepEqual(
    f.events.filter(row => row.point === 28).map(row => row.triggerer),
    ['stock', 'npc'],
  )
  assert.deepEqual(order(f.events), [32, 28, 'grid', 'CheckWield:npc', 28, 21, 'cancel', 'schedule'])
  assert.equal(f.items.get('herb').item.parent, 'pc-source')
  assert.deepEqual(f.npc.critter.inventory, [])
  assert.deepEqual(f.items.get('herb').base.offset, { x: 7, y: -4 })
})

test('Insert21 changes are visible to required decay capabilities after insertion', () => {
  const seen: unknown[] = [],
    f = fixture(undefined, {
      hook(point, _id, _triggerer, _extra, draft, invocation, state) {
        if (point === 21) {
          const token = state.lifecycle.forceRemove('herb', '0', draft, invocation)
          state.ownership.finishDrop('herb', token, { mapId: 'owned-native-transfer', location: [92, 93] }, draft)
        }
        return true
      },
      cancel(id, draft, state) {
        const view = state.ownership.itemView(id, draft)
        seen.push(['cancel', view.parent, view.location])
      },
      schedule(id, delayMs, draft, state) {
        const view = state.ownership.itemView(id, draft)
        seen.push(['schedule', delayMs, view.parent, view.location])
      },
    }),
    { transaction } = f.run()
  transaction.commit()
  assert.deepEqual(seen, [
    ['cancel', null, [92, 93]],
    ['schedule', 172800000, null, [92, 93]],
  ])
  assert.equal(f.items.get('herb').ground, true)
  assert.equal(f.items.get('herb').item.parent, null)
})

test('Remove28 nested destruction faults ordinary insertion and rolls the entire draft back', () => {
  const f = fixture(undefined, {
      hook(point, id, _triggerer, _extra, draft, invocation, state) {
        if (point === 28) {
          draft.invoke({ scriptId: 'owned:effect', playerId: '0' })
          state.lifecycle.destroy(id, draft, invocation)
        }
        return true
      },
    }),
    before = f.ownership.checkpointStates(),
    saved = f.engine.snapshot()
  assert.throws(
    () =>
      f.prepare(draft => {
        try {
          f.transfer.transfer('herb', '0', draft, f.invocation)
        } catch {}
      }),
    /privately reviewed ordinary source/,
  )
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.deepEqual(f.emitted, [])
})

test('async hooks, maintenance and decay poison caught drafts and consume rejected promises', async () => {
  for (const mode of [
    'Transfer32',
    'Get4',
    'Insert21',
    'remove-maintenance',
    'insert-maintenance',
    'cancel',
    'schedule',
  ]) {
    const f = fixture(
        [{ id: 'herb', owner: mode === 'Get4' ? null : mode === 'remove-maintenance' ? 'npc' : 'stock' }],
        {
          hook(point, _id, _triggerer, _extra, draft) {
            if (point === ({ Transfer32: 32, Get4: 4, Insert21: 21 } as Record<string, number>)[mode]) {
              draft.invoke({ scriptId: 'owned:effect', playerId: '0' })
              return Promise.reject(Error(`owned async ${mode}`))
            }
            return true
          },
          maintenance() {
            if (mode.includes('maintenance')) return Promise.reject(Error(`owned async ${mode}`))
          },
          cancel() {
            if (mode === 'cancel') return Promise.reject(Error('owned async cancel'))
          },
          schedule() {
            if (mode === 'schedule') return Promise.reject(Error('owned async schedule'))
          },
        },
      ),
      before = f.ownership.checkpointStates(),
      saved = f.engine.snapshot()
    assert.throws(
      () =>
        f.prepare(draft => {
          try {
            f.transfer.transfer('herb', mode === 'insert-maintenance' ? 'npc' : '0', draft, f.invocation)
          } catch {}
        }),
      /synchronously/,
    )
    await Promise.resolve()
    assert.deepEqual(f.ownership.checkpointStates(), before)
    assert.deepEqual(f.engine.snapshot(), saved)
    assert.deepEqual(f.emitted, [])
  }
})

test('late commit failure rolls back exact inventory, pose, flags and script references', () => {
  const f = fixture([{ id: 'herb', owner: null }], {
      hook(point, _id, _triggerer, _extra, draft) {
        if (point === 21) draft.invoke({ scriptId: 'owned:effect', playerId: '0' })
        return true
      },
    }),
    item = f.items.get('herb'),
    before = f.ownership.checkpointStates(),
    saved = f.engine.snapshot(),
    entries = f.actor.critter.inventory,
    flags = item.base.flags,
    location = item.base.location,
    offset = item.base.offset,
    sourceTile = f.map.getTile(70, 70),
    sourceBucket = sourceTile.Food,
    sourceSector = f.map.getSectorFromLocation(location),
    sourceRegistry = sourceSector.entities
  const tx = f.prepare(draft => {
    f.transfer.transfer('herb', '0', draft, f.invocation)
    draft.enlist({
      apply() {
        throw Error('owned late participant')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late participant/)
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.deepEqual(f.emitted, [])
  assert.ok(f.actor.critter.inventory === entries, 'inventory reference restored')
  assert.ok(item.base.flags === flags, 'flags reference restored')
  assert.ok(item.base.location === location, 'location reference restored')
  assert.ok(item.base.offset === offset, 'offset reference restored')
  assert.ok(sourceTile.Food === sourceBucket, 'tile bucket reference restored')
  assert.ok(sourceSector.entities === sourceRegistry, 'sector registry restored')
})

test('successful ordinary transfer checkpoints restore fresh and rewind without changing source native pose', () => {
  const specs: Spec[] = [{ id: 'herb' }, { id: 'retained', owner: 'npc' }],
    f = fixture(specs),
    before = f.ownership.checkpointStates()
  f.run('npc').transaction.commit()
  const saved = f.ownership.checkpointStates(),
    fresh = fixture(specs)
  fresh.ownership.validateCheckpoint(saved).apply()
  assert.deepEqual(fresh.ownership.checkpointStates(), saved)
  const rewind = f.ownership.validateCheckpoint(before)
  rewind.apply()
  assert.deepEqual(f.ownership.checkpointStates(), before)
  rewind.rollback()
  assert.deepEqual(f.ownership.checkpointStates(), saved)
  assert.deepEqual(f.items.get('herb').base.offset, { x: 7, y: -4 })
})

test('unreviewed lookalikes and Gold cannot gain native transfer permission from public record flags', () => {
  for (const spec of [
    { id: 'herb', reviewed: false },
    { id: 'herb', type: 'Gold' },
  ]) {
    const f = fixture([spec])
    f.ownership.items.get('herb').nativeItem = true
    assert.throws(() => f.run(), /privately reviewed ordinary source/)
    assert.deepEqual(f.events, [])
  }
})

test('equipment is explicitly unsupported after Transfer32 and before insertion', () => {
  const f = fixture([{ id: 'herb', inventoryLocation: 1000 }]),
    before = f.ownership.checkpointStates()
  assert.throws(() => f.run(), /equipped removal requires/)
  assert.deepEqual(order(f.events), [32])
  assert.deepEqual(f.ownership.checkpointStates(), before)
})

test('forged insertion identities and asynchronous hosts fail inside the same fault guard', async () => {
  for (const mode of ['item', 'type', 'holder', 'async']) {
    const f = fixture(undefined, {
        insertion(host) {
          if (mode === 'item') host.itemId = 'not-the-herb'
          if (mode === 'type') host.itemType = 'Gold'
          if (mode === 'holder') host.holderType = 'Container'
          return mode === 'async' ? Promise.reject(Error('owned async source')) : host
        },
      }),
      before = f.ownership.checkpointStates()
    assert.throws(
      () =>
        f.prepare(draft => {
          try {
            f.transfer.transfer('herb', '0', draft, f.invocation)
          } catch {}
        }),
      /source identity changed|synchronously/,
    )
    await Promise.resolve()
    assert.deepEqual(f.ownership.checkpointStates(), before)
  }
})

test('adapter requires explicit decay, NPC maintenance and the same real ownership/lifecycle pair', () => {
  const f = fixture(),
    other = fixture()
  for (const key of ['cancelDecay', 'scheduleDecay', 'stageNpcCheckWield']) {
    assert.throws(
      () => new api.AuthorityWholeItemTransfer({ ...f.transferOptions, [key]: undefined }),
      /capabilities are required/,
    )
  }
  assert.throws(
    () => new api.AuthorityWholeItemTransfer({ ...f.transferOptions, lifecycle: other.lifecycle }),
    /capabilities are required/,
  )
})

/** Native62480 uses the cached count and logical list slots, not NAME sorting,
 * prototype IDs, or JavaScript array order. Native447220 opcode41 ignores an
 * ordinary transfer veto and continues the invoking script. */
function namedProgram(
  f: ReturnType<typeof fixture>,
  handler: (ctx: any) => void,
  from: string | null = 'stock',
  to: string | null = '0',
) {
  f.define('owned:named', (ctx: any) => {
    ctx.shared.variable(1).value = 10
    ctx.at(41)
    handler(ctx)
    ctx.shared.variable(1).value = 20
    return api.flow.runDefault()
  })
  return () => f.engine.prepare({ scriptId: 'owned:named', triggererId: from, attacheeId: to, playerId: '0' })
}
function namedState(f: ReturnType<typeof fixture>) {
  const scripts = f.engine.snapshot()
  assert.ok(
    f.items.size <= 8 && Object.keys(scripts.shared.variables).length <= 16 && f.emitted.length <= 8,
    'bounded scalar named-transfer fixture',
  )
  return {
    items: [...f.items].map(([id, entity]) => {
      const view = f.ownership.itemView(id)
      return {
        id,
        parent: view?.parent ?? null,
        grid: view?.invLocation ?? null,
        destroyed: view?.destroyed ?? false,
        location: view ? [...view.location] : null,
        flags: [...entity.base.flags] as string[],
      }
    }),
    owners: [f.actor, f.stock, f.npc, f.otherNpc].map(entity => ({
      id: entity.sourcePath,
      count: (entity.critter ?? entity.container).inventoryIndex,
      entries: f.ownership.ownedEntries(entity.sourcePath).map((row: any) => ({ id: row.id, slot: row.slot })),
    })),
    rng: scripts.rng,
    nextCall: scripts.nextCall,
    scheduled: scripts.scheduled.length,
    variables: { ...scripts.shared.variables },
    emitted: f.emitted.length,
  }
}

test('opcode41 selects the first logical NAME match even when its array position and prototype order differ', () => {
  const f = fixture([
    { id: 'array-first', nameId: 3608, logicalSlot: 1 },
    { id: 'logical-first', nameId: 3608, logicalSlot: 0 },
  ])
  assert.equal(f.stock.container.inventory[0].id, 'array-first')
  assert.equal(f.stock.container.inventory[0].slot, 1)
  const run = namedProgram(f, ctx => ctx.game.actions.transferItem(3608, ctx.triggerer, ctx.attachee)),
    tx = run()
  assert.equal(f.items.get('logical-first').item.parent, 'stock')
  tx.commit()
  tx.flushEffects()
  assert.equal(f.items.get('logical-first').item.parent, 'pc-source')
  assert.equal(f.items.get('array-first').item.parent, 'stock')
  assert.equal(f.actor.critter.inventory[0].id, 'logical-first')
  assert.equal(f.stock.container.inventory[0].id, 'array-first')
  assert.equal(f.engine.snapshot().shared.variables['owned:1'], 20)
  assert.equal(f.events.filter(row => row.point === 32).length, 1)
  assert.equal(f.events.find(row => row.point === 32).extra, 'logical-first')
})

test('named transfer SDK and opcode41 use the current common candidate after earlier transfers in the same script', () => {
  const f = fixture([
    { id: 'first', nameId: 3608 },
    { id: 'second', nameId: 3608 },
    { id: 'other', nameId: 9 },
  ])
  const run = namedProgram(f, ctx => {
      ctx.game.transferItemNamed(3608, ctx.triggerer, ctx.attachee)
      ctx.game.actions.transferItem(3608, ctx.triggerer, ctx.attachee)
      ctx.game.transferItemNamed(3608, ctx.triggerer, ctx.attachee) // now no match
    }),
    tx = run()
  assert.equal(f.actor.critter.inventory.length, 0)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.actor.critter.inventory.length, 2)
  assert.equal(f.actor.critter.inventory[0].id, 'first')
  assert.equal(f.actor.critter.inventory[1].id, 'second')
  assert.equal(f.stock.container.inventory.length, 1)
  assert.equal(f.stock.container.inventory[0].id, 'other')
  assert.equal(f.stock.container.inventory[0].slot, 0)
  assert.equal(f.events.filter(row => row.point === 32).length, 2)
  assert.equal(f.engine.snapshot().shared.variables['owned:1'], 20)
})

test('opcode41 ordinary Transfer32, NoDrop and capacity vetoes retain prior hooks and continue without trying a duplicate match', () => {
  for (const veto of ['Transfer32', 'NoDrop', 'capacity']) {
    const f = fixture(
        [
          { id: 'first', nameId: 3608, flags: veto === 'NoDrop' ? ['NoDrop'] : [] },
          { id: 'second', nameId: 3608 },
        ],
        {
          hook(point, _id, _triggerer, _extra, draft) {
            if (point === 32) {
              draft.invoke({ scriptId: 'owned:effect', playerId: '0' })
              return veto !== 'Transfer32'
            }
            return true
          },
          insertion(host) {
            if (veto === 'capacity') host.readCarryCapacity = () => 0
            return host
          },
        },
      ),
      beforeParents = [...f.items.values()].map(entity => entity.item.parent)
    const tx = namedProgram(f, ctx => ctx.game.actions.transferItem(3608, ctx.triggerer, ctx.attachee))()
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(
      [...f.items.values()].map(entity => entity.item.parent),
      beforeParents,
    )
    assert.equal(f.engine.snapshot().shared.variables['owned:1'], 20)
    assert.equal(f.engine.snapshot().shared.variables['owned:7'], 9)
    assert.equal(f.emitted.length, 1)
    assert.equal(f.events.filter(row => row.point === 32).length, 1)
    assert.equal(f.events.find(row => row.point === 32).extra, 'first')
    assert.equal(
      f.events.some(row => row.point === 21),
      false,
    )
    assert.equal(
      f.events.some(row => row.grid),
      veto === 'capacity',
    )
  }
})

test('named lookup no-match, null FROM, noninventory FROM and no-match null TO are genuine continuing no-ops', () => {
  for (const [from, to, name] of [
    ['stock', '0', -2147483648],
    [null, '0', 3608],
    ['herb', '0', 3608],
    ['stock', null, 99],
  ] as const) {
    const f = fixture(),
      before = namedState(f),
      tx = namedProgram(f, ctx => ctx.game.actions.transferItem(name, ctx.triggerer, ctx.attachee), from, to)()
    tx.commit()
    tx.flushEffects()
    assert.equal(f.items.get('herb').item.parent, 'stock')
    assert.equal(f.actor.critter.inventory.length, 0)
    assert.equal(f.events.length, 0)
    assert.equal(f.engine.snapshot().shared.variables['owned:1'], 20)
    assert.deepEqual(namedState(f).items, before.items)
    assert.deepEqual(namedState(f).owners, before.owners)
  }
  const f = fixture(),
    before = namedState(f),
    tx = f.prepare(draft => f.named.transferNamed(3608, null, null, draft, f.invocation))
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(namedState(f), before)
})

test('matched null TO and unsupported first NAME match fault opcode41 without skipping to later supported goods', () => {
  for (const kind of ['null-to', 'Gold', 'unreviewed']) {
    const f = fixture([
      { id: 'first', nameId: 3608, ...(kind === 'Gold' ? { type: 'Gold' } : {}), reviewed: kind !== 'unreviewed' },
      { id: 'second', nameId: 3608 },
    ])
    const before = namedState(f),
      run = namedProgram(
        f,
        ctx => ctx.game.actions.transferItem(3608, ctx.triggerer, ctx.attachee),
        'stock',
        kind === 'null-to' ? null : '0',
      )
    assert.throws(run, (error: any) => {
      // A real authority host throws an Error with an admission code. The
      // engine wraps non-ScriptError host faults as SCRIPT_FAILED while keeping
      // the invoking retail row/operation/opcode, rather than exposing a second
      // error-code convention through this script boundary.
      assert.equal(error.code, 'SCRIPT_FAILED')
      assert.equal(error.source?.scriptId, 'owned:named')
      assert.equal(error.source?.line, 41)
      assert.equal(error.source?.operation, 'transferItem')
      assert.equal(error.source?.opcode, 41)
      assert.match(
        error.message,
        kind === 'null-to' ? /matched item with null TO/ : /privately reviewed ordinary source: first/,
      )
      return true
    })
    assert.deepEqual(namedState(f), before)
    assert.equal(f.events.length, 0)
  }
})

test('native cached count bounds the reached dense prefix and an unreached malformed NAME does not affect a first-match veto', () => {
  const f = fixture(
    [
      { id: 'first', nameId: 3608, logicalSlot: 0 },
      { id: 'tail', nameId: null, logicalSlot: 2 },
    ],
    { hook: point => point !== 32 },
  )
  assert.equal(f.stock.container.inventoryIndex, 2)
  assert.equal(f.stock.container.inventory[1].slot, 2)
  const tx = namedProgram(f, ctx => ctx.game.actions.transferItem(3608, ctx.triggerer, ctx.attachee))()
  tx.commit()
  tx.flushEffects()
  assert.equal(f.engine.snapshot().shared.variables['owned:1'], 20)
  assert.equal(f.items.get('first').item.parent, 'stock')
  assert.equal(f.events.filter(row => row.point === 32).length, 1)
  const before = namedState(f),
    run = namedProgram(f, ctx => ctx.game.actions.transferItem(999, ctx.triggerer, ctx.attachee))
  assert.throws(run, /native inventory prefix is not dense at slot 1/)
  assert.deepEqual(namedState(f), before)
  const empty = fixture([]),
    emptyTx = namedProgram(empty, ctx => ctx.game.transferItemNamed(3608, ctx.triggerer, ctx.attachee))()
  emptyTx.commit()
  emptyTx.flushEffects()
  assert.equal(empty.stock.container.inventoryIndex, 0)
  assert.equal(empty.events.length, 0)
})

test('late selected owner NAME/prototype and item NAME changes reject the aggregated read proof before any named transfer commits', () => {
  for (const mutation of ['owner-name', 'owner-prototype', 'item-name']) {
    const f = fixture(),
      before = namedState(f),
      run = namedProgram(f, ctx => {
        ctx.game.actions.transferItem(3608, ctx.triggerer, ctx.attachee)
        ctx.game.random(1, 100)
        ctx.ui.message('not yet published')
      }),
      tx = run()
    const target =
        mutation === 'item-name' ? f.items.get('herb').base : mutation === 'owner-name' ? f.stock.base : f.stock,
      key = mutation === 'owner-prototype' ? 'prototype' : 'nameIndex',
      original = Object.getOwnPropertyDescriptor(target, key)
    Object.defineProperty(target, key, {
      value: mutation === 'owner-prototype' ? {} : 4000,
      writable: true,
      enumerable: true,
      configurable: true,
    })
    assert.throws(() => tx.commit(), /source TYPE\/NAME|changed|metadata/)
    if (original) Object.defineProperty(target, key, original)
    else Reflect.deleteProperty(target, key)
    assert.deepEqual(namedState(f), before)
    assert.equal(f.ownership.itemView('herb').entity === f.items.get('herb'), true)
  }
})

test('repeated named lookups share one source-read contributor and expire with their real draft', () => {
  const f = fixture([{ id: 'first' }, { id: 'second' }])
  let retained: Draft | undefined
  const tx = f.prepare(draft => {
    retained = draft
    for (let index = 0; index < 25; index++) f.named.transferNamed(-1, 'stock', '0', draft, f.invocation)
    const read = Reflect.get(f.named, 'reads').get(draft),
      common = Reflect.get(f.transactions, 'candidates').get(draft)
    assert.equal(read.checks.size, 3, 'one owner and the two reached native source allocations')
    assert.equal(common.contributors.length, 1, 'all lookups use one common coordinator source-read partition')
  })
  assert.throws(
    () => f.named.transferNamed(-1, 'stock', '0', retained!, f.invocation),
    (error: any) => error.code === 'EXPIRED_DRAFT',
  )
  tx.commit()
  tx.flushEffects()
  assert.equal(f.events.length, 0)
  const next = f.prepare(draft => f.named.transferNamed(-1, 'stock', '0', draft, f.invocation))
  next.commit()
  next.flushEffects()
  assert.equal(f.stock.container.inventory.length, 2)
  assert.equal(f.actor.critter.inventory.length, 0)
})

test('named transfer late default failure rolls back the one coordinator, source native pose and script effects', () => {
  const f = fixture(),
    before = namedState(f),
    entries = f.stock.container.inventory
  f.define('owned:named-late', (ctx: any) => {
    ctx.game.transferItemNamed(3608, ctx.triggerer, ctx.attachee)
    ctx.game.random(1, 100)
    ctx.shared.variable(7).value = 44
    ctx.ui.message('must stay private')
  })
  const tx = f.prepare(draft => {
    draft.invoke({ scriptId: 'owned:named-late', triggererId: 'stock', attacheeId: '0', playerId: '0' })
    draft.enlist({
      apply() {
        throw Error('owned late named default')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late named default/)
  assert.deepEqual(namedState(f), before)
  assert.equal(f.stock.container.inventory === entries, true, 'exact native holder list restored')
  assert.equal(f.ownership.itemView('herb').entity === f.items.get('herb'), true, 'retained source allocation restored')
})

test('named transfer rejects foreign ownership/transfer/coordinator capability combinations', () => {
  const f = fixture(),
    other = fixture()
  assert.throws(
    () => new api.AuthorityNamedItemTransfers(f.ownership, other.transfer, f.transactions),
    /one reviewed ownership/,
  )
  assert.throws(
    () => new api.AuthorityNamedItemTransfers(f.ownership, f.transfer, other.transactions),
    /one reviewed ownership/,
  )
})

test('shared native NAME lookup is read-only, supports the PC alias and sees prior candidate moves', () => {
  const f = fixture([
      { id: 'first', nameId: 3608 },
      { id: 'second', nameId: 3608 },
    ]),
    before = namedState(f)
  const tx = f.prepare(draft => {
    assert.equal(f.named.findNamed(3608, 'stock', draft), 'first')
    assert.equal(f.named.findNamed(3608, '0', draft), null)
    assert.equal(f.named.findNamed(3608, 'first', draft), null)
    assert.equal(f.events.length, 0, 'conditions must not run item hooks')
    f.transfer.transfer('first', '0', draft, f.invocation)
    assert.equal(f.named.findNamed(3608, 'stock', draft), 'second')
    assert.equal(f.named.findNamed(3608, '0', draft), 'first')
    assert.equal(f.named.findNamed(3608, 'pc-source', draft), 'first')
  })
  assert.deepEqual(namedState(f), before)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.items.get('first').item.parent, 'pc-source')
  assert.equal(f.items.get('second').item.parent, 'stock')
})

test('read-only native NAME lookup still pins a no-match prefix until the shared commit', () => {
  const f = fixture(),
    before = namedState(f),
    item = f.items.get('herb')
  const tx = f.prepare(draft => {
    assert.equal(f.named.findNamed(999, 'stock', draft), null)
  })
  const name = item.base.nameIndex
  item.base.nameIndex = 999
  assert.throws(() => tx.commit(), /TYPE\/NAME|changed|metadata/)
  item.base.nameIndex = name
  assert.deepEqual(namedState(f), before)
  assert.equal(f.events.length, 0)
})

test('optional NPC metadata checker runs after Get4 before the sole pickup insertion CheckWield and Insert21', () => {
  const f = fixture([{ id: 'herb', owner: null }], {
      npcInsertion(id, recipient, draft, state) {
        assert.equal(id, 'herb')
        assert.equal(recipient, 'npc')
        assert.equal(state.events[0].point, 4)
        assert.equal(state.ownership.itemView(id, draft).parent, null)
        return { code: 0, inventoryLocation: 17 }
      },
      insertion() {
        throw Error('selected NPC checker must not use old grid host')
      },
    }),
    { result, transaction } = f.run('npc')
  assert.deepEqual(result, { ok: true, source: 'ground', inventoryLocation: 17 })
  assert.deepEqual(
    f.events.map(
      row => row.point ?? (row.npcGrid ? 'npc-grid' : row.maintenance ? 'CheckWield' : row.cancel ? 'cancel' : 'other'),
    ),
    [4, 'npc-grid', 'CheckWield', 21, 'cancel'],
  )
  assert.equal(f.ownership.itemView('herb').parent, null)
  transaction.commit()
  assert.equal(f.ownership.itemView('herb').parent, 'npc')
  assert.equal(f.items.get('herb').item.invLocation, 17)
})
test('optional NPC rejection retains permitted Get4 effects without falling back or inserting', () => {
  const f = fixture([{ id: 'herb', owner: null }], {
      npcInsertion() {
        return { code: 1 }
      },
      insertion() {
        throw Error('NPC rejection cannot fall back')
      },
    }),
    before = f.ownership.checkpointStates(),
    { result, transaction } = f.run('npc')
  assert.deepEqual(result, { ok: false, reason: 'cannot-insert', code: 1 })
  transaction.commit()
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(
    f.events.map(row => row.point ?? (row.npcGrid ? 'npc-grid' : 'unexpected')),
    [4, 'npc-grid'],
  )
})
test('NPC checker faults poison caught drafts and exact malformed async getter Proxy results refuse without dispatch', async () => {
  let getterCalls = 0
  const proxy = new Proxy(
      { code: 0, inventoryLocation: 0 },
      {
        get() {
          getterCalls++
          throw Error('Proxy must not run')
        },
      },
    ),
    accessor = Object.defineProperty({}, 'code', {
      get() {
        getterCalls++
        return 0
      },
    }),
    thenable = Object.defineProperty({ code: 0, inventoryLocation: 0 }, 'then', {
      get() {
        getterCalls++
        return () => {}
      },
    })
  for (const value of [
    null,
    undefined,
    Promise.resolve({ code: 0, inventoryLocation: 0 }),
    Promise.reject(Error('owned rejected NPC checker result')),
    proxy,
    accessor,
    thenable,
    { code: 0, inventoryLocation: -1 },
    { code: 0, inventoryLocation: 120 },
    { code: 0, inventoryLocation: 0.5 },
    { code: 1, inventoryLocation: 0 },
    { code: 3 },
    { code: 0, inventoryLocation: 0, extra: true },
  ]) {
    const f = fixture([{ id: 'herb', owner: null }], {
        npcInsertion() {
          return value
        },
        insertion() {
          throw Error('failure cannot fall back')
        },
      }),
      before = f.ownership.checkpointStates()
    assert.throws(
      () =>
        f.prepare(draft => {
          try {
            f.transfer.transfer('herb', 'npc', draft, f.invocation)
          } catch {}
        }),
      /NPC insertion checker|faulted|poison|failed/i,
    )
    assert.deepEqual(f.ownership.checkpointStates(), before)
    assert.equal(
      f.events.some(row => row.point === 21 || row.maintenance || row.grid),
      false,
    )
  }
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(getterCalls, 0)
})
test('optional NPC checker does not replace existing PC and Container insertion hosts', () => {
  for (const recipient of ['0', 'stock']) {
    const f = fixture([{ id: 'herb', owner: null }], {
        npcInsertion() {
          throw Error('non-NPC must not select checker')
        },
      }),
      { result, transaction } = f.run(recipient)
    assert.equal(result.ok, true)
    assert.equal(
      f.events.some(row => row.grid),
      true,
    )
    assert.equal(
      f.events.some(row => row.npcGrid),
      false,
    )
    transaction.rollback()
  }
})

test('NPC native encumbrance boundaries surround the actual sole list link before CheckWield and Insert21', () => {
  const f = fixture([{ id: 'herb', owner: null }], {
      npcInsertion() {
        return { code: 0, inventoryLocation: 17 }
      },
      npcInsertionBoundary(phase, id, recipient, location, draft, state) {
        assert.deepEqual([id, recipient, location], ['herb', 'npc', 17])
        const view = state.ownership.itemView(id, draft),
          entries = state.ownership.inventoryOwnerView(recipient, draft).entries
        assert.equal(view.parent, 'npc', 'native pickup has already set parent before66640')
        assert.equal(
          entries.some((entry: any) => entry.id === id),
          phase === 'after',
          '45F790 precedes the sole list link;45F820 follows it',
        )
        if (phase === 'after') assert.equal(view.invLocation, 17)
      },
    }),
    { result, transaction } = f.run('npc')
  assert.equal(result.ok, true)
  assert.deepEqual(
    f.events.map(
      row =>
        row.point ??
        (row.npcGrid
          ? 'grid'
          : (row.npcBoundary ?? (row.maintenance ? 'CheckWield' : row.cancel ? 'cancel' : 'other'))),
    ),
    [4, 'grid', 'before', 'after', 'CheckWield', 21, 'cancel'],
  )
  transaction.commit()
  assert.equal(f.ownership.itemView('herb').parent, 'npc')
})
test('either native NPC encumbrance boundary fault including undefined poisons and undoes pickup before later hooks', () => {
  for (const phase of ['before', 'after'] as const) {
    const f = fixture([{ id: 'herb', owner: null }], {
        npcInsertion() {
          return { code: 0, inventoryLocation: 17 }
        },
        npcInsertionBoundary(at) {
          if (at === phase) throw undefined
        },
      }),
      before = f.ownership.checkpointStates()
    assert.throws(
      () =>
        f.prepare(draft => {
          try {
            f.transfer.transfer('herb', 'npc', draft, f.invocation)
          } catch {}
        }),
      /undefined|SCRIPT_FAILED|faulted|poison/i,
    )
    assert.deepEqual(f.ownership.checkpointStates(), before)
    assert.equal(
      f.events.some(row => row.maintenance || row.point === 21 || row.cancel),
      false,
    )
  }
})

test('optional native NPC completion sees the real inserted item after CheckWield and before Insert21', () => {
  const f = fixture([{ id: 'herb', owner: null }], {
      npcInsertion() {
        return { code: 0, inventoryLocation: 17 }
      },
      npcInsertionCompletion(id, recipient, location, draft, state) {
        assert.deepEqual([id, recipient, location], ['herb', 'npc', 17])
        const row = state.ownership.itemView(id, draft)
        assert.equal(row.parent, 'npc')
        assert.equal(row.projectedInventory, true)
        assert.equal(row.invLocation, 17)
        assert.equal(state.ownership.inventoryOwnerView(recipient, draft).entries.at(-1).id, id)
        assert.equal(
          state.events.some(row => row.maintenance === 'npc'),
          true,
        )
        assert.equal(
          state.events.some(row => row.point === 21),
          false,
        )
      },
    }),
    { result, transaction } = f.run('npc')
  assert.equal(result.ok, true)
  assert.deepEqual(
    f.events.map(
      row =>
        row.point ??
        (row.npcGrid
          ? 'grid'
          : row.maintenance
            ? 'CheckWield'
            : row.npcCompletion
              ? 'completion'
              : row.cancel
                ? 'cancel'
                : 'other'),
    ),
    [4, 'grid', 'CheckWield', 'completion', 21, 'cancel'],
  )
  transaction.commit()
  assert.equal(f.ownership.itemView('herb').parent, 'npc')
})

test('native NPC completion failure including undefined poisons the real draft before Insert21 and decay', () => {
  for (const failure of [undefined, new Error('owned NPC completion fault')]) {
    const f = fixture([{ id: 'herb', owner: null }], {
        npcInsertion() {
          return { code: 0, inventoryLocation: 17 }
        },
        npcInsertionCompletion() {
          throw failure
        },
      }),
      before = f.ownership.checkpointStates()
    assert.throws(
      () =>
        f.prepare(draft => {
          try {
            f.transfer.transfer('herb', 'npc', draft, f.invocation)
          } catch {}
        }),
      /undefined|completion fault|faulted|poison|SCRIPT_FAILED/i,
    )
    assert.deepEqual(f.ownership.checkpointStates(), before)
    assert.equal(
      f.events.some(row => row.maintenance),
      true,
    )
    assert.equal(
      f.events.some(row => row.npcCompletion),
      true,
    )
    assert.equal(
      f.events.some(row => row.point === 21 || row.cancel || row.schedule),
      false,
    )
  }
})

test('optional native NPC completion is absent from real PC and Container insertion routes', () => {
  for (const recipient of ['0', 'stock']) {
    let calls = 0
    const f = fixture([{ id: 'herb', owner: null }], {
        npcInsertionCompletion() {
          calls++
          throw Error('non-NPC cannot complete NPC insertion')
        },
      }),
      { result, transaction } = f.run(recipient)
    assert.equal(result.ok, true)
    assert.equal(calls, 0)
    transaction.rollback()
  }
})
