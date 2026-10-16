// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native items. No retail stock or decay admission.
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
  const built = await build({ stdin: { contents: `export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {flow} from './shared/scripting/ScriptApi'; export {default as Flags} from './shared/Flags';
    export {default as Location} from './shared/Location';`, resolveDir: path.join(root, '@openarcanum/agate/src'),
    sourcefile: 'owned-authority-native-transfer.ts' }, bundle: true, platform: 'node', format: 'cjs', target: 'node24',
    write: false, external: ['electron', 'workerpool'], loader: { '.glsl': 'text' } })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename); api = compiled.exports
})

interface Spec { id: string; owner?: string | null; flags?: string[]; inventoryLocation?: number; reviewed?: boolean; type?: string }
interface State { ownership: any; lifecycle: any; transfer: any; engine: any; items: Map<string, any>; events: any[] }
interface Options {
  hook?(point: 2 | 4 | 21 | 28 | 32, id: string, triggerer: string, extra: string | null,
    draft: Draft, invocation: Invocation, state: State): unknown
  maintenance?(id: string, draft: Draft, state: State): unknown
  insertion?(host: any, draft: Draft, state: State): any
  cancel?(id: string, draft: Draft, state: State): unknown
  schedule?(id: string, delayMs: number, draft: Draft, state: State): unknown
}

