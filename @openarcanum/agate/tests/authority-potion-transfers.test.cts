// SPDX-License-Identifier: GPL-3.0-or-later
// Real route methods and real source/ownership/script/decay services. This
// deliberately does not start HTTP or claim execution of retail SCR30282.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalPotionsFixture } =
  require('./fixtures/original-potions.cts') as import('./fixtures/original-potions.cts').OwnedOriginalPotionsFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalPotionContent';
    export {default as OriginalPotionInventoryProfile} from './server/authority/OriginalPotionInventoryProfile';
    export {default as AuthorityOriginalItemDecay} from './server/authority/AuthorityOriginalItemDecay';
    export {default as AuthorityCritterTerrainState} from './server/authority/AuthorityCritterTerrainState';
    export {default as AuthorityResources} from './server/authority/AuthorityResources';
    export {default as CharacterProgression} from './server/authority/CharacterProgression';
    export {default as AuthorityAi} from './server/authority/AuthorityAi';
    export {default as Manager} from './shared/entity/Manager'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as ContainerInteractions} from './server/authority/ContainerInteractions';
    export {AuthorityServer} from './server/authority/AuthorityServer';
    export {nativeItemTemplateDeclaration} from './server/authority/AuthorityNativeItemPublication';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-potion-route.ts',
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
async function fixture(options: { vetoGet?: boolean; lateFault?: boolean } = {}) {
  const source = originalPotionsFixture(api),
    content = await source.load(),
    f = await source.instantiate(content)
  f.enroll()
  const server = new api.AuthorityServer({ dataPath: path.resolve(__dirname, '../../..'), mapId: source.mapId }),
    hooks: any[] = [],
    id = content.items[0]!.id
  let decay: any
  const lifecycle = new api.AuthorityItemLifecycle({
    ownership: f.ownership,
    reviewItem: (item: any) => f.profile.reviewNativeItem(item),
    invokeHook(point: number, itemId: string, holderId: string, draft: Draft) {
      hooks.push({ point, itemId, holderId, parent: f.ownership.itemView(itemId, draft)?.parent })
      return true
    },
  })
  const scripts = await api.AuthorityScripts.load({
    map: f.map,
    player: f.player,
    dataPath: path.resolve(__dirname, '../../..'),
    descriptor: null,
    bindings: null,
    effects() {},
    items: lifecycle,
    itemObject(objectId: string, draft?: Draft) {
      const view = f.ownership.itemView(objectId, draft)
      return view
        ? {
            id: objectId,
            mapId: view.map.id,
            type: view.entity.base.type,
            prototype: view.entity.base.prototype,
            location: view.location,
          }
        : null
    },
    dispatchHostEvent(event: any, draft: Draft) {
      decay.dispatch(event, draft)
    },
    finalizeDraft(draft: Draft) {
      f.transactions.finalizeDraft(draft)
      f.ownership.prepareNativeItemDraft(draft, f.manager.entities)
      f.ownership.finalizeDraft(draft)
    },
  })
  const progression = new api.CharacterProgression(f.player),
    publishedVitals: unknown[] = [],
    emptyResources = { epoch: 1, clockMs: 0, sequence: 0, actors: [] },
    resources = new api.AuthorityResources({
      map: f.map,
      player: f.player,
      progression,
      ownedRules: null,
      assertDraft(draft: Draft) {
        scripts.engine.assertDraft(draft)
      },
      publishVitals(changes: readonly unknown[]) {
        assert.ok(publishedVitals.length + changes.length <= 16, 'bounded real postcommit vitals collector')
        publishedVitals.push(...changes)
      },
    })
  assert.equal(progression.supported, false, 'source-transfer fixture grants no authored character or combat profile')
  assert.deepEqual(resources.publicView(), emptyResources)
  decay = new api.AuthorityOriginalItemDecay({
    ownership: f.ownership,
    lifecycle,
    profile: f.profile,
    initialProcessCount: 1,
    editor: false,
    clockIdentity: 'owned-route-zero-origin',
    dateTime(draft: Draft) {
      const ms = draft.gameClockMs()
      return { days: Math.floor(ms / 86400000), milliseconds: ms % 86400000 }
    },
    assertDraft(draft: Draft) {
      scripts.engine.assertDraft(draft)
    },
  })
  const transfer = new api.AuthorityWholeItemTransfer({
    ownership: f.ownership,
    lifecycle,
    insertionHost: (itemId: string, recipient: string, draft: Draft) =>
      f.profile.nativeItemInsertionHost(itemId, recipient, draft),
    invokeHook(point: number, itemId: string, triggererId: string, extraId: string | null, draft: Draft) {
      hooks.push({ point, itemId, triggererId, extraId, parent: f.ownership.itemView(itemId, draft)?.parent })
      if (point === 21 && options.lateFault)
        draft.enlist({
          apply() {
            throw Error('late route insertion')
          },
          rollback() {},
        })
      return !(point === 4 && options.vetoGet)
    },
    stageNpcCheckWield() {
      throw Error('This owned fixture has no NPC inventory')
    },
    cancelDecay(itemId: string, draft: Draft) {
      decay.cancel(itemId, draft)
    },
    scheduleDecay(itemId: string, delay: number, draft: Draft) {
      decay.schedule(itemId, delay, draft)
    },
  })
  Object.assign(server, {
    map: f.map,
    player: f.player,
    progression,
    resources,
    ownership: f.ownership,
    potionContent: content,
    potionInventory: f.profile,
    items: lifecycle,
    nativeItemTransfers: transfer,
    itemDecay: decay,
    scripts,
    containers: new api.ContainerInteractions(f.map),
  })
  server.maps.set(f.map.id, f.map)
  const ai = new api.AuthorityAi(f.map, null)
  server.ai = ai
  server.ais.set(f.map.id, ai)
  server.critterTerrainState = new api.AuthorityCritterTerrainState({
    manager: f.manager,
    maps: server.maps,
    player: f.player,
  })
  for (const item of content.items) {
    const declaration = api.nativeItemTemplateDeclaration(item.template.sourceRaw)
    if (!server.nativeItemDefinitions.some((row: any) => row.templateHash === declaration.templateHash))
      server.nativeItemDefinitions.push(declaration)
    server.nativeFixedTemplateHashes.set(item.id, declaration.templateHash)
  }
  const initialize = scripts.engine.prepareDraft((draft: Draft) => {
    for (const item of content.items) decay.schedule(item.id, 172800000, draft)
  })
  initialize.commit()
  initialize.flushEffects()
  // The fixture's physical controlled actor reaches the first Food's cardinal
  // neighbor. No source item pose is moved to make pickup artificially pass.
  f.player.base.location.x = 11
  const command = (type: string, fields: object = {}) => ({
    id: 1,
    version: AUTHORITY_PROTOCOL_VERSION,
    actorId: '0',
    type,
    expectedRevision: server.mutationRevision,
    ...fields,
  })
  const close = f.close
  return {
    ...f,
    source,
    content,
    id,
    entity: f.entities.get(id),
    server,
    scripts,
    decay,
    hooks,
    command,
    close() {
      try {
        assert.deepEqual(resources.publicView(), emptyResources)
        assert.equal(publishedVitals.length, 0, 'item transfers emit no resource changes')
      } finally {
        resources.clear()
        scripts.dispose()
        decay.dispose()
        ai.dispose()
        server.critterTerrainState.dispose()
        close()
      }
      assert.throws(() => resources.publicView(), /resource owner ended/)
    },
  }
}
test('real route pickup hides Food publicly, cancels exact decay and returns owner-only carrying facts', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const before = f.server.getSnapshot()
  assert.deepEqual(before.resources, { epoch: 1, clockMs: 0, sequence: 0, actors: [] })
  assert.ok(before.nativePickupTargets.some((row: any) => row.id === f.id))
  assert.equal(
    before.groundItems.some((row: any) => row.id === f.id),
    false,
  )
  const ack = f.server.transferGroundItem(f.command('pickup', { targetId: f.id }))
  assert.equal(ack.ok, true, ack.message)
  assert.equal(ack.result.inventory.items.find((row: any) => row.id === f.id).type, 'Food')
  assert.equal(ack.result.inventory.items.find((row: any) => row.id === f.id).canDrop, true)
  assert.deepEqual(ack.result.inventory.items.find((row: any) => row.id === f.id).transfer, {
    profile: 'original-potion-transfer-v1',
  })
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [4, 21],
  )
  assert.deepEqual(
    f.hooks.map(row => row.parent),
    [null, f.source.actorId],
  )
  assert.deepEqual([f.entity.base.location.x, f.entity.base.location.y], [12, 10])
  assert.deepEqual([f.entity.base.offset.x, f.entity.base.offset.y], [7, -3])
  assert.equal(
    f.scripts.snapshot().engine.scheduled.some((row: any) => row.event?.holderId === f.id),
    false,
  )
  const after = f.server.getSnapshot(),
    late = f.server.getSnapshot({})
  for (const snapshot of [after, late]) {
    assert.deepEqual(snapshot.resources, { epoch: 1, clockMs: 0, sequence: 0, actors: [] })
    assert.equal(
      snapshot.nativePickupTargets.some((row: any) => row.id === f.id),
      false,
    )
    assert.equal(
      snapshot.nativeItems.objects.some((row: any) => row.id === f.id && row.state === 'ground'),
      false,
    )
  }
  assert.equal(Object.hasOwn(after.actors[0].lastCommand.result, 'inventory'), false)
  assert.equal(JSON.stringify(after).includes('counters'), false)
  assert.equal(JSON.stringify(after).includes('original-potion-transfer-v1'), false)
})
test('held native drop runs Remove28 old-parent prefix, zeroes offsets and schedules a new two-day event', async t => {
  const f = await fixture()
  t.after(() => f.close())
  assert.equal(f.server.transferGroundItem(f.command('pickup', { targetId: f.id })).ok, true)
  const ack = f.server.transferGroundItem(f.command('drop', { itemId: f.id }))
  assert.equal(ack.ok, true, ack.message)
  assert.equal(ack.result.ground.id, f.id)
  assert.equal(f.entity.item.parent, null)
  assert.deepEqual([f.entity.base.location.x, f.entity.base.location.y], [11, 10])
  assert.deepEqual([f.entity.base.offset.x, f.entity.base.offset.y], [0, 0])
  assert.equal(f.hooks.at(-1).point, 28)
  assert.equal(f.hooks.at(-1).parent, f.source.actorId)
  assert.deepEqual(
    f.scripts
      .snapshot()
      .engine.scheduled.filter((row: any) => row.event?.holderId === f.id)
      .map((row: any) => ({ dueMs: row.dueMs, event: row.event })),
    [
      {
        dueMs: 172800000,
        event: { kind: 'original-item-decay', nativeType: 25, holderId: f.id, scheduledAtSeconds: 0 },
      },
    ],
  )
  assert.ok(f.server.getSnapshot().nativePickupTargets.some((row: any) => row.id === f.id))
})
test('real container put and take preserve source Food type, reciprocal lists and held native pose', async t => {
  const f = await fixture()
  t.after(() => f.close())
  assert.equal(f.server.transferGroundItem(f.command('pickup', { targetId: f.id })).ok, true)
  f.player.base.location.x = 10
  const put = f.server.transferItem(f.command('put', { itemId: f.id, targetId: f.container.sourcePath }))
  assert.equal(put.ok, true, put.message)
  assert.equal(f.entity.item.parent, f.container.sourcePath)
  assert.equal(put.result.itemId, f.id)
  assert.equal(put.result.targetId, f.container.sourcePath)
  assert.equal(put.result.items.find((row: any) => row.id === f.id).type, 'Food')
  const stored = put.result.items.find((row: any) => row.id === f.id)
  assert.deepEqual(stored.transfer, { profile: 'original-potion-transfer-v1' })
  assert.equal(Object.hasOwn(stored, 'canDrop'), false)
  assert.equal(Object.hasOwn(stored, 'use'), false)
  const take = f.server.transferItem(f.command('take', { itemId: f.id, targetId: f.container.sourcePath }))
  assert.equal(take.ok, true, take.message)
  assert.equal(f.entity.item.parent, f.source.actorId)
  assert.equal(take.result.itemId, f.id)
  assert.equal(take.result.targetId, f.container.sourcePath)
  assert.deepEqual(take.result.inventory.items.find((row: any) => row.id === f.id).transfer, {
    profile: 'original-potion-transfer-v1',
  })
  assert.equal(take.result.inventory.items.find((row: any) => row.id === f.id).canDrop, true)
  assert.deepEqual([f.entity.base.location.x, f.entity.base.location.y], [12, 10])
  assert.deepEqual([f.entity.base.offset.x, f.entity.base.offset.y], [7, -3])
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [4, 21, 32, 28, 21, 32, 28, 21],
  )
  assert.equal(
    f.scripts.snapshot().engine.scheduled.some((row: any) => row.event?.holderId === f.id),
    false,
  )
})
test('stale revision and range rejection precede source hooks, and Get4 veto keeps ground state and timer', async t => {
  const f = await fixture({ vetoGet: true })
  t.after(() => f.close())
  const ownership = f.ownership.checkpointStates(),
    queue = f.scripts.snapshot().engine
  assert.equal(
    f.server.transferGroundItem(f.command('pickup', { targetId: f.id, expectedRevision: 99 })).code,
    'STALE_REVISION',
  )
  f.player.base.location.x = 1
  assert.equal(f.server.transferGroundItem(f.command('pickup', { targetId: f.id })).code, 'OUT_OF_RANGE')
  assert.deepEqual(f.hooks, [])
  f.player.base.location.x = 11
  assert.equal(f.server.transferGroundItem(f.command('pickup', { targetId: f.id })).code, 'TRANSFER_REJECTED')
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [4],
  )
  assert.deepEqual(f.ownership.checkpointStates(), ownership)
  assert.deepEqual(f.scripts.snapshot().engine, queue)
})
test('late genuine participant failure rewinds pickup, inventory, decay cancellation and revision', async t => {
  const f = await fixture({ lateFault: true })
  t.after(() => f.close())
  const ownership = f.ownership.checkpointStates(),
    queue = f.scripts.snapshot().engine,
    count = f.decay.snapshot()
  const ack = f.server.transferGroundItem(f.command('pickup', { targetId: f.id }))
  assert.equal(ack.ok, false)
  assert.equal(ack.code, 'TRANSFER_FAULT')
  assert.match(ack.message, /late route insertion/)
  assert.equal(f.server.revision, 0)
  assert.deepEqual(f.ownership.checkpointStates(), ownership)
  assert.deepEqual(f.scripts.snapshot().engine, queue)
  assert.deepEqual(f.decay.snapshot(), count)
  f.profile.assertCurrent(f.id)
  assert.ok(f.server.getSnapshot().nativePickupTargets.some((row: any) => row.id === f.id))
})
test('failure after irreversible publication reports committed transfer and never resurrects the ground item', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.server.io = {
    sockets: { sockets: new Map() },
    to() {
      return {
        emit() {
          throw Error('owner delivery failed')
        },
      }
    },
  }
  const ack = f.server.transferGroundItem(f.command('pickup', { targetId: f.id }))
  assert.equal(ack.ok, false)
  assert.equal(ack.code, 'TRANSFER_COMMITTED')
  assert.equal(f.entity.item.parent, f.source.actorId)
  assert.equal(f.ownership.isDestroyed(f.id), false)
  assert.equal(
    f.scripts.snapshot().engine.scheduled.some((row: any) => row.event?.holderId === f.id),
    false,
  )
})
