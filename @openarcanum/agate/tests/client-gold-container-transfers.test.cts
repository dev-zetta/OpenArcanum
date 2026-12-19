// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {AUTHORITY_PROTOCOL_VERSION as PROTOCOL} from './shared/AuthorityProtocol';export * from './client/PrivateInventory';export * from './client/PrivateInventoryTypes';
    export {default as ClientEngine} from './client/ClientEngine';export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'gold-container-transfer-client.ts',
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
const gold = (slot = 6, held = false, id = 'source-gold', quantity = 23): any => ({
  id,
  slot,
  label: 'Source Gold',
  type: 'Gold',
  prototypeId: 9076,
  weight: 0,
  quantity,
  transfer: { profile: 'original-gold-transfer-v1' },
  ...(held ? { canDrop: true } : {}),
})
const gear = (slot = 2): any => ({
  id: 'owned-gear',
  slot,
  label: 'Existing gear',
  type: 'Generic',
  prototypeId: 900011,
  weight: 3,
})
const key = (slot = 11): any => ({
  id: 'container-key',
  slot,
  label: 'Existing key',
  type: 'Key',
  prototypeId: 900012,
  weight: 1,
})
const wire = (items: any[]) => [...items].sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
const inventory = (items: any[]) => ({
  ownerId: '16086.json',
  items: wire(items),
  carrying: {
    supported: true,
    weight: items.reduce((sum, row) => sum + row.weight, 0),
    capacity: 100,
    encumbrance: 'none',
  },
})
function deferred() {
  let resolve!: (value: any) => void, reject!: (error: Error) => void
  const promise = new Promise<any>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
const hasCode = (error: unknown, code: string) =>
  !!error && typeof error === 'object' && 'code' in error && error.code === code
async function fixture(t: import('node:test').TestContext, held = false) {
  const events = new EventEmitter(),
    document = { Base: { type: 'Pc', prototype: 990001, flags: [], location: [2, 2], offset: [0, 0] }, Critter: {} }
  const game: any = {
      events,
      options: { headless: true },
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(document)
        },
      },
    },
    manager = new api.Manager(game)
  await manager.loadPrototype('990001', 'owned-pc-prototype')
  const player = await manager.newEntity('0', { Base: { prototype: 990001 } }),
    map: any = { id: 'Owned', entityManager: manager }
  const world = { entityManager: manager, events, maps: new Map([['Owned', map]]) }
  game.world = world
  map.world = world
  player.map = map
  player.sourcePath = '16086.json'
  const client = Object.create(api.ClientEngine.prototype),
    calls: any[] = [],
    notices: any[] = []
  const owned = held ? [gear(), gold(7, true)] : [gear()],
    stored = held ? [key()] : [key(), gold()]
  Object.assign(client, {
    gameEngine: game,
    world,
    map,
    player,
    ready: true,
    stopped: false,
    mapGeneration: 1,
    inventoryEpoch: 0,
    ownershipRevision: 0,
    groundVisualReady: Promise.resolve(),
    authorityState: {
      revision: 4,
      mutationRevision: 4,
      scriptEpoch: 1,
      mapEpoch: 1,
      mapId: 'Owned',
      actors: [{ id: '0', location: [2, 2] }],
      doors: [],
      containers: [{ id: 'box', kind: 'container', label: 'Box', location: [2, 3], locked: false }],
    },
    invalidateConversation() {},
  })
  client.inventoryState = client.readPrivateInventory(inventory(owned), 4)
  client.interactionState = {
    targetId: 'box',
    kind: 'container',
    label: 'Box',
    status: 'completed',
    inspected: true,
    canTake: true,
    canPut: true,
    revision: 4,
    items: api.privateItems(wire(stored)),
  }
  let refreshes = 0,
    implementation: (...args: any[]) => Promise<any> = async () => {
      throw Error('Missing controlled ACK')
    }
  client.authority = {
    nextId: 11,
    take: (...args: any[]) => {
      calls.push(['take', ...args])
      return implementation('take', ...args)
    },
    put: (...args: any[]) => {
      calls.push(['put', ...args])
      return implementation('put', ...args)
    },
    takeAll: (...args: any[]) => {
      calls.push(['take-all', ...args])
      return implementation('take-all', ...args)
    },
    pickup: (...args: any[]) => {
      calls.push(['pickup', ...args])
      return implementation('pickup', ...args)
    },
    drop: (...args: any[]) => {
      calls.push(['drop', ...args])
      return implementation('drop', ...args)
    },
    async inventory() {
      refreshes++
      return {
        status: 'completed',
        revision: client.authorityState.revision,
        result: { kind: 'inventory', ...inventory(owned) },
      }
    },
  }
  events.on('Player:InventoryUpdated', value => notices.push(['inventory', value]))
  events.on('Player:InteractionUpdated', value => notices.push(['container', value]))
  t.after(() => {
    client.stopped = true
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    events.removeAllListeners()
  })
  const response = (action: 'take' | 'put', items: any[], actorItems: any[], itemId = 'source-gold') => ({
    id: 11,
    actorId: '0',
    status: 'completed',
    revision: 5,
    result: {
      kind: action,
      itemId,
      targetId: 'box',
      items: wire(items),
      inventory: inventory(actorItems),
      gold: {
        sourceId: itemId,
        quantity: 23,
        merged: false,
        ...(actorItems.some(row => row.type === 'Gold')
          ? { heldId: actorItems.find(row => row.type === 'Gold').id }
          : {}),
      },
    },
  })
  return {
    client,
    calls,
    notices,
    player,
    manager,
    response,
    get refreshes() {
      return refreshes
    },
    use(fn: typeof implementation) {
      implementation = fn
    },
    publish() {
      client.authorityState = { ...client.authorityState, revision: 5, mutationRevision: 5 }
    },
  }
}
/** Exercise real completion correlation while unrelated renderer services are
 * controlled. The player and the private inventory parser remain genuine. */
