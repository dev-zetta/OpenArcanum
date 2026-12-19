// SPDX-License-Identifier: GPL-3.0-or-later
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
      contents: `export {AUTHORITY_PROTOCOL_VERSION as PROTOCOL} from './shared/AuthorityProtocol';export * from './client/ClientNativePickupTargets';export {default as Targets} from './client/ClientNativePickupTargets';
    export {default as ClientEngine} from './client/ClientEngine';export {default as AuthorityClient} from './client/network/AuthorityClient';export {default as Manager} from './shared/entity/Manager';
    export * from './client/ClientNativeItems';export * from './shared/entity/NativeItemPresentation';export * from './client/PrivateInventory';export * from './shared/network/GoldGroundTransfer';export {isPrivateItemTransferable} from './client/PrivateInventoryTypes';`,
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
function publicDocument(type = 'Gold'): any {
  return {
    Base: {
      type,
      prototype: 9076,
      flags: ['Dynamic', 'Flat', 'NoBlock'],
      location: [0, 0],
      offset: [0, 0],
      nameIndex: 3200,
    },
    Visual: {
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: 0x60000003,
          resourcePath: 'Original/item/owned-gold',
          stage: 'North',
          frame: 0,
          iso: { x: 1, y: 2, z: 0 },
        },
      },
      render: { flags: [], alpha: 255, scale: 100 },
    },
  }
}
function projection(type = 'Gold'): any {
  const document = publicDocument(type),
    templateHash = createHash('sha256').update(api.nativeItemDocumentText(document)).digest('hex')
  return {
    version: 1,
    templates: [{ prototypeId: 9076, type, templateHash, document }],
    objects: [
      {
        id: 'A/gold-ground.json',
        prototypeId: 9076,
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
  id: 'A/gold-ground.json',
  kind: 'ground',
  label: 'Gold <label> & source',
  type: 'Gold',
  prototypeId: 9076,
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
    async drop(actorId: string, itemId: string, revision: number, quantity?: number) {
      calls.push({ type: 'drop', actorId, itemId, revision, ...(quantity === undefined ? {} : { quantity }) })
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
    type: 'Gold',
    prototypeId: 9076,
    quantity: 23,
    weight: 0,
    canDrop: true,
  })
  const pickupReceipt = () => ({
    id: 2,
    status: 'completed',
    revision: 2,
    result: {
      kind: 'pickup',
      targetId: target().id,
      gold: { sourceId: target().id, quantity: 23, heldId: target().id, merged: false },
      inventory: {
        ownerId: '16086.json',
        items: [item()],
        carrying: { supported: true, weight: 0, capacity: 100, encumbrance: 'none' },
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
    drop(value: any) {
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

// Real native presentation allocations/leases and ClientEngine; owner-private
// ACKs are controlled at the transport boundary. No server/core/retail claim.
const HELD = 'A/held-gold.json',
  BIRTH = 'A/new-gold-birth.json'
const heldGold = (id = HELD, quantity = 23, slot = 0) => ({
  id,
  label: target().label,
  type: 'Gold',
  prototypeId: 9076,
  quantity,
  slot,
  weight: 0,
  canDrop: true,
})
const inventory = (items: any[]) => ({
  ownerId: '16086.json',
  items,
  carrying: {
    supported: true,
    weight: items.reduce((n, row) => n + (row.weight ?? 0), 0),
    capacity: 100,
    encumbrance: 'none',
  },
})
function held(f: any, items: any[]) {
  f.client.inventoryState = f.client.readPrivateInventory(inventory(items), 1)
}
const ground = (id = BIRTH) => ({ ...target(), id })
const dropResult = (
  items: any[] = [],
  gold: any = { sourceId: HELD, quantity: 23, droppedId: BIRTH },
  floor: any = ground(),
) => ({
  id: 1,
  status: 'completed',
  revision: 2,
  result: { kind: 'drop', itemId: HELD, gold, ground: floor, inventory: inventory(items) },
})
const pickupResult = (items: any[], gold: any) => ({
  id: 2,
  status: 'completed',
  revision: 2,
  result: { kind: 'pickup', targetId: target().id, gold, inventory: inventory(items) },
})

test('Gold ground outcome is strict detached owner DATA with bounded quantities and action-specific fields', () => {
  const raw = { sourceId: HELD, quantity: 23, droppedId: BIRTH },
    parsed = api.readGoldGroundTransferOutcome(raw, 'drop')
  raw.quantity = 1
  assert.equal(parsed.quantity, 23)
  assert.equal(Object.isFrozen(parsed), true)
  assert.deepEqual(
    api.readGoldGroundTransferOutcome({ sourceId: target().id, quantity: 23, heldId: HELD, merged: true }, 'pickup'),
    { sourceId: target().id, quantity: 23, heldId: HELD, merged: true },
  )
  let reads = 0
  const accessor: any = { ...raw }
  Object.defineProperty(accessor, 'quantity', {
    get() {
      reads++
      throw Error('unreached Gold getter')
    },
  })
  for (const row of [
    accessor,
    new Proxy(raw, {
      get() {
        reads++
        throw Error('unreached Gold Proxy')
      },
    }),
    { ...raw, private: true },
    { ...raw, quantity: 0 },
    { ...raw, quantity: 0x80000000 },
    { ...raw, quantity: NaN },
    { ...raw, droppedId: HELD },
    { ...raw, heldId: '\u0000foreign' },
    { ...raw, merged: false },
  ])
    assert.throws(() => api.readGoldGroundTransferOutcome(row, 'drop'), /Gold ground outcome/)
  assert.throws(
    () => api.readGoldGroundTransferOutcome({ sourceId: target().id, quantity: 23, heldId: HELD }, 'pickup'),
    /Gold ground outcome/,
  )
  assert.deepEqual(api.readGoldGroundTransferOutcome({ sourceId: target().id, quantity: 23, merged: true }, 'pickup'), {
    sourceId: target().id,
    quantity: 23,
    merged: true,
  })
  assert.equal(
    api.readGoldGroundTransferOutcome({ ...raw, heldId: 'A/hook-selected-gold.json' }, 'drop').heldId,
    'A/hook-selected-gold.json',
  )
  // Stable object IDs are opaque strings, not paths. Shape acceptance grants
  // no holding; the complete client joins heldId to validated private rows.
  assert.equal(api.readGoldGroundTransferOutcome({ ...raw, heldId: '../foreign' }, 'drop').heldId, '../foreign')
  assert.equal(reads, 0)
})
test('explicit Gold9076 targets join the exact public template and genuine lease without reading private Gold fields', async t => {
  const f = await fixture(t),
    count = f.manager.entities.size
  let reads = 0
  assert.equal(f.entity.base.type, 'Gold')
  assert.equal(f.entity.gold, undefined)
  Object.defineProperty(f.entity, 'gold', {
    configurable: true,
    get() {
      reads++
      throw Error('client must not read Gold gameplay data')
    },
  })
  f.client.applyNativePickupTargets(f.frame)
  assert.equal(f.client.getInteractionTarget(target().id).kind, 'ground')
  assert.equal(f.client.getGroundInteractionTargets()[0].type, 'Gold')
  assert.equal(reads, 0)
  assert.equal(f.manager.entities.size, count)
  assert.deepEqual(f.frame.groundItems, [])
  for (const row of [
    { ...target(), prototypeId: 9077 },
    { ...target(), quantity: 23 },
    { ...target(), type: 'Generic' },
  ])
    assert.throws(() => api.readNativePickupTargets([row], f.input, 'A', 1), /native pickup target/)
  assert.throws(
    () => api.readNativePickupTargets([target()], projection('Food'), 'A', 1),
    /does not match the current public ground item projection/,
  )
  delete f.frame.nativePickupTargets
  f.client.applyNativePickupTargets(f.frame)
  await assert.rejects(f.client.pickupGroundItem(target().id), /does not support/)
  assert.equal(f.calls.length, 0)
})
test('Gold private Drop capability is exact to9076 positive signed32 quantity weight0 and grants no container transfer', () => {
  const item = heldGold()
  assert.equal(api.privateItems([item])[0].quantity, 23)
  assert.equal(api.isPrivateItemTransferable(item), false)
  for (const edit of [
    { prototypeId: 9077 },
    { quantity: 0 },
    { quantity: undefined },
    { quantity: 0x80000000 },
    { weight: 1 },
    { weight: undefined },
    { transfer: { profile: 'original-potion-transfer-v1' } },
    { use: { profile: 'original-potion-use-v1' } },
    { equipSlots: ['weapon'] },
  ]) {
    assert.throws(() => api.privateItems([{ ...item, ...edit }]), /private inventory/)
  }
})
test('unmerged Gold pickup uses the explicit final private holding while preserving real native approach and no optimistic inventory', async t => {
  const f = await fixture(t)
  f.pickup()
  const before = f.client.inventoryState.items
  f.approach(() => assert.equal(f.client.inventoryState.items, before))
  const result = await f.client.pickupGroundItem(target().id)
  assert.deepEqual(
    f.calls.map(row => row.type),
    ['use', 'pickup'],
  )
  assert.equal(result.result.gold.heldId, target().id)
  assert.equal(f.client.inventoryState.items[0].type, 'Gold')
  assert.equal(f.client.inventoryState.items[0].quantity, 23)
  assert.equal(
    Object.hasOwn(f.client.getGroundInteractionTargets()[0], 'quantity'),
    false,
    'public ground action metadata never receives the private amount',
  )
})
test('merged Gold pickup accepts final hook-adjusted positive holding and incoming Destroy2 veto without inferring conservation', async t => {
  const f = await fixture(t)
  held(f, [heldGold(HELD, 40)])
  const extra = { id: 'A/hook-item.json', slot: 9, label: 'Hook item', type: 'Generic', prototypeId: 900003, weight: 1 }
  f.pickup(
    pickupResult([heldGold(HELD, 7, 3), extra], { sourceId: target().id, quantity: 23, heldId: HELD, merged: true }),
  )
  await f.client.pickupGroundItem(target().id)
  assert.equal(
    f.client.inventoryState.items[0].quantity,
    7,
    'the owner receipt reports the genuine post-hook holding, not old40+23',
  )
  assert.equal(
    f.entity.ground,
    true,
    'a successful merge receipt does not require incoming public destruction after veto',
  )
  assert.equal(f.client.inventoryState.items.length, 2)
  assert.deepEqual(
    f.calls.map(row => row.type),
    ['use', 'pickup'],
  )
})
test('full selected Gold Drop authenticates a distinct new ground birth and permits source retention after Destroy2 veto', async t => {
  for (const veto of [false, true]) {
    const f = await fixture(t)
    held(f, [heldGold()])
    const outcome = { sourceId: HELD, quantity: 23, droppedId: BIRTH, ...(veto ? { heldId: HELD } : {}) }
    f.drop(dropResult(veto ? [heldGold(HELD, 9)] : [], outcome))
    const result = await f.client.dropItem(HELD)
    assert.equal(result.result.ground.id, BIRTH)
    assert.notEqual(result.result.ground.id, HELD)
    assert.equal(f.client.inventoryState.items.length, veto ? 1 : 0)
    assert.deepEqual(
      f.calls.map(row => row.type),
      ['drop'],
    )
    if (veto)
      assert.equal(
        f.client.inventoryState.items[0].quantity,
        9,
        'final source quantity comes from the authoritative post-hook row',
      )
    assert.equal(
      f.client.getInteractionTarget(BIRTH),
      undefined,
      'private receipt alone does not mint a public target or renderer allocation',
    )
  }
})
test('Gold receipt refusal refetches once and never resubmits or predicts invalid birth amount or holding', async t => {
  for (const fault of ['same-id', 'amount', 'unreported-survivor', 'missing-gold', 'missing-held']) {
    const f = await fixture(t)
    held(f, [heldGold()])
    const response: any = dropResult()
    if (fault === 'same-id') {
      response.result.gold.droppedId = HELD
      response.result.ground.id = HELD
    }
    if (fault === 'amount') response.result.gold.quantity = 22
    if (fault === 'unreported-survivor') response.result.inventory = inventory([heldGold()])
    if (fault === 'missing-gold') delete response.result.gold
    if (fault === 'missing-held') {
      response.result.gold.heldId = HELD
      response.result.inventory = inventory([])
    }
    f.refreshWith([heldGold()])
    f.drop(response)
    await assert.rejects(f.client.dropItem(HELD), /Gold ground|dropped Gold/)
    assert.deepEqual(
      f.calls.map(row => row.type),
      ['drop'],
    )
    assert.equal(f.refreshes, 1)
    assert.equal(f.client.inventoryState.items[0].quantity, 23)
  }
})
test('Gold partial Drop captures the requested amount and rejects invalid amounts before command allocation', async t => {
  const f = await fixture(t)
  held(f, [heldGold()])
  const next = f.client.authority.nextId
  for (const amount of [0, -1, 1.5, 24, NaN, Infinity, 0x80000000])
    await assert.rejects(f.client.dropItem(HELD, amount), /Gold drop amount/)
  assert.equal(f.calls.length, 0)
  assert.equal(f.client.authority.nextId, next)
  assert.equal(f.refreshes, 0)
  f.drop(dropResult([heldGold(HELD, 16)], { sourceId: HELD, quantity: 7, droppedId: BIRTH, heldId: HELD }))
  const result = await f.client.dropItem(HELD, 7)
  assert.equal(result.result.gold.quantity, 7)
  assert.equal(f.client.inventoryState.items[0].quantity, 16)
  assert.deepEqual(
    f.calls.map(row => [row.type, row.quantity]),
    [['drop', 7]],
  )
  const other = await fixture(t)
  held(other, [heldGold()])
  other.drop(dropResult([heldGold(HELD, 16)], { sourceId: HELD, quantity: 8, droppedId: BIRTH, heldId: HELD }))
  other.refreshWith([heldGold(HELD, 16)])
  await assert.rejects(other.client.dropItem(HELD, 7), /Gold ground ownership/)
  assert.equal(other.calls.length, 1)
  assert.equal(other.refreshes, 1, 'uncertain partial outcome refetches without replay')
  const ordinary = await fixture(t)
  held(ordinary, [
    { id: HELD, slot: 0, label: 'Pebble', type: 'Generic', prototypeId: 900007, weight: 1, canDrop: true },
  ])
  await assert.rejects(ordinary.client.dropItem(HELD, 1), /Gold drop amount/)
  assert.equal(ordinary.calls.length, 0)
})
test('optional Gold Drop targets and final private selection do not require birth survival or source identity', async t => {
  const selected = 'A/hook-selected-gold.json',
    f = await fixture(t)
  held(f, [heldGold()])
  const response: any = dropResult([heldGold(selected, 4)], {
    sourceId: HELD,
    quantity: 23,
    droppedId: BIRTH,
    heldId: selected,
  })
  delete response.result.ground
  f.drop(response)
  const result = await f.client.dropItem(HELD)
  assert.equal(result.result.gold.droppedId, BIRTH)
  assert.equal(result.result.gold.heldId, selected)
  assert.equal(f.client.getInteractionTarget(BIRTH), undefined, 'private birth identity grants no public ground target')
  const consumed = await fixture(t)
  consumed.pickup(pickupResult([], { sourceId: target().id, quantity: 23, merged: true }))
  await consumed.client.pickupGroundItem(target().id)
  assert.deepEqual(consumed.client.inventoryState.items, [], 'consumptive Insert21 may leave no final holding')
  const moved = await fixture(t)
  held(moved, [heldGold()])
  const movedReceipt: any = dropResult([heldGold(BIRTH, 2)], {
    sourceId: HELD,
    quantity: 23,
    droppedId: BIRTH,
    heldId: BIRTH,
  })
  delete movedReceipt.result.ground
  moved.drop(movedReceipt)
  await moved.client.dropItem(HELD)
  assert.equal(moved.client.inventoryState.items[0].id, BIRTH, 'a hook may return the new pile to private ownership')
})
test('AuthorityClient serializes only explicit positive Gold amounts and leaves legacy Drop payload unchanged', async () => {
  const transport = Object.create(api.AuthorityClient.prototype),
    calls: any[] = []
  transport.command = (actorId: string, type: string, payload: any) => {
    calls.push({ actorId, type, payload })
    return Promise.resolve({ id: calls.length })
  }
  await transport.drop('0', HELD, 4)
  await transport.drop('0', HELD, 4, 7)
  assert.deepEqual(
    calls.map(row => row.payload),
    [
      { itemId: HELD, expectedRevision: 4 },
      { itemId: HELD, expectedRevision: 4, quantity: 7 },
    ],
  )
  for (const amount of [0, -1, 0.5, NaN, Infinity, 0x80000000])
    await assert.rejects(transport.drop('0', HELD, 4, amount), /Invalid Gold drop amount/)
  assert.equal(calls.length, 2)
})
test('a genuine Gold target lease revoked during approach prevents the Pickup intention', async t => {
  const f = await fixture(t)
  f.pickup()
  f.approach(() => {
    f.entity.ground = false
  })
  await assert.rejects(f.client.pickupGroundItem(target().id), /no longer current/)
  assert.deepEqual(
    f.calls.map(row => row.type),
    ['use'],
  )
})
test('Gold completed snapshot before its ACK uses exact command correlation and uncertain ACK recovery never replays Pickup', async t => {
  for (const lost of [false, true]) {
    const f = await fixture(t),
      ack = deferredValue()
    f.pickup(ack.promise)
    f.refreshWith([f.item()])
    const pending = f.client.pickupGroundItem(target().id),
      outcome = lost ? assert.rejects(pending, /uncertain Gold ACK/) : pending
    await until(() => f.calls.some(row => row.type === 'pickup'))
    applyPickupCompletion(f, 2)
    f.client.receiveInventoryInvalidated({ version: api.PROTOCOL, epoch: 1, revision: 2 })
    assert.equal(f.refreshes, 0)
    assert.equal(f.client.inventoryEpoch, 0)
    if (lost) ack.reject(Error('uncertain Gold ACK'))
    else ack.resolve(f.pickupReceipt())
    await outcome
    assert.deepEqual(
      f.calls.map(row => row.type),
      ['use', 'pickup'],
    )
    assert.equal(f.refreshes, lost ? 1 : 0)
    assert.equal(f.client.inventoryState.items[0].quantity, 23)
    assert.equal(f.client.groundRequest, null)
    assert.equal(f.client.transferRequest, null)
  }
})

export type {}
