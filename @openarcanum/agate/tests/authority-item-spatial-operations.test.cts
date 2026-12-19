// SPDX-License-Identifier: GPL-3.0-or-later
// Owned item operation prefixes through real ownership/ScriptEngine orchestration.
// Copied fixture DTOs do not grant source or native allocation authority.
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
    export {default as AuthorityItemSpatialOperations,captureAuthorityItemSpatialState,copyAuthorityItemSpatialOperation} from './server/authority/AuthorityItemSpatialOperations';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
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
    _compile(source: string, filename: string): void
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
  offset?: [number, number] | null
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
        offset: spec.offset === null ? undefined : { x: spec.offset?.[0] ?? 7, y: spec.offset?.[1] ?? -4 },
        flags: flags(parent === null ? ['NoBlock'] : ['Inventory', 'NoBlock']),
      },
      item: {
        parent,
        groundTransferSupported: type === 'Generic',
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
    if (parent !== null) manager.entities.set(entity.id, entity)
    items.set(spec.id, entity)
    // Pending owned births enter the fixture Manager only after its initial
    // native profile binds; they are not malformed initial ground objects.
    // The actual birth participant installs tile/sector membership later.
    if (parent !== null) {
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
  // Initial parentless Food is deliberately outside the legacy Generic-only
  // constructor. Admit these exact owned source allocations through the real
  // private birth capability instead of widening that constructor's policy.
  const ground = specs.filter(spec => spec.owner === null && spec.reviewed !== false && spec.type !== 'Gold')
  let initialBirthPlan: any
  if (ground.length)
    prepare(draft => {
      for (const spec of ground) {
        const entity = items.get(spec.id)
        manager.entities.set(entity.id, entity)
        ownership.stageItemBirth(ownership.nativeItemRecord(entity), draft)
      }
      initialBirthPlan = ownership.itemSpatialPlan(draft)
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
    initialBirthPlan,
  }
}

function scalar(plan: any): unknown[] {
  return plan.operations.map((op: any) => [
    op.kind,
    op.from?.parent ?? null,
    op.to.parent,
    op.from?.location ?? null,
    op.to.location,
    op.from?.offset ?? null,
    op.to.offset,
    op.from === null ? null : !!(op.from.facts.baseFlags & 0x1000),
    !!(op.to.facts.baseFlags & 0x1000),
    !!(op.to.facts.baseFlags & 1),
  ])
}

test('held insertion captures source pose and flags without inventing pickup/drop', () => {
  const f = fixture()
  let draft!: Draft
  const tx = f.prepare(value => {
    draft = value
    f.transfer.transfer('herb', '0', value, f.invocation)
  })
  let revoked = false
  try {
    draft.objectIsOff('herb')
  } catch {
    revoked = true
  }
  assert.equal(revoked, true)
  const plan = f.ownership.itemSpatialPlan(draft)
  assert.deepEqual(scalar(plan), [
    ['held-insert', 'stock', 'pc-source', [70, 70], [70, 70], [7, -4], [7, -4], true, true, false],
  ])
  assert.equal(plan.unavailable.length, 0)
  assert.equal(Object.isFrozen(plan), true)
  assert.equal(Object.isFrozen(plan.operations), true)
  assert.equal(Object.isFrozen(plan.operations[0].from.facts.screenOffset), true)
  assert.equal(Object.isFrozen(f.items.get('herb')), false, 'only detached data wrappers are frozen')
  assert.equal(f.ownership.itemSpatialPlan(draft).nonce === plan.nonce, true)
  tx.commit()
  tx.rollback()
  assert.equal(f.items.get('herb').item.parent, 'stock')
})

test('ground pickup precedes Insert21 drop and retained prefix snapshots never change', () => {
  let prefix: any, draft!: Draft
  const f = fixture([{ id: 'herb', owner: null }], {
    hook(point, id, recipient, _extra, value, invocation, state) {
      if (point === 21) {
        prefix = state.ownership.itemSpatialPlan(value)
        const token = state.lifecycle.forceRemove(id, recipient, value, invocation)
        state.ownership.finishDrop(id, token, { mapId: state.items.get(id).map.id, location: [90, 91] }, value)
      }
      return true
    },
  })
  const tx = f.prepare(value => {
    draft = value
    f.transfer.transfer('herb', '0', value, f.invocation)
  })
  const plan = f.ownership.itemSpatialPlan(draft)
  assert.deepEqual(
    prefix.operations.map((op: any) => op.kind),
    ['pickup', 'held-insert'],
  )
  assert.deepEqual(
    plan.operations.map((op: any) => op.kind),
    ['pickup', 'held-insert', 'drop'],
  )
  assert.deepEqual(scalar(plan), [
    ['pickup', null, 'pc-source', [70, 70], [70, 70], [7, -4], [7, -4], false, true, false],
    ['held-insert', 'pc-source', 'pc-source', [70, 70], [70, 70], [7, -4], [7, -4], true, true, false],
    ['drop', 'pc-source', null, [70, 70], [90, 91], [7, -4], [0, 0], true, false, false],
  ])
  assert.equal(prefix.operations.length, 2)
  assert.equal(prefix.nonce === plan.nonce, true)
  tx.commit()
  assert.deepEqual(f.ownership.itemView('herb').location, [90, 91])
  tx.rollback()
  assert.deepEqual(f.ownership.itemView('herb').location, [70, 70])
})

test('held Destroy records drop before Destroyed and preserves Remove28 parent prefix', () => {
  const seen: unknown[] = []
  const f = fixture(undefined, {
    hook(point, id, _triggerer, _extra, draft, _invocation, state) {
      if (point === 28) {
        const view = state.ownership.itemView(id, draft)
        seen.push([view.parent, view.projectedInventory, state.ownership.ownedEntries('stock', draft).length])
      }
      return true
    },
  })
  let draft!: Draft
  const tx = f.prepare(value => {
    draft = value
    f.lifecycle.destroy('herb', value, f.invocation)
  })
  assert.deepEqual(seen, [['stock', true, 0]])
  assert.deepEqual(scalar(f.ownership.itemSpatialPlan(draft)), [
    ['drop', 'stock', null, [70, 70], [6, 6], [7, -4], [0, 0], true, false, false],
    ['destroy', null, null, [6, 6], [6, 6], [0, 0], [0, 0], false, false, true],
  ])
  tx.commit()
  assert.equal(f.map.entityManager.entities.get(f.items.get('herb').id) === f.items.get('herb'), true)
  assert.deepEqual(f.items.get('herb').base.offset, { x: 0, y: 0 })
  tx.rollback()
})

test('unheld native Destroy retains exact offsets through commit checkpoint and rewind', () => {
  const f = fixture([{ id: 'herb', owner: null }])
  let draft!: Draft
  const original = f.ownership.checkpointStates()
  const tx = f.prepare(value => {
    draft = value
    f.lifecycle.destroy('herb', value, f.invocation)
  })
  const plan = f.ownership.itemSpatialPlan(draft)
  assert.deepEqual(
    plan.operations.map((op: any) => op.kind),
    ['destroy'],
  )
  assert.deepEqual(plan.operations[0].to.offset, [7, -4])
  tx.commit()
  f.ownership.validateCurrent()
  assert.deepEqual(f.items.get('herb').base.offset, { x: 7, y: -4 })
  const checkpoint = f.ownership.checkpointStates()
  assert.deepEqual(checkpoint.items.find((row: any) => row.id === 'herb').nativePose.offset, [7, -4])
  const invalid = structuredClone(checkpoint)
  invalid.items.find((row: any) => row.id === 'herb').nativePose.offset[0] = 0x80000000
  assert.throws(() => f.ownership.validateCheckpoint(invalid), /Invalid saved native item pose/)
  const rewind = f.ownership.validateCheckpoint(original)
  rewind.apply()
  rewind.rollback()
  assert.equal(f.ownership.itemView('herb').destroyed, true)
  assert.deepEqual(f.items.get('herb').base.offset, { x: 7, y: -4 })
})

test('birth stage captures one exact admission row without claiming recursive copy order', () => {
  const f = fixture([{ id: 'herb', owner: null }]),
    plan = f.initialBirthPlan
  assert.equal(plan.operations.length, 1)
  assert.equal(plan.operations[0].kind, 'birth')
  assert.equal(plan.operations[0].from, null)
  assert.deepEqual(plan.operations[0].to.location, [70, 70])
  assert.deepEqual(plan.operations[0].to.offset, [7, -4])
  assert.equal(plan.operations[0].to.facts.currentArtId, null)
  assert.equal(plan.unavailable.length, 0)
})

test('copied full FLAGS use candidate Off and Wading without mutating source fields', () => {
  const f = fixture(),
    actor = f.items.get('herb'),
    before = [...actor.base.flags]
  actor.terrainWading = true
  const state = api.captureAuthorityItemSpatialState(actor, {
    map: f.map,
    location: [10, 11],
    offset: [3, -2],
    parent: null,
    inventory: false,
    destroyed: true,
    off: true,
  })
  assert.equal(state.facts.baseFlags, 0x20403)
  assert.equal(state.facts.currentArtId, null)
  assert.deepEqual([...actor.base.flags], before)
  const mutable = { ...state, location: [10, 11], offset: [3, -2], facts: { ...state.facts, screenOffset: [3, -2] } }
  const copied = api.copyAuthorityItemSpatialOperation({ kind: 'drop', actor, from: mutable, to: mutable })
  mutable.location[0] = 99
  mutable.offset[0] = 99
  mutable.facts.screenOffset[0] = 99
  assert.deepEqual(copied.to.location, [10, 11])
  assert.deepEqual(copied.from.offset, [3, -2])
  assert.throws(
    () => api.copyAuthorityItemSpatialOperation({ kind: 'birth', actor, from: state, to: state }),
    /operation shape/,
  )
  actor.visual.getCurrent = () => ({ rawId: 0 })
  assert.equal(
    api.captureAuthorityItemSpatialState(actor, {
      map: f.map,
      location: [10, 11],
      offset: [3, -2],
      parent: null,
      inventory: false,
      destroyed: false,
      off: false,
    }).facts.currentArtId,
    0,
  )
  assert.throws(
    () =>
      api.captureAuthorityItemSpatialState(actor, {
        map: f.map,
        location: [10, 11],
        offset: [undefined, 0],
        parent: null,
        inventory: false,
        destroyed: false,
        off: false,
      }),
    /signed32/,
  )
})

test('the explicit owned Generic lifecycle records exact drop and Destroy data without native lineage', () => {
  const f = fixture([{ id: 'herb', type: 'Generic', reviewed: false }]),
    item = f.items.get('herb'),
    sourceFlags = [...item.base.flags]
  assert.equal(f.ownership.isNativeItem('herb'), false, 'owned support does not mint the native item witness')
  let draft!: Draft
  const tx = f.prepare(value => {
    draft = value
    f.lifecycle.destroy('herb', value, f.invocation)
  })
  const plan = f.ownership.itemSpatialPlan(draft)
  assert.deepEqual(scalar(plan), [
    ['drop', 'stock', null, [70, 70], [6, 6], [7, -4], [0, 0], true, false, false],
    ['destroy', null, null, [6, 6], [6, 6], [0, 0], [0, 0], false, false, true],
  ])
  assert.equal(plan.unavailable.length, 0)
  assert.deepEqual(
    Object.keys(plan).sort(),
    ['nonce', 'operations', 'unavailable'],
    'the plan is data, not a lineage capability',
  )
  assert.equal(
    plan.operations.every((operation: any) => operation.actor === item && operation.to.facts.currentArtId === null),
    true,
  )
  tx.commit()
  assert.equal(f.ownership.itemView('herb').destroyed, true)
  assert.deepEqual(f.ownership.checkpointStates().items.find((row: any) => row.id === 'herb').nativePose, {
    mapId: f.map.id,
    location: [6, 6],
    offset: [0, 0],
  })
  tx.rollback()
  assert.deepEqual(
    [item.base.location.x, item.base.location.y, item.base.offset.x, item.base.offset.y],
    [70, 70, 7, -4],
  )
  assert.equal(item.item.parent, 'stock')
  assert.deepEqual([...item.base.flags], sourceFlags)
  assert.equal(f.ownership.isNativeItem('herb'), false)

  const unsupported = fixture([{ id: 'unknown-food', type: 'Food', reviewed: false }]),
    before = unsupported.ownership.checkpointStates()
  assert.throws(
    () => unsupported.prepare(value => unsupported.lifecycle.destroy('unknown-food', value, unsupported.invocation)),
    /no reviewed ordinary lifecycle/,
  )
  assert.deepEqual(
    unsupported.ownership.checkpointStates(),
    before,
    'an unreviewed non-Generic profile is rejected without changing ownership',
  )
})

test('native producer missing exact offset faults preparation before any world write', () => {
  const f = fixture([{ id: 'herb', offset: null }]),
    item = f.items.get('herb')
  assert.throws(() => f.run(), /spatial offset is unavailable/)
  assert.equal(item.item.parent, 'stock')
  assert.equal(f.stock.container.inventory.length, 1)
  assert.equal(f.actor.critter.inventory.length, 0)
  assert.equal(item.base.offset, undefined)
})
