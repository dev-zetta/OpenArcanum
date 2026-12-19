// SPDX-License-Identifier: GPL-3.0-or-later
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './client/ClientNativePickupTargets';export {default as Targets} from './client/ClientNativePickupTargets';
    export {default as ClientEngine} from './client/ClientEngine';export {default as AuthorityClient} from './client/network/AuthorityClient';export {default as Manager} from './shared/entity/Manager';
    export * from './client/ClientNativeItems';export * from './shared/entity/NativeItemPresentation';export * from './client/PrivateInventory';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function publicDocument(type = 'Food', prototype = 10125): any {
  return {
    Base: { type, prototype, flags: ['Dynamic', 'Flat', 'NoBlock'], location: [0, 0], offset: [0, 0], nameIndex: 3200 },
    Visual: {
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: 0x60000003,
          resourcePath: 'Original/item/owned-native',
          stage: 'North',
          frame: 0,
          iso: { x: 1, y: 2, z: 0 },
        },
      },
      render: { flags: [], alpha: 255, scale: 100 },
    },
  }
}
function projection(type = 'Food', prototypeId = 10125): any {
  const document = publicDocument(type, prototypeId),
    templateHash = createHash('sha256').update(api.nativeItemDocumentText(document)).digest('hex')
  return {
    version: 1,
    templates: [{ prototypeId, type, templateHash, document }],
    objects: [
      {
        id: 'A/potion.json',
        prototypeId,
        templateHash,
        mapId: 'A',
        location: [12, 13],
        offset: [7, -4],
        wading: false,
        state: 'ground',
      },
    ],
  }
}
const target = () => ({
  id: 'A/potion.json',
  kind: 'ground',
  label: 'Healing <potion> & source',
  type: 'Food',
  prototypeId: 10125,
  location: [12, 13],
  mapId: 'A',
})
async function fixture(t: import('node:test').TestContext) {
  const pcDocument = {
    Base: { type: 'Pc', prototype: 990001, flags: [], location: [12, 13], offset: [0, 0] },
    Critter: {},
  }
  const events = new EventEmitter(),
    game: any = {
      options: { standaloneMode: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(pcDocument)
        },
      },
    }
  const logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  let manager: any
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  try {
    manager = new api.Manager(game)
  } finally {
    if (logger) Object.defineProperty(globalThis, 'lll', logger)
    else Reflect.deleteProperty(globalThis, 'lll')
  }
  await manager.loadPrototype('990001', 'owned-pc-prototype')
  const player = await manager.newEntity('0', { Base: { prototype: 990001 } })
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>(),
    map: any = {
      id: 'A',
      width: 2,
      height: 2,
      entityManager: manager,
      getTile(x: number, y: number) {
        const key = `${x},${y}`
        if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
        return tiles.get(key)
      },
      getSectorFromLocation(point: any) {
        const key = `${point.x >> 6},${point.y >> 6}`
        if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
        return sectors.get(key)
      },
    }
  const maps = new Map([['A', map]]),
    world = { events, entityManager: manager, maps }
  map.world = world
  game.world = world
  const input = projection(),
    templates = await api.captureNativeItemTemplates(input),
    resources = api.stageNativeItems(input, manager, maps, templates)
  const registration = manager.prepareStagedEntities(resources.allocations),
    prepared = resources.prepare(registration.entityRegistry, new Map())
  prepared.seal()
  registration.apply()
  prepared.apply()
  prepared.publish()
  registration.publish()
  const roster = prepared.roster,
    entity = roster.get(target().id).entity
  player.sourcePath = '16086.json'
  player.map = map
  const client = Object.create(api.ClientEngine.prototype),
    notices: any[] = [],
    calls: any[] = [],
    frame: any = {
      revision: 1,
      mutationRevision: 1,
      scriptEpoch: 1,
      mapEpoch: 1,
      mapId: 'A',
      nativeItems: input,
      nativePickupTargets: [target()],
      groundItems: [],
      actors: [{ id: '0', location: [12, 13] }],
    }
  Object.assign(client, {
    gameEngine: game,
    world,
    map,
    player,
    nativeItemRoster: roster,
    ready: true,
    stopped: false,
    mapLoading: false,
    mapGeneration: 0,
    inventoryEpoch: 0,
    ownershipRevision: 0,
    authorityState: frame,
    inventoryState: { known: true, status: 'ready', revision: 1, items: [], message: '' },
    invalidateConversation() {},
    groundVisualReady: Promise.resolve(),
  })
  let afterApproach = () => {},
    pickupAck: any,
    dropAck: any,
    refreshedItems: any[] = [],
    refreshes = 0
  client.authority = {
    nextId: 1,
    async use(actorId: string, itemId: string) {
      calls.push({ type: 'use', actorId, itemId })
      afterApproach()
      return {
        id: this.nextId++,
        status: 'completed',
        revision: 1,
        path: [[12, 13]],
        result: { kind: 'ground', targetId: itemId },
      }
    },
    async pickup(actorId: string, itemId: string, revision: number) {
      calls.push({ type: 'pickup', actorId, itemId, revision })
      this.nextId++
      return pickupAck
    },
    async drop(actorId: string, itemId: string, revision: number) {
      calls.push({ type: 'drop', actorId, itemId, revision })
      this.nextId++
      return dropAck
    },
    async inventory() {
      refreshes++
      return {
        status: 'completed',
        revision: client.authorityState.revision,
        result: {
          kind: 'inventory',
          ownerId: '16086.json',
          items: refreshedItems,
          carrying: {
            supported: true,
            weight: refreshedItems.reduce((sum, row) => sum + row.weight, 0),
            capacity: 100,
            encumbrance: 'none',
          },
        },
      }
    },
  }
  events.on('World:GroundItemsUpdated', value => notices.push(value))
  client.applyNativePickupTargets(frame)
  t.after(() => {
    client.disposeNativePickupTargets()
    for (const current of [...manager.entities.values()]) manager.removeEntity(current)
    events.removeAllListeners()
  })
  const item = () => ({
    id: target().id,
    label: target().label,
    slot: 0,
    type: 'Food',
    prototypeId: 10125,
    weight: 1,
    canDrop: true,
    transfer: { profile: 'original-potion-transfer-v1' },
  })
  const pickupReceipt = () => ({
    id: 2,
    status: 'completed',
    revision: 2,
    result: {
      kind: 'pickup',
      targetId: target().id,
      inventory: {
        ownerId: '16086.json',
        items: [item()],
        carrying: { supported: true, weight: 1, capacity: 100, encumbrance: 'none' },
      },
    },
  })
  return {
    client,
    input,
    frame,
    manager,
    entity,
    roster,
    map,
    world,
    notices,
    calls,
    item,
    pickupReceipt,
    get refreshes() {
      return refreshes
    },
    refreshWith(items: any[]) {
      refreshedItems = items
    },
    approach(callback: () => void) {
      afterApproach = callback
    },
    pickup(value: any = pickupReceipt()) {
      pickupAck = value
    },
    drop(
      value: any = {
        id: 1,
        status: 'completed',
        revision: 2,
        result: {
          kind: 'drop',
          itemId: target().id,
          inventory: {
            ownerId: '16086.json',
            items: [],
            carrying: { supported: true, weight: 0, capacity: 100, encumbrance: 'none' },
          },
          ground: target(),
        },
      },
    ) {
      dropAck = value
    },
  }
}
function deferredValue() {
  let resolve!: (value?: any) => void, reject!: (error: Error) => void
  const promise = new Promise<any>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
async function until(check: () => boolean) {
  for (let i = 0; i < 50 && !check(); i++) await Promise.resolve()
  assert.equal(check(), true, 'controlled operation reached its next asynchronous boundary')
}
/** The real snapshot method owns correlation. Unrelated presentation services
 * are controlled here; native allocation/target admission and ownership APIs
 * remain the actual Manager and ClientEngine implementations. */
function applyPickupCompletion(f: Awaited<ReturnType<typeof fixture>>, revision: number, commandId = 2) {
  const client = f.client,
    observe = () => ({ observe() {} })
  Object.assign(client, {
    scriptEpoch: 1,
    synchronizePositionPresentation() {},
    prepareAuthorityNpcProjection() {
      return { combat: undefined, combatEntities: new Map(), npcs: [], npcEntities: new Map() }
    },
    commitAuthorityWorldProjection() {},
    applyAuthorityDoors() {},
    applyAuthorityContainers() {},
    applyAuthorityGroundItems() {},
    reconcileNativeItemSprites() {},
    queueNativeItemVisuals() {},
    reconcileNativeContainerSprites() {},
    queueNativeContainerVisuals() {},
    applyCombatProjection() {},
    applyNpcPoses() {},
    reconcileManagedNpcSprites() {},
    getConversationSession: observe,
    getCharacterSession: observe,
    publishPauseState() {},
    queueAuthorityAnimation() {},
    updateAuthorityPresentation() {},
    reconcileCheckpoint() {},
    reconcilePause() {},
    applyObjectLightProjection() {},
    applyScriptEyeCandyProjection() {},
    completePositionRendererContext() {},
  })
  f.map.moveEntity = () => {}
  const snapshot = {
    ...f.frame,
    revision,
    mutationRevision: revision,
    itemLifecycle: { objects: [] },
    doors: [],
    containers: [],
    actors: [
      {
        id: '0',
        location: [12, 13],
        movement: null,
        lastCommand: { id: commandId, type: 'pickup', status: 'completed', result: { kind: 'pickup' } },
      },
    ],
    nativePickupTargets: [],
    nativeItems: { ...f.input, objects: f.input.objects.map(row => ({ ...row, state: 'hidden' })) },
  }
  client.applyCurrentAuthoritySnapshot(snapshot)
}
test('explicit Food action rows detach and join the exact public native template, ground state and pose', () => {
  const input = projection(),
    raw = target(),
    rows = api.readNativePickupTargets([raw], input, 'A', 1)
  raw.label = 'changed'
  raw.location[0] = 99
  assert.deepEqual(rows[0], target())
  assert.equal(Object.isFrozen(rows[0].location), true)
  assert.equal(api.readNativePickupTargets(undefined, input, 'A', 1), undefined)
  assert.deepEqual(api.readNativePickupTargets([], input, 'A', 1), [])
  for (const edit of [
    row => {
      row.state = 'hidden'
    },
    row => {
      row.mapId = 'B'
    },
    row => {
      row.location[0] = 11
    },
    row => {
      row.prototypeId++
    },
  ]) {
    const bad = projection()
    edit(bad.objects[0])
    assert.throws(() => api.readNativePickupTargets([target()], bad, 'A', 1), /native|projection/)
  }
  assert.throws(() => api.readNativePickupTargets([target()], projection('Generic'), 'A', 1), /does not match/)
})
test('the fixed dagger requires the matching native ground record and retains its private weapon slot', () => {
  const input = projection('Weapon', 6049)
  const dagger = { ...target(), type: 'Weapon', prototypeId: 6049, profile: 'original-item-transfer-v1' }
  assert.deepEqual(api.readNativePickupTargets([dagger], input, 'A', 1), [dagger])
  const { profile, ...unapproved } = dagger
  assert.throws(() => api.readNativePickupTargets([unapproved], input, 'A', 1), /unsupported pickup/)
  assert.throws(() => projection('Weapon', 6050), /source identity/)
  const held = {
    id: dagger.id,
    label: dagger.label,
    type: dagger.type,
    prototypeId: dagger.prototypeId,
    slot: 0,
    equipSlots: ['weapon'],
    equippedSlot: 'weapon',
    canDrop: true,
    transfer: { profile },
  }
  assert.deepEqual(api.privateItems([held]), [held])
  assert.throws(() => api.privateItems([{ ...held, prototypeId: 6050 }]), /private inventory contents/)
  assert.throws(
    () => api.privateItems([{ ...held, equipSlots: ['shield'], equippedSlot: 'shield' }]),
    /private inventory contents/,
  )
})
test('target codec rejects sparse/accessor/duplicate/private fields and unannounced IDs without observing getters', () => {
  const input = projection(),
    getter = target()
  let reads = 0
  Object.defineProperty(getter, 'label', {
    get() {
      reads++
      return 'wrong'
    },
  })
  for (const rows of [
    [getter],
    new Array(1),
    [target(), target()],
    [{ ...target(), ownerId: 'private' }],
    [{ ...target(), id: 'not-public' }],
    [{ ...target(), type: 'Generic' }],
    [{ ...target(), mapId: undefined }],
  ]) {
    assert.throws(() => api.readNativePickupTargets(rows, input, 'A', 1), /native pickup target/)
  }
  assert.equal(reads, 0)
})
test('actual ClientEngine target/UI event uses the genuine native allocation without creating a legacy render row', async t => {
  const f = await fixture(t),
    count = f.manager.entities.size,
    visual = f.entity.visual,
    bucket = f.map.getTile(12, 13).Food
  assert.equal(f.client.getInteractionTarget(target().id).kind, 'ground')
  assert.equal(f.client.getGroundInteractionTargets()[0].label, target().label)
  assert.deepEqual(f.notices.at(-1), [target()])
  assert.deepEqual(f.frame.groundItems, [])
  assert.equal(f.manager.entities.size, count)
  assert.equal(f.entity.visual === visual, true)
  assert.equal(f.map.getTile(12, 13).Food === bucket, true)
  f.client.applyNativePickupTargets({ ...f.frame, nativePickupTargets: [] })
  assert.equal(f.client.getInteractionTarget(target().id), undefined)
  assert.equal(f.manager.entities.size, count)
})
test('same-type Food/native roster alone grants no action when the explicit target list is absent', async t => {
  const f = await fixture(t)
  delete f.frame.nativePickupTargets
  f.client.applyNativePickupTargets(f.frame)
  assert.equal(f.client.getInteractionTarget(target().id), undefined)
  assert.deepEqual(f.client.getGroundInteractionTargets(), [])
  await assert.rejects(f.client.pickupGroundItem(target().id), /does not support/)
  assert.equal(f.calls.length, 0)
})
test('pose, flags, components, map lifetime and genuine pooled ABA revoke only interaction metadata', async t => {
  const f = await fixture(t),
    bindings = f.client.nativePickupTargets
  f.entity.base.offset.x++
  assert.equal(bindings.target(target().id), undefined)
  f.entity.base.offset.x--
  f.entity.base.flags.add('Destroyed')
  assert.equal(bindings.target(target().id), undefined)
  f.entity.base.flags.remove('Destroyed')
  const visual = Object.getOwnPropertyDescriptor(f.entity, 'visual')
  assert.equal(!!visual && Object.hasOwn(visual, 'value'), true, 'fixture has an own visual component')
  Object.defineProperty(f.entity, 'visual', { ...visual, value: Object.create(f.entity.visual) })
  assert.equal(bindings.target(target().id), undefined)
  Object.defineProperty(f.entity, 'visual', visual!)
  const rawId = f.entity.visual.classes.current.rawId
  f.entity.visual.classes.current.rawId = rawId + 1
  assert.equal(bindings.target(target().id), undefined)
  f.entity.visual.classes.current.rawId = rawId
  f.entity.ground = false
  assert.equal(bindings.target(target().id), undefined)
  f.entity.ground = true
  f.client.mapLoading = true
  assert.equal(bindings.target(target().id), undefined)
  f.client.mapLoading = false
  f.manager.removeEntity(f.entity)
  const replacement = await f.manager.newEntity(target().id, {})
  assert.equal(replacement === f.entity, true, 'fixture witnesses pooled Entity reuse')
  assert.equal(bindings.target(target().id), undefined)
})
test('actual pickup command passes through approach and real native target revalidation without predicting inventory', async t => {
  const f = await fixture(t)
  f.pickup()
  const before = f.client.inventoryState.items
  f.approach(() => {
    assert.equal(f.client.inventoryState.items === before, true)
    assert.equal(f.client.inventoryState.items.length, 0)
  })
  const result = await f.client.pickupGroundItem(target().id)
  assert.deepEqual(
    f.calls.map(call => call.type),
    ['use', 'pickup'],
  )
  assert.equal(result.result.kind, 'pickup')
  assert.equal(f.client.inventoryState.items[0].slot, 0)
  assert.equal(f.client.inventoryState.items[0].type, 'Food')
})
test('native Food pickup normalizes a sparse holder before appending its owner-list slot independently of grid coordinates', async t => {
  for (const fault of ['none', 'append', 'capability', 'sparse']) {
    const f = await fixture(t),
      gear = { id: 'owned-gear', slot: 23, label: 'Gear', type: 'Generic', prototypeId: 900011, weight: 3 }
    f.client.inventoryState = f.client.readPrivateInventory(
      {
        ownerId: '16086.json',
        items: [gear],
        carrying: { supported: true, weight: 3, capacity: 100, encumbrance: 'none' },
      },
      1,
    )
    const moved: any = { ...f.item(), slot: fault === 'append' ? 2 : 1 }
    if (fault === 'capability') delete moved.transfer
    f.pickup({
      id: 2,
      status: 'completed',
      revision: 2,
      result: {
        kind: 'pickup',
        targetId: target().id,
        inventory: {
          ownerId: '16086.json',
          items: fault === 'sparse' ? [moved, gear] : [{ ...gear, slot: 0 }, moved],
          carrying: { supported: true, weight: 4, capacity: 100, encumbrance: 'none' },
        },
      },
    })
    if (fault === 'none') {
      await f.client.pickupGroundItem(target().id)
      assert.deepEqual(
        f.client.inventoryState.items.map(row => [row.id, row.slot]),
        [
          ['owned-gear', 0],
          [target().id, 1],
        ],
      )
    } else
      await assert.rejects(
        f.client.pickupGroundItem(target().id),
        /changed the picked-up item|inconsistent ground ownership/,
      )
    assert.deepEqual(
      f.calls.map(call => call.type),
      ['use', 'pickup'],
    )
  }
})
test('a target removed during approach is rejected before the pickup intention is sent', async t => {
  const f = await fixture(t)
  f.pickup()
  f.approach(() => {
    f.entity.ground = false
  })
  await assert.rejects(f.client.pickupGroundItem(target().id), /no longer current/)
  assert.deepEqual(
    f.calls.map(call => call.type),
    ['use'],
  )
  assert.equal(f.client.inventoryState.items.length, 0)
})
test('explicit private Food canDrop permits a receipt-only drop without minting a public interaction row', async t => {
  const f = await fixture(t)
  f.client.inventoryState.items = api.privateItems([f.item()])
  f.entity.ground = false
  f.frame.nativePickupTargets = []
  f.client.applyNativePickupTargets(f.frame)
  f.drop()
  const result = await f.client.dropItem(target().id)
  assert.equal(result.result.kind, 'drop')
  assert.deepEqual(
    f.calls.map(call => call.type),
    ['drop'],
  )
  assert.equal(f.client.inventoryState.items.length, 0)
  assert.equal(f.client.getInteractionTarget(target().id), undefined)
  assert.deepEqual(f.frame.groundItems, [])
})
test('Food with no private drop capability cannot be dropped, and other item families do not inherit it', async t => {
  const f = await fixture(t),
    { canDrop: _, ...raw } = f.item()
  f.client.inventoryState.items = api.privateItems([raw])
  await assert.rejects(f.client.dropItem(target().id), /does not support/)
  assert.equal(f.calls.length, 0)
  assert.throws(() => api.privateItems([{ ...f.item(), type: 'Key' }]), /private inventory/)
})
test('actual completed snapshot and duplicate same-commit invalidation before Pickup ACK preserve the request and finish Ground', async t => {
  const f = await fixture(t),
    ack = deferredValue()
  f.pickup(ack.promise)
  const pending = f.client.pickupGroundItem(target().id)
  await until(() => f.calls.some(row => row.type === 'pickup'))
  applyPickupCompletion(f, 2)
  for (let i = 0; i < 2; i++)
    f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  assert.equal(f.client.inventoryEpoch, 0)
  assert.equal(f.refreshes, 0)
  assert.equal(f.client.groundState.status, 'pending')
  ack.resolve(f.pickupReceipt())
  await pending
  assert.equal(f.client.groundState.status, 'completed')
  assert.equal(f.client.inventoryState.items[0].id, target().id)
  assert.equal(f.client.groundRequest, null)
  assert.equal(f.client.transferRequest, null)
  assert.equal(f.refreshes, 0)
})
test('persistent lastCommand cannot absorb a later mutation invalidation while an older Pickup ACK is pending', async t => {
  const f = await fixture(t),
    ack = deferredValue()
  f.pickup(ack.promise)
  f.refreshWith([f.item()])
  const pending = f.client.pickupGroundItem(target().id),
    rejected = assert.rejects(pending, /superseded/)
  await until(() => f.calls.some(row => row.type === 'pickup'))
  applyPickupCompletion(f, 2)
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  applyPickupCompletion(f, 3)
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 3 })
  await until(() => f.client.inventoryState.status === 'ready' && f.client.inventoryState.revision === 3)
  ack.resolve(f.pickupReceipt())
  await rejected
  assert.equal(f.client.inventoryEpoch, 1)
  assert.equal(f.refreshes, 1)
  assert.equal(f.client.groundState.status, 'rejected')
  assert.equal(f.client.inventoryState.revision, 3)
  assert.equal(f.client.groundRequest, null)
  assert.equal(f.client.transferRequest, null)
})
test('a same-kind completion with the wrong command ID cannot bind the pending Pickup commit revision', async t => {
  const f = await fixture(t),
    ack = deferredValue()
  f.pickup(ack.promise)
  const pending = f.client.pickupGroundItem(target().id)
  await until(() => f.calls.some(row => row.type === 'pickup'))
  // A separately returned private view can already cover the unrelated
  // completion; it does not authorize that command to own this receipt.
  f.client.inventoryState = f.client.readPrivateInventory(
    { ownerId: '16086.json', items: [], carrying: { supported: true, weight: 0, capacity: 100, encumbrance: 'none' } },
    2,
  )
  applyPickupCompletion(f, 2, 99)
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  applyPickupCompletion(f, 3)
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 3 })
  assert.equal(f.client.inventoryEpoch, 0)
  assert.equal(f.refreshes, 0)
  ack.resolve({ ...f.pickupReceipt(), revision: 3 })
  await pending
  assert.equal(f.client.groundState.status, 'completed')
  assert.equal(f.client.inventoryState.revision, 3)
})
test('visual-await interleavings ignore only the matching commit and terminally reject a later mutation', async t => {
  for (const laterMutation of [false, true]) {
    const f = await fixture(t),
      ack = deferredValue(),
      visual = deferredValue()
    f.pickup(ack.promise)
    f.refreshWith([f.item()])
    f.client.groundVisualReady = visual.promise
    const pending = f.client.pickupGroundItem(target().id),
      outcome = laterMutation ? assert.rejects(pending, /superseded/) : pending
    await until(() => f.calls.some(row => row.type === 'pickup'))
    applyPickupCompletion(f, 2)
    ack.resolve(f.pickupReceipt())
    await until(() => f.client.inventoryState.revision === 2)
    f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
    assert.equal(f.client.inventoryEpoch, 0)
    assert.equal(f.refreshes, 0)
    if (laterMutation) {
      applyPickupCompletion(f, 3)
      f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 3 })
      await until(() => f.client.inventoryState.status === 'ready' && f.client.inventoryState.revision === 3)
    }
    visual.resolve()
    await outcome
    assert.equal(f.client.groundState.status, laterMutation ? 'rejected' : 'completed')
    assert.equal(f.refreshes, laterMutation ? 1 : 0)
    assert.equal(f.client.groundRequest, null)
    assert.equal(f.client.transferRequest, null)
  }
})
test('lost Pickup ACK after a correlated commit refetches exactly once and never resubmits the intention', async t => {
  const f = await fixture(t),
    ack = deferredValue()
  f.pickup(ack.promise)
  f.refreshWith([f.item()])
  const pending = f.client.pickupGroundItem(target().id),
    rejected = assert.rejects(pending, /uncertain ACK/)
  await until(() => f.calls.some(row => row.type === 'pickup'))
  applyPickupCompletion(f, 2)
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  ack.reject(Error('uncertain ACK'))
  await rejected
  assert.equal(f.refreshes, 1)
  assert.deepEqual(
    f.calls.map(row => row.type),
    ['use', 'pickup'],
  )
  assert.equal(f.client.inventoryState.status, 'ready')
  assert.equal(f.client.inventoryState.items[0].id, target().id)
  assert.equal(f.client.groundState.status, 'rejected')
  assert.equal(f.client.groundRequest, null)
})
test('an old Pickup visual completion cannot replace a new map request or its terminal Ground state', async t => {
  const f = await fixture(t),
    ack = deferredValue(),
    visual = deferredValue()
  f.pickup(ack.promise)
  f.client.groundVisualReady = visual.promise
  const pending = f.client.pickupGroundItem(target().id),
    rejected = assert.rejects(pending, /superseded/)
  await until(() => f.calls.some(row => row.type === 'pickup'))
  applyPickupCompletion(f, 2)
  ack.resolve(f.pickupReceipt())
  await until(() => f.client.inventoryState.revision === 2)
  const replacement = { action: 'drop', epoch: 1 },
    state = { action: 'drop', status: 'completed', message: 'New map operation.' }
  f.client.mapGeneration++
  f.client.inventoryEpoch++
  f.client.groundRequest = replacement
  f.client.transferRequest = replacement
  f.client.groundState = state
  visual.resolve()
  await rejected
  assert.equal(f.client.groundState === state, true)
  assert.equal(f.client.groundRequest === replacement, true)
  assert.equal(f.client.transferRequest === replacement, true)
  assert.equal(f.refreshes, 0)
})
