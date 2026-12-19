// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export * from './client/OriginalNpcLifecyclePresentation';export {default as Lifecycle} from './client/OriginalNpcLifecyclePresentation';export {default as ClientEngine} from './client/ClientEngine';export {default as Manager} from './shared/entity/Manager';",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, module, module.exports)
  api = module.exports
})
const ID = 'Owned/Npc/defender.json',
  target = () => ({ id: ID, kind: 'corpse', label: 'Corpse', location: [2, 2], usable: true }),
  life = (state = 'dead', corpse = true, destroyed = false) => ({
    id: ID,
    location: [2, 2],
    sourceLifecycle: { life: state, corpseApplied: corpse, destroyed },
  })
async function fixture(t: import('node:test').TestContext) {
  const events = new EventEmitter(),
    game = {
      events,
      options: { headless: true },
      assetLoader: {
        async loadJsonFile() {
          return { Base: { type: 'Npc', prototype: 17102, location: [2, 2], flags: [] }, Critter: {}, Npc: {} }
        },
      },
    },
    manager = new api.Manager(game)
  await manager.loadPrototype('17102', 'owned-npc')
  const npc = await manager.newEntity('owned-npc', { Base: { prototype: 17102 } }),
    map = { id: 'Owned', entityManager: manager }
  npc.map = map
  npc.sourcePath = ID
  const lifecycle = new api.Lifecycle(),
    setLife = (state = 'dead', corpse = true, destroyed = false) =>
      lifecycle.apply([life(state, corpse, destroyed)], new Map([[ID, npc]]), { actors: [{ id: ID, life: state }] }),
    client = Object.create(api.ClientEngine.prototype)
  setLife()
  Object.assign(client, {
    gameEngine: game,
    world: { entityManager: manager },
    map,
    player: { id: '0', sourcePath: '16086.json' },
    ready: true,
    stopped: false,
    scriptObjects: new Map(),
    originalNpcLifecycles: lifecycle,
    authorityState: {
      revision: 4,
      mutationRevision: 4,
      scriptEpoch: 1,
      mapEpoch: 1,
      mapId: 'Owned',
      actors: [{ id: '0', location: [2, 1] }],
      containers: [target()],
    },
    inventoryState: { known: true, status: 'ready', revision: 4, items: [] },
  })
  t.after(() => {
    lifecycle.clear()
    client.stopped = true
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    events.removeAllListeners()
  })
  return { client, lifecycle, npc, manager, map, events, setLife }
}
test('corpse target validation requires completed live corpse presentation without disclosing inventory', () => {
  assert.doesNotThrow(() => api.validateCorpseLootTargets([target()], [life()]))
  for (const rows of [[life('conscious', false)], [life('dead', false)], [life('dead', true, true)], []])
    assert.throws(() => api.validateCorpseLootTargets([target()], rows))
  for (const rows of [
    [target(), target()],
    [{ ...target(), location: [3, 2] }],
    [{ ...target(), items: [] }],
    [{ ...target(), quantity: 125 }],
  ])
    assert.throws(() => api.validateCorpseLootTargets(rows, [life()]))
})
test('actual lifecycle grants only corpse interaction while keeping the dead NPC unavailable to living actions', async t => {
  const f = await fixture(t)
  assert.equal(f.lifecycle.unavailableTarget(ID), true)
  assert.equal(f.lifecycle.corpseLootTarget(ID), true)
  assert.equal(f.client.getInteractionTarget(ID).kind, 'corpse')
  for (const [state, corpse, destroyed] of [
    ['dead', false, false],
    ['dead', true, true],
    ['conscious', false, false],
    ['unconscious', false, false],
  ] as const) {
    f.setLife(state, corpse, destroyed)
    assert.equal(f.client.getInteractionTarget(ID), undefined)
  }
  f.setLife()
  assert.equal(f.client.getInteractionTarget(ID).kind, 'corpse')
})
test('a removed and pooled-reused client NPC cannot inherit corpse loot eligibility', async t => {
  const f = await fixture(t),
    id = f.npc.id
  f.manager.removeEntity(f.npc)
  assert.equal(f.client.getInteractionTarget(ID), undefined)
  const reused = await f.manager.newEntity(id, { Base: { prototype: 17102 } })
  reused.sourcePath = ID
  reused.map = f.map
  assert.equal(reused === f.npc, true)
  assert.equal(f.client.getInteractionTarget(ID), undefined)
})
test('clicking an advertised corpse opens private loot despite a cached attack target', async t => {
  const { client, npc } = await fixture(t),
    requests: string[] = []
  client.options = { standaloneMode: true }
  client.combatState = {
    kind: 'combat',
    backend: 'source-native',
    status: 'ready',
    revision: 4,
    supported: true,
    busy: false,
    targets: [{ id: ID, attackable: true }],
  }
  client.attackTarget = async () => {
    requests.push('attack')
  }
  client.authority = {
    nextId: 1,
    async use(_actorId: string, targetId: string) {
      requests.push('use')
      assert.equal(targetId, ID)
      return { id: 1, status: 'completed', path: [[2, 1]], result: { kind: 'corpse', targetId: ID } }
    },
    async inspect(_actorId: string, targetId: string) {
      requests.push('inspect')
      assert.equal(targetId, ID)
      return { id: 2, status: 'completed', revision: 4, result: { kind: 'corpse', targetId: ID, items: [] } }
    },
  }
  client.onObjectClick({ data: npc })
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(requests, ['use', 'inspect'])
  assert.equal(client.interactionState.kind, 'corpse')
  assert.equal(client.interactionState.canTake, true)
  assert.equal(client.interactionState.canPut, false)
})
test('corpse inspection offers Take without Put and clears when the actual corpse retires', async t => {
  const f = await fixture(t)
  f.client.setInteractionState(ID, 'completed', 'Searched', null, [], 4)
  assert.equal(f.client.interactionState.canTake, true)
  assert.equal(f.client.interactionState.canPut, false)
  f.setLife('dead', true, true)
  f.client.applyAuthorityContainers([])
  assert.equal(f.client.interactionState, null)
})
test('ordinary snapshot refreshes keep corpse Put disabled through stale and ready inventory states', async t => {
  const f = await fixture(t)
  f.client.setInteractionState(ID, 'completed', 'Searched', null, [], 4)
  f.client.refreshInspectedInventoryControls(f.client.authorityState)
  assert.equal(f.client.interactionState.canTake, true)
  assert.equal(f.client.interactionState.canPut, false)
  f.client.inventoryState.status = 'stale'
  f.client.refreshInspectedInventoryControls(f.client.authorityState)
  assert.equal(f.client.interactionState.canTake, false)
  assert.equal(f.client.interactionState.canPut, false)
  f.client.inventoryState.status = 'ready'
  f.client.refreshInspectedInventoryControls(f.client.authorityState)
  assert.equal(f.client.interactionState.canTake, true)
  assert.equal(f.client.interactionState.canPut, false)
})
const deferred = () => {
  let resolve!: (value: any) => void
  const promise = new Promise<any>(r => (resolve = r))
  return { promise, resolve }
}
async function pendingInspection(t: import('node:test').TestContext) {
  const f = await fixture(t),
    reply = deferred(),
    started = deferred()
  f.client.authority = {
    nextId: 1,
    async use() {
      return { id: 1, status: 'completed', path: [[2, 1]], result: { kind: 'corpse', targetId: ID } }
    },
    inspect() {
      started.resolve(undefined)
      return reply.promise
    },
  }
  const result = f.client.useTarget(ID)
  await started.promise
  return {
    ...f,
    reply,
    result,
    response: {
      id: 2,
      status: 'completed',
      revision: 4,
      result: {
        kind: 'corpse',
        targetId: ID,
        items: [
          {
            id: 'coin',
            slot: 0,
            label: 'Gold',
            type: 'Gold',
            prototypeId: 9076,
            quantity: 125,
            weight: 0,
            transfer: { profile: 'original-gold-transfer-v1' },
          },
        ],
      },
    },
  }
}
test('the real client Use and private Inspect flow opens corpse contents without a container disguise', async t => {
  const f = await pendingInspection(t)
  f.reply.resolve(f.response)
  await f.result
  assert.equal(f.client.interactionState.kind, 'corpse')
  assert.equal(f.client.interactionState.items[0].quantity, 125)
  assert.equal(f.client.interactionState.canPut, false)
})
test('ordinary corpse goods retain native item transfer capabilities and never enable Put', async t => {
  const f = await pendingInspection(t)
  f.response.result.items = ['Food', 'Generic', 'Written'].map((type, slot) => ({
    id: 'ordinary-' + slot,
    slot,
    label: type,
    type,
    prototypeId: 10077 + slot,
    weight: 2,
    transfer: { profile: 'original-item-transfer-v1' },
  })) as any
  f.reply.resolve(f.response)
  await f.result
  assert.deepEqual(
    f.client.interactionState.items.map((row: any) => row.type),
    ['Food', 'Generic', 'Written'],
  )
  assert.equal(
    f.client.interactionState.items.every((row: any) => row.transfer.profile === 'original-item-transfer-v1'),
    true,
  )
  assert.equal(f.client.interactionState.canTake, true)
  assert.equal(f.client.interactionState.canPut, false)
})
test('a late private corpse inspection after Load cannot reopen contents from the old script epoch', async t => {
  const f = await pendingInspection(t)
  f.client.authorityState = { ...f.client.authorityState, scriptEpoch: 2 }
  f.client.interactionState = null
  f.setLife('conscious', false)
  f.reply.resolve(f.response)
  await assert.rejects(f.result, /restored|epoch|superseded/i)
  assert.equal(f.client.interactionState, null)
})
export type {}