function applyTransferCompletion(
  f: Awaited<ReturnType<typeof fixture>>,
  revision: number,
  action: 'take' | 'put',
  commandId = 11,
) {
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
  client.map.moveEntity = () => {}
  client.applyCurrentAuthoritySnapshot({
    ...client.authorityState,
    revision,
    mutationRevision: revision,
    itemLifecycle: { objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    groundItems: [],
    actors: [
      {
        id: '0',
        location: [2, 2],
        movement: null,
        lastCommand: { id: commandId, type: action, status: 'completed', result: { kind: action } },
      },
    ],
  })
}
async function until(check: () => boolean) {
  for (let i = 0; i < 50 && !check(); i++) await Promise.resolve()
  assert.equal(check(), true, 'controlled transfer reached its next asynchronous boundary')
}

// Real Manager allocation and ClientEngine parsing/correlation; ACK payloads
// are owned transport fixtures. This does not claim server/native Gold hooks.
test('private Gold transfer capability is detached strict DATA and only admits positive9076 Gold without other item powers', () => {
  const raw = gold(),
    row = api.privateItems([raw])[0]
  raw.transfer.profile = 'changed'
  assert.equal(row.transfer.profile, 'original-gold-transfer-v1')
  assert.equal(Object.isFrozen(row.transfer), true)
  assert.equal(api.isPrivateItemTransferable(row), true)
  assert.equal(
    api.isPrivateItemTransferable(api.privateItems([gold(7, true)])[0]),
    true,
    'Drop and transfer are independent private grants',
  )
  const unadmitted = gold()
  delete unadmitted.transfer
  assert.equal(api.isPrivateItemTransferable(api.privateItems([unadmitted])[0]), false)
  assert.equal(api.supportsPrivateItemTakeAll([row, key()]), false)
  let reads = 0
  for (const transfer of [
    { profile: 'other' },
    { profile: 'original-gold-transfer-v1', quantity: 23 },
    {
      get profile() {
        reads++
        throw Error('unreached capability getter')
      },
    },
    new Proxy(
      { profile: 'original-gold-transfer-v1' },
      {
        get() {
          reads++
          throw Error('unreached capability Proxy')
        },
      },
    ),
  ]) {
    assert.throws(() => api.privateItems([{ ...gold(), transfer }]), /private/)
  }
  for (const edit of [
    { prototypeId: 9077 },
    { quantity: 0 },
    { quantity: 0x80000000 },
    { quantity: NaN },
    { weight: 1 },
    { weight: undefined },
    { type: 'Generic' },
    { type: 'Food', quantity: undefined },
    { use: { profile: 'original-potion-use-v1' } },
    { equipSlots: ['weapon'] },
    { weightProfile: 'original-starting-armor-v1' },
    { transfer: { profile: 'original-potion-transfer-v1' } },
  ]) {
    assert.throws(() => api.privateItems([{ ...gold(), ...edit }]), /private/)
  }
  const inherited = gold()
  delete inherited.transfer
  Object.setPrototypeOf(inherited, {
    get transfer() {
      reads++
      throw Error('unreached inherited capability')
    },
  })
  assert.throws(() => api.privateItems([inherited]), /private/)
  assert.equal(reads, 0)
})
test('Gold Take accepts actual remaining pile retirement and final native callback holding without count or arithmetic inference', async t => {
  for (const kind of ['unmerged', 'merged-veto', 'consumed']) {
    const f = await fixture(t),
      before = f.client.inventoryState.items,
      pending = deferred()
    f.use(() => pending.promise)
    const taking = f.client.takeItem('box', 'source-gold')
    assert.equal(f.client.inventoryState.items, before)
    assert.deepEqual(f.calls, [['take', '0', 'box', 'source-gold', 4]])
    const actor =
      kind === 'unmerged'
        ? [gear(0), gold(1, true)]
        : kind === 'merged-veto'
          ? [gold(4, true, 'hook-selected-gold', 7), { ...key(9), id: 'hook-key' }]
          : [gear(0)]
    const stored = kind === 'merged-veto' ? [gold(0, false, 'source-gold', 2)] : []
    const response = f.response('take', stored, actor)
    response.result.gold.merged = kind !== 'unmerged'
    f.publish()
    pending.resolve(response)
    const result = await taking
    assert.deepEqual(f.client.interactionState.items, wire(stored))
    assert.deepEqual(f.client.inventoryState.items, wire(actor))
    assert.equal(result.result.gold.quantity, 23)
    assert.equal(Object.isFrozen(result.result.gold), true)
    assert.equal(f.refreshes, 0)
    assert.equal(f.calls.length, 1)
  }
})
test('Gold Put validates final PC selection even when callbacks retain source, select another holding or consume the pile', async t => {
  for (const kind of ['retained', 'selected-other', 'consumed']) {
    const f = await fixture(t, true),
      actor =
        kind === 'retained'
          ? [gold(2, true, 'source-gold', 3)]
          : kind === 'selected-other'
            ? [gold(9, true, 'hook-selected-gold', 2), { ...gear(4), id: 'hook-gear' }]
            : []
    const stored = kind === 'retained' ? [gold(0, false, 'container-merged-gold', 8)] : []
    f.use(async () => {
      f.publish()
      const result = f.response('put', stored, actor)
      result.result.gold.merged = true
      return result
    })
    const result = await f.client.putItem('box', 'source-gold')
    assert.deepEqual(f.client.inventoryState.items, wire(actor))
    assert.deepEqual(f.client.interactionState.items, wire(stored))
    assert.equal(result.result.gold.heldId, actor.find(row => row.type === 'Gold')?.id)
    assert.equal(f.refreshes, 0)
    assert.deepEqual(f.calls, [['put', '0', 'box', 'source-gold', 4]])
  }
})
test('Gold without the private capability, stale inspection and any Gold batch refuse before RPC or command allocation', async t => {
  for (const held of [false, true]) {
    const f = await fixture(t, held),
      rows = held ? f.client.inventoryState.items : f.client.interactionState.items
    delete rows.find(row => row.id === 'source-gold').transfer
    await assert.rejects(
      held ? f.client.putItem('box', 'source-gold') : f.client.takeItem('box', 'source-gold'),
      error => hasCode(error, 'UNSUPPORTED_ITEM'),
    )
    assert.equal(f.calls.length, 0)
    assert.equal(f.client.authority.nextId, 11)
    assert.equal(f.refreshes, 0)
  }
  const batch = await fixture(t)
  await assert.rejects(batch.client.takeAllItems('box'), error => hasCode(error, 'UNSUPPORTED_ITEM'))
  assert.equal(batch.calls.length, 0)
  assert.equal(batch.client.authority.nextId, 11)
  const stale = await fixture(t)
  stale.client.interactionState.revision = 3
  await assert.rejects(stale.client.takeItem('box', 'source-gold'), error => hasCode(error, 'STALE_REVISION'))
  assert.equal(stale.calls.length, 0)
})
test('invalid Gold outcomes recover ownership once without replaying Take or trusting outcome getters', async t => {
  let reads = 0
  for (const fault of [
    'source',
    'quantity',
    'missing',
    'merged',
    'holding',
    'unreported',
    'duplicate',
    'target',
    'command',
    'accessor',
  ]) {
    const f = await fixture(t),
      result = f.response('take', [], [gold(0, true)])
    if (fault === 'source') result.result.gold.sourceId = 'foreign-source'
    if (fault === 'quantity') result.result.gold.quantity = 22
    if (fault === 'missing') delete (result.result as any).gold
    if (fault === 'merged') delete (result.result.gold as any).merged
    if (fault === 'holding') result.result.gold.heldId = 'not-in-private-inventory'
    if (fault === 'unreported') delete (result.result.gold as any).heldId
    if (fault === 'duplicate') result.result.items = [gold(0)]
    if (fault === 'target') result.result.targetId = 'foreign-box'
    if (fault === 'command') result.id++
    if (fault === 'accessor')
      Object.defineProperty(result.result, 'gold', {
        get() {
          reads++
          throw Error('unreached Gold result getter')
        },
      })
    f.use(async () => {
      f.publish()
      return result
    })
    await assert.rejects(f.client.takeItem('box', 'source-gold'), /Gold|item transfer|item ownership/)
    assert.equal(f.calls.length, 1)
    assert.equal(f.refreshes, 1)
    assert.deepEqual(f.client.inventoryState.items, [gear()])
    assert.equal(f.client.transferRequest, null)
  }
  assert.equal(reads, 0)
})
test('a delayed Gold ACK cannot publish success after its captured epoch, world, map or script session changes', async t => {
  for (const change of ['epoch', 'world', 'map', 'script']) {
    const f = await fixture(t),
      pending = deferred()
    f.use(() => pending.promise)
    const taking = f.client.takeItem('box', 'source-gold'),
      rejected = assert.rejects(taking, /superseded/)
    if (change === 'epoch') f.client.inventoryEpoch++
    if (change === 'world') f.client.world = { ...f.client.world }
    if (change === 'map') f.client.map = { ...f.client.map }
    if (change === 'script') f.client.authorityState = { ...f.client.authorityState, scriptEpoch: 2 }
    const seen = f.notices.length
    pending.resolve(f.response('take', [], [gold(0, true)]))
    await rejected
    assert.equal(
      f.notices
        .slice(seen)
        .some(
          ([kind, value]) =>
            (kind === 'container' && value.status === 'completed') ||
            (kind === 'inventory' && value.items.some(row => row.id === 'source-gold')),
        ),
      false,
    )
    assert.equal(f.calls.length, 1)
    assert.equal(f.client.transferRequest, null)
  }
})
test('matching Gold completion snapshots own only their first invalidation and lost ACK recovery never resubmits', async t => {
  for (const kind of ['normal', 'lost', 'later-mutation']) {
    const f = await fixture(t),
      pending = deferred()
    f.use(() => pending.promise)
    const taking = f.client.takeItem('box', 'source-gold'),
      outcome = kind === 'normal' ? taking : assert.rejects(taking, /uncertain Gold ACK|superseded/)
    applyTransferCompletion(f, 5, 'take')
    f.client.receiveInventoryInvalidated({ version: api.PROTOCOL, epoch: 1, revision: 5 })
    assert.equal(f.client.inventoryEpoch, 0)
    assert.equal(f.refreshes, 0)
    if (kind === 'later-mutation') {
      applyTransferCompletion(f, 6, 'take')
      f.client.receiveInventoryInvalidated({ version: api.PROTOCOL, epoch: 1, revision: 6 })
      await until(() => f.client.inventoryState.status === 'ready' && f.client.inventoryState.revision === 6)
    }
    if (kind === 'lost') pending.reject(Error('uncertain Gold ACK'))
    else pending.resolve(f.response('take', [], [gold(0, true)]))
    await outcome
    assert.equal(f.calls.length, 1)
    assert.equal(f.refreshes, kind === 'normal' ? 0 : 1)
    assert.equal(f.client.transferRequest, null)
  }
})
test('an actual completed snapshot retiring the empty native pile cannot be recreated by its later private Gold ACK', async t => {
  const f = await fixture(t),
    pending = deferred()
  f.use(() => pending.promise)
  const taking = f.client.takeItem('box', 'source-gold'),
    accepted = f.client.interactionState
  f.client.authorityState = { ...f.client.authorityState, containers: [] }
  applyTransferCompletion(f, 5, 'take')
  // A pending request retains its status until the private ACK; it no longer
  // exposes inspected item rows. The final Gold branch clears the retired UI.
  assert.equal(f.client.interactionState, accepted)
  assert.equal(accepted.status, 'pending')
  assert.equal(accepted.inspected, undefined)
  assert.equal(f.client.getInteractionTarget('box'), undefined)
  pending.resolve(f.response('take', [], [gold(0, true)]))
  const result = await taking
  assert.equal(result.result.gold.heldId, 'source-gold')
  assert.equal(f.client.inventoryState.items[0].quantity, 23)
  assert.equal(f.client.interactionState, null)
  assert.equal(f.refreshes, 0)
  assert.equal(f.calls.length, 1)
})
test('Gold transfer capability preserves Ground Drop while unrelated Generic transfers keep their original receipt rules', async t => {
  const drop = await fixture(t, true)
  drop.use(async () => {
    drop.publish()
    return {
      id: 11,
      status: 'completed',
      revision: 5,
      result: {
        kind: 'drop',
        itemId: 'source-gold',
        gold: { sourceId: 'source-gold', quantity: 23, droppedId: 'new-ground-gold' },
        inventory: inventory([gear(0)]),
      },
    }
  })
  await drop.client.dropItem('source-gold')
  assert.deepEqual(drop.calls, [['drop', '0', 'source-gold', 4]])
  assert.equal(drop.refreshes, 0)
  for (const forged of [false, true]) {
    const f = await fixture(t, true)
    f.client.inventoryState = f.client.readPrivateInventory(inventory([gear()]), 4)
    f.use(async () => {
      f.publish()
      const result = f.response('put', [gear(0), key()], [], 'owned-gear')
      if (!forged) delete (result.result as any).gold
      return result
    })
    if (forged) {
      await assert.rejects(f.client.putItem('box', 'owned-gear'), /Gold outcome/)
      assert.equal(f.refreshes, 1)
    } else {
      await f.client.putItem('box', 'owned-gear')
      assert.equal(f.refreshes, 0)
    }
    assert.equal(f.calls.length, 1)
  }
})

export type {}