function fixture(specs: Spec[] = [{ id: 'herb' }], options: Options = {}) {
  const flags = (names: string[] = []) => { const value = new api.Flags(); value.add(names); return value }
  const manager = { entities: new Map<string, any>() }, tiles = new Map<string, any>(), sectors = new Map<string, any>()
  const map: any = { id: 'owned-native-transfer', width: 4, height: 4, entityManager: manager,
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 256 || y >= 256) return undefined
      const key = `${x},${y}`; if (!tiles.has(key)) tiles.set(key, { type: 'floor' }); return tiles.get(key)
    }, getSectorFromLocation(point: { x: number; y: number }) {
      const key = `${Math.floor(point.x / 64)},${Math.floor(point.y / 64)}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() }); return sectors.get(key)
    } }
  const owner = (sourcePath: string, type: string, location: [number, number]) => {
    const entity: any = { id: type === 'Pc' ? '0' : `ecs:${sourcePath}`, sourcePath, map,
      base: { type, prototype: 1, location: new api.Location(location), offset: { x: 0, y: 0 }, flags: flags() },
      [type === 'Container' ? 'container' : 'critter']: { inventory: [], inventoryIndex: 0, inventorySource: 0 } }
    if (type === 'Npc') entity.npc = { flags: flags() }
    manager.entities.set(entity.id, entity); (map.getTile(...location)[type] ||= {})[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    return entity
  }
  const actor = owner('pc-source', 'Pc', [5, 5]), stock = owner('stock', 'Container', [6, 6]),
    npc = owner('npc', 'Npc', [8, 8]), otherNpc = owner('other-npc', 'Npc', [9, 9])
  const owners: Record<string, any> = { 'pc-source': actor, stock, npc, 'other-npc': otherNpc }, items = new Map<string, any>(), proofs = new Map<any, any>()
  for (const [index, spec] of specs.entries()) {
    const parent = spec.owner === undefined ? 'stock' : spec.owner, location: [number, number] = [70 + index, 70], type = spec.type ?? 'Food'
    const entity: any = { id: `ecs:${spec.id}`, sourcePath: spec.id, map,
      base: { type, prototype: 100001 + index, nameIndex: 3608 + index, location: new api.Location(location), offset: { x: 7, y: -4 }, flags: flags(parent === null ? ['NoBlock'] : ['Inventory', 'NoBlock']) },
      item: { parent, invLocation: spec.inventoryLocation ?? (parent === null ? 0 : index + 3), flags: flags(spec.flags), weight: 1, magicWeightAdj: 0, magicTechComplexity: 0 },
      [type.toLowerCase()]: type === 'Gold' ? { quantity: 1, flags: flags() } : { flags: flags() },
      visual: { getCurrent: () => ({ type: 'Item', category: type, subcat: 'Base', number: 1, display: 'Ground', stage: 'North', frame: 0 }) } }
    if (parent !== null) {
      const component = owners[parent].critter ?? owners[parent].container
      component.inventory.push({ id: spec.id, slot: component.inventory.length }); component.inventoryIndex++
    }
    manager.entities.set(entity.id, entity); items.set(spec.id, entity)
    // A pending native birth owns its exact Manager allocation but does not
    // occupy a tile/sector until the authoritative ownership participant
    // publishes it. Existing held fixture objects retain their source slots.
    if (parent !== null) {
      ;(map.getTile(...location)[type] ||= {})[entity.id] = entity
      map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    }
    if (spec.reviewed !== false) proofs.set(entity, { base: entity.base, item: entity.item, specific: entity[type.toLowerCase()], itemFlags: entity.item.flags,
      flags: JSON.stringify([...entity.item.flags]), visual: entity.visual,
      baseKeys: JSON.stringify(Object.keys(entity.base).sort()), itemKeys: JSON.stringify(Object.keys(entity.item).sort()),
      immutable: JSON.stringify([entity.id, entity.sourcePath, entity.base.type, entity.base.prototype, entity.base.nameIndex,
        entity.item.weight, entity.item.magicWeightAdj, entity.item.magicTechComplexity]) })
  }
  const ownership = new api.InventoryOwnership(map, actor), events: any[] = [], emitted: unknown[] = [], definitions = new Map<string, any>()
  const review = (entity: any) => {
    const proof = proofs.get(entity)
    return !!proof && manager.entities.get(entity.id) === entity && entity.base === proof.base && entity.item === proof.item &&
      entity[entity.base.type.toLowerCase()] === proof.specific && entity.visual === proof.visual && entity.item.flags === proof.itemFlags &&
      JSON.stringify([...entity.item.flags]) === proof.flags &&
      JSON.stringify(Object.keys(entity.base).sort()) === proof.baseKeys && JSON.stringify(Object.keys(entity.item).sort()) === proof.itemKeys &&
      JSON.stringify([...entity.base.flags].filter((flag: string) => flag !== 'Inventory' && flag !== 'Destroyed')) === '["NoBlock"]' &&
      JSON.stringify([entity.id, entity.sourcePath, entity.base.type, entity.base.prototype, entity.base.nameIndex,
        entity.item.weight, entity.item.magicWeightAdj, entity.item.magicTechComplexity]) === proof.immutable
  }
  ownership.bindNativeItemProfile(review)
  const invocation: Invocation = { scriptId: 'owned:outer', triggererId: '0', playerId: '0' }
  let lifecycle: any, transfer: any, engine: any
  const state = (): State => ({ ownership, lifecycle, transfer, engine, items, events })
  const hook = (point: 2 | 4 | 21 | 28 | 32, id: string, triggerer: string, extra: string | null, draft: Draft, outer: Invocation) => {
    events.push({ point, id, triggerer, extra, parent: ownership.itemView(extra ?? id, draft)?.parent ?? null })
    return options.hook ? options.hook(point, id, triggerer, extra, draft, outer, state()) : true
  }
  const maintenance = (id: string, draft: Draft) => { events.push({ maintenance: id }); return options.maintenance?.(id, draft, state()) }
  lifecycle = new api.AuthorityItemLifecycle({ ownership, reviewItem: review,
    invokeHook: (point: 2 | 28, id: string, triggerer: string, draft: Draft, outer: Invocation) => hook(point, id, triggerer, null, draft, outer),
    stageNpcCheckWield: maintenance })
  const transferOptions = { ownership, lifecycle,
    insertionHost(id: string, recipient: string, draft: Draft) {
      events.push({ grid: recipient })
      const ownerId = recipient === '0' ? 'pc-source' : recipient, ownerEntity = owners[ownerId]
      const host = { itemId: id, itemType: items.get(id).base.type, holderType: ownerEntity.base.type,
        keyRingPresent: () => false, readCurrentWeight: () => ownership.ownedEntries(ownerId, draft).length,
        readIncomingWeight: () => 1, readCarryCapacity: () => 100, readMagicTechComplexity: () => 0, readBackgroundId: () => 0,
        findMatchingStack: () => { throw Error('ordinary item must not request stack merging') },
        readEntries: () => ownership.ownedEntries(ownerId, draft).map((entry: any) => ({ id: entry.id,
          inventoryLocation: ownership.itemView(entry.id, draft).invLocation, footprint: () => ({ columns: 1, rows: 1 }) })),
        readIncomingFootprint: () => ({ columns: 1, rows: 1 }) }
      return options.insertion?.(host, draft, state()) ?? host
    }, invokeHook: hook, stageNpcCheckWield: maintenance,
    cancelDecay(id: string, draft: Draft) { events.push({ cancel: id, parent: ownership.itemView(id, draft)?.parent }); return options.cancel?.(id, draft, state()) },
    scheduleDecay(id: string, delayMs: number, draft: Draft) { events.push({ schedule: id, delayMs, parent: ownership.itemView(id, draft)?.parent }); return options.schedule?.(id, delayMs, draft, state()) } }
  transfer = new api.AuthorityWholeItemTransfer(transferOptions)
  engine = new api.ScriptEngine({ resolver: { contentIdentity: 'owned-native-item-transfer-v1', resolve: (id: string) => definitions.get(id) },
    host: { getObject(id: string, draft?: Draft) {
      const view = ownership.itemView(id, draft), entity = view?.entity ?? (id === '0' ? actor : owners[id])
      return entity ? { id, type: entity.base.type, prototype: entity.base.prototype,
        location: view?.location ?? [entity.base.location.x, entity.base.location.y], mapId: view?.map.id ?? map.id } : null
    }, items: lifecycle, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    finalizeDraft: (draft: Draft) => { ownership.prepareNativeItemDraft(draft, manager.entities); ownership.finalizeDraft(draft) },
    emitPresentation: (effect: unknown) => emitted.push(effect) } })
  const define = (id: string, handler: any) => definitions.set(id, { id, name: id, realm: 'server', entryPoints: { 0: handler } })
  define('owned:outer', () => api.flow.runDefault())
  define('owned:effect', (ctx: any) => { ctx.shared.variable(7).value = 9; ctx.ui.message('owned effect'); return api.flow.runDefault() })
  const prepare = (action: (draft: Draft) => void) => engine.prepareDraft(action)
  // Initial parentless Food is deliberately outside the legacy Generic-only
  // constructor. Admit these exact owned source allocations through the real
  // private birth capability instead of widening that constructor's policy.
  const ground = specs.filter(spec => spec.owner === null && spec.reviewed !== false && spec.type !== 'Gold')
  if (ground.length) prepare(draft => { for (const spec of ground) ownership.stageItemBirth(ownership.nativeItemRecord(items.get(spec.id)), draft) }).commit()
  const run = (recipient = '0', id = 'herb') => { let result: any; const transaction = prepare(draft => { result = transfer.transfer(id, recipient, draft, invocation) }); return { result, transaction } }
  return { map, actor, stock, npc, otherNpc, items, ownership, lifecycle, transfer, transferOptions, engine, events, emitted, invocation, prepare, run }
}

function order(events: any[]): unknown[] { return events.map(row => row.point ?? (row.grid ? 'grid' : row.maintenance ? `CheckWield:${row.maintenance}` : row.cancel ? 'cancel' : 'schedule')) }

test('held source-backed transfer is one draft and preserves native location and offsets', () => {
  const f = fixture([{ id: 'herb' }, { id: 'retained' }]), item = f.items.get('herb'), before = f.ownership.checkpointStates(), { result, transaction } = f.run()
  assert.deepEqual(result, { ok: true, source: 'held', inventoryLocation: 0 }); assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.equal(item.item.parent, 'stock'); transaction.commit()
  assert.deepEqual(order(f.events), [32, 'grid', 28, 21, 'cancel', 'schedule'])
  assert.deepEqual(f.stock.container.inventory, [{ id: 'retained', slot: 0 }]); assert.equal(f.stock.container.inventoryIndex, 1)
  assert.deepEqual(f.actor.critter.inventory, [{ id: 'herb', slot: 0 }]); assert.equal(item.item.parent, 'pc-source'); assert.equal(item.item.invLocation, 0)
  assert.deepEqual([item.base.location.x, item.base.location.y], [70, 70]); assert.deepEqual(item.base.offset, { x: 7, y: -4 })
  assert.equal(item.base.flags.has('Inventory'), true); assert.equal(item.ground, false)
  assert.deepEqual(f.events.filter(row => row.point).map(row => [row.point, row.id, row.triggerer, row.extra]),
    [[32, '0', 'stock', 'herb'], [28, 'herb', 'stock', null], [21, 'herb', '0', null]])
  assert.deepEqual(f.events.at(-1), { schedule: 'herb', delayMs: 172800000, parent: 'pc-source' })
})

test('ground prototype grid zero and NoDrop permit Get4; NPC maintenance precedes Insert21 without held decay', () => {
  const f = fixture([{ id: 'herb', owner: null, flags: ['NoDrop'] }]), item = f.items.get('herb')
  assert.equal(item.item.invLocation, 0); assert.equal(item.ground, true)
  const { result, transaction } = f.run('npc'); transaction.commit()
  assert.deepEqual(result, { ok: true, source: 'ground', inventoryLocation: 0 })
  assert.deepEqual(order(f.events), [4, 'grid', 'CheckWield:npc', 21, 'cancel'])
  assert.equal(item.item.parent, 'npc'); assert.equal(item.item.flags.has('NoDrop'), true)
  assert.deepEqual([item.base.location.x, item.base.location.y], [70, 70]); assert.deepEqual(item.base.offset, { x: 7, y: -4 })
  assert.equal(item.ground, false); assert.equal(item.base.flags.has('Inventory'), true)
  assert.ok(f.map.getTile(70, 70).Food?.[item.id] === item, 'the retained spatial registry keeps the exact hidden inventory object')
})

test('NPC removal and insertion maintain both live holders; notification false never vetoes', () => {
  const f = fixture([{ id: 'herb', owner: 'npc' }], { hook: point => point !== 28 && point !== 21 })
  const { result, transaction } = f.run('other-npc'); transaction.commit()
  assert.equal(result.ok, true); assert.equal(f.items.get('herb').item.parent, 'other-npc')
  assert.deepEqual(order(f.events), [32, 'grid', 'CheckWield:npc', 28, 'CheckWield:other-npc', 21, 'cancel', 'schedule'])
})

test('held NoDrop rejects after Transfer32 and commits permitted prior script effects', () => {
  const f = fixture([{ id: 'herb', flags: ['NoDrop'] }], { hook(point, _id, _triggerer, _extra, draft) {
    if (point === 32) draft.invoke({ scriptId: 'owned:effect', playerId: '0' }); return true
  } }), before = f.ownership.checkpointStates(), { result, transaction } = f.run()
  assert.deepEqual(result, { ok: false, reason: 'cannot-remove', code: 11 }); transaction.commit(); transaction.flushEffects()
  assert.deepEqual(order(f.events), [32]); assert.deepEqual(f.ownership.checkpointStates(), before); assert.equal(f.emitted.length, 1)
})

test('Transfer32 and Get4 vetoes preserve ownership without insertion or decay', () => {
  for (const owner of ['stock', null]) {
    const f = fixture([{ id: 'herb', owner }], { hook: point => point !== 4 && point !== 32 }), before = f.ownership.checkpointStates(), { result, transaction } = f.run()
    assert.deepEqual(result, { ok: false, reason: 'script-veto' }); transaction.commit()
    assert.deepEqual(f.ownership.checkpointStates(), before); assert.deepEqual(order(f.events), [owner === null ? 4 : 32])
  }
})

test('reviewed weight, rectangle-space and Technophobia rejections leave the held item intact', () => {
  for (const code of [1, 2, 15]) {
    const f = fixture(undefined, { insertion(host) {
      if (code === 1) host.readCarryCapacity = () => 0
      if (code === 2) host.readIncomingFootprint = () => ({ columns: 11, rows: 1 })
      if (code === 15) { host.readMagicTechComplexity = () => -1; host.readBackgroundId = () => 0x48 }
      return host
    } }), before = f.ownership.checkpointStates(), { result, transaction } = f.run()
    assert.deepEqual(result, { ok: false, reason: 'cannot-insert', code }); transaction.commit()
    assert.deepEqual(f.ownership.checkpointStates(), before); assert.deepEqual(order(f.events), [32, 'grid'])
  }
})

test('Transfer32 may complete a drop; outer held transfer reuses its new pose and still schedules held decay', () => {
  const f = fixture(undefined, { hook(point, _id, _triggerer, _extra, draft, invocation, state) {
    if (point === 32) {
      const token = state.lifecycle.forceRemove('herb', 'stock', draft, invocation)
      state.ownership.finishDrop('herb', token, { mapId: 'owned-native-transfer', location: [90, 91] }, draft)
    }
    return true
  } }), { result, transaction } = f.run(); transaction.commit()
  assert.equal(result.source, 'held'); assert.deepEqual(order(f.events), [32, 28, 'grid', 21, 'cancel', 'schedule'])
  const item = f.items.get('herb'); assert.equal(item.item.parent, 'pc-source')
  assert.deepEqual([item.base.location.x, item.base.location.y], [90, 91]); assert.deepEqual(item.base.offset, { x: 0, y: 0 })
})

test('held removal resolves the new live parent after Transfer32 instead of reusing its triggerer', () => {
  const f = fixture(undefined, { hook(point, _id, _triggerer, _extra, draft, invocation, state) {
    if (point === 32) {
      const token = state.lifecycle.forceRemove('herb', 'stock', draft, invocation)
      state.ownership.stageItemInsertion('herb', 'npc', 0, draft, token)
    }
    return true
  } }), { transaction } = f.run(); transaction.commit()
  assert.deepEqual(f.events.filter(row => row.point === 28).map(row => row.triggerer), ['stock', 'npc'])
  assert.deepEqual(order(f.events), [32, 28, 'grid', 'CheckWield:npc', 28, 21, 'cancel', 'schedule'])
  assert.equal(f.items.get('herb').item.parent, 'pc-source'); assert.deepEqual(f.npc.critter.inventory, [])
  assert.deepEqual(f.items.get('herb').base.offset, { x: 7, y: -4 })
})

test('Insert21 changes are visible to required decay capabilities after insertion', () => {
  const seen: unknown[] = [], f = fixture(undefined, {
    hook(point, _id, _triggerer, _extra, draft, invocation, state) {
      if (point === 21) {
        const token = state.lifecycle.forceRemove('herb', '0', draft, invocation)
        state.ownership.finishDrop('herb', token, { mapId: 'owned-native-transfer', location: [92, 93] }, draft)
      }
      return true
    }, cancel(id, draft, state) { const view = state.ownership.itemView(id, draft); seen.push(['cancel', view.parent, view.location]) },
    schedule(id, delayMs, draft, state) { const view = state.ownership.itemView(id, draft); seen.push(['schedule', delayMs, view.parent, view.location]) },
  }), { transaction } = f.run(); transaction.commit()
  assert.deepEqual(seen, [['cancel', null, [92, 93]], ['schedule', 172800000, null, [92, 93]]])
  assert.equal(f.items.get('herb').ground, true); assert.equal(f.items.get('herb').item.parent, null)
})

test('Remove28 nested destruction faults ordinary insertion and rolls the entire draft back', () => {
  const f = fixture(undefined, { hook(point, id, _triggerer, _extra, draft, invocation, state) {
    if (point === 28) { draft.invoke({ scriptId: 'owned:effect', playerId: '0' }); state.lifecycle.destroy(id, draft, invocation) }
    return true
  } }), before = f.ownership.checkpointStates(), saved = f.engine.snapshot()
  assert.throws(() => f.prepare(draft => { try { f.transfer.transfer('herb', '0', draft, f.invocation) } catch {} }), /privately reviewed ordinary source/)
  assert.deepEqual(f.ownership.checkpointStates(), before); assert.deepEqual(f.engine.snapshot(), saved); assert.deepEqual(f.emitted, [])
})

test('async hooks, maintenance and decay poison caught drafts and consume rejected promises', async () => {
  for (const mode of ['Transfer32', 'Get4', 'Insert21', 'remove-maintenance', 'insert-maintenance', 'cancel', 'schedule']) {
    const f = fixture([{ id: 'herb', owner: mode === 'Get4' ? null : mode === 'remove-maintenance' ? 'npc' : 'stock' }], {
      hook(point, _id, _triggerer, _extra, draft) {
        if (point === ({ Transfer32: 32, Get4: 4, Insert21: 21 } as Record<string, number>)[mode]) {
          draft.invoke({ scriptId: 'owned:effect', playerId: '0' }); return Promise.reject(Error(`owned async ${mode}`))
        }
        return true
      }, maintenance() { if (mode.includes('maintenance')) return Promise.reject(Error(`owned async ${mode}`)) },
      cancel() { if (mode === 'cancel') return Promise.reject(Error('owned async cancel')) },
      schedule() { if (mode === 'schedule') return Promise.reject(Error('owned async schedule')) },
    }), before = f.ownership.checkpointStates(), saved = f.engine.snapshot()
    assert.throws(() => f.prepare(draft => { try { f.transfer.transfer('herb', mode === 'insert-maintenance' ? 'npc' : '0', draft, f.invocation) } catch {} }), /synchronously/)
    await Promise.resolve(); assert.deepEqual(f.ownership.checkpointStates(), before); assert.deepEqual(f.engine.snapshot(), saved); assert.deepEqual(f.emitted, [])
  }
})

test('late commit failure rolls back exact inventory, pose, flags and script references', () => {
  const f = fixture([{ id: 'herb', owner: null }], { hook(point, _id, _triggerer, _extra, draft) {
    if (point === 21) draft.invoke({ scriptId: 'owned:effect', playerId: '0' }); return true
  } }), item = f.items.get('herb'), before = f.ownership.checkpointStates(), saved = f.engine.snapshot(),
    entries = f.actor.critter.inventory, flags = item.base.flags, location = item.base.location, offset = item.base.offset,
    sourceTile = f.map.getTile(70, 70), sourceBucket = sourceTile.Food,
    sourceSector = f.map.getSectorFromLocation(location), sourceRegistry = sourceSector.entities
  const tx = f.prepare(draft => { f.transfer.transfer('herb', '0', draft, f.invocation); draft.enlist({ apply() { throw Error('owned late participant') }, rollback() {} }) })
  assert.throws(() => tx.commit(), /owned late participant/)
  assert.deepEqual(f.ownership.checkpointStates(), before); assert.deepEqual(f.engine.snapshot(), saved); assert.deepEqual(f.emitted, [])
  assert.ok(f.actor.critter.inventory === entries, 'inventory reference restored'); assert.ok(item.base.flags === flags, 'flags reference restored')
  assert.ok(item.base.location === location, 'location reference restored'); assert.ok(item.base.offset === offset, 'offset reference restored')
  assert.ok(sourceTile.Food === sourceBucket, 'tile bucket reference restored'); assert.ok(sourceSector.entities === sourceRegistry, 'sector registry restored')
})

test('successful ordinary transfer checkpoints restore fresh and rewind without changing source native pose', () => {
  const specs: Spec[] = [{ id: 'herb' }, { id: 'retained', owner: 'npc' }], f = fixture(specs), before = f.ownership.checkpointStates()
  f.run('npc').transaction.commit(); const saved = f.ownership.checkpointStates(), fresh = fixture(specs)
  fresh.ownership.validateCheckpoint(saved).apply(); assert.deepEqual(fresh.ownership.checkpointStates(), saved)
  const rewind = f.ownership.validateCheckpoint(before); rewind.apply(); assert.deepEqual(f.ownership.checkpointStates(), before)
  rewind.rollback(); assert.deepEqual(f.ownership.checkpointStates(), saved); assert.deepEqual(f.items.get('herb').base.offset, { x: 7, y: -4 })
})

test('unreviewed lookalikes and Gold cannot gain native transfer permission from public record flags', () => {
  for (const spec of [{ id: 'herb', reviewed: false }, { id: 'herb', type: 'Gold' }]) {
    const f = fixture([spec]); f.ownership.items.get('herb').nativeItem = true
    assert.throws(() => f.run(), /privately reviewed ordinary source/); assert.deepEqual(f.events, [])
  }
})

test('equipment is explicitly unsupported after Transfer32 and before insertion', () => {
  const f = fixture([{ id: 'herb', inventoryLocation: 1000 }]), before = f.ownership.checkpointStates()
  assert.throws(() => f.run(), /equipped removal requires/); assert.deepEqual(order(f.events), [32]); assert.deepEqual(f.ownership.checkpointStates(), before)
})

test('forged insertion identities and asynchronous hosts fail inside the same fault guard', async () => {
  for (const mode of ['item', 'type', 'holder', 'async']) {
    const f = fixture(undefined, { insertion(host) {
      if (mode === 'item') host.itemId = 'not-the-herb'
      if (mode === 'type') host.itemType = 'Gold'
      if (mode === 'holder') host.holderType = 'Container'
      return mode === 'async' ? Promise.reject(Error('owned async source')) : host
    } }), before = f.ownership.checkpointStates()
    assert.throws(() => f.prepare(draft => { try { f.transfer.transfer('herb', '0', draft, f.invocation) } catch {} }), /source identity changed|synchronously/)
    await Promise.resolve(); assert.deepEqual(f.ownership.checkpointStates(), before)
  }
})

test('adapter requires explicit decay, NPC maintenance and the same real ownership/lifecycle pair', () => {
  const f = fixture(), other = fixture()
  for (const key of ['cancelDecay', 'scheduleDecay', 'stageNpcCheckWield']) {
    assert.throws(() => new api.AuthorityWholeItemTransfer({ ...f.transferOptions, [key]: undefined }), /capabilities are required/)
  }
  assert.throws(() => new api.AuthorityWholeItemTransfer({ ...f.transferOptions, lifecycle: other.lifecycle }), /capabilities are required/)
})
