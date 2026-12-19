// SPDX-License-Identifier: GPL-3.0-or-later
// Real ClientEngine request/receipt paths with owned files and a bounded canvas
// double. Native canvas/DOM presentation is verified separately in Electron.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, after, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const { ownedWrittenFixture } =
  require('./fixtures/written-reader.cts') as import('./fixtures/written-reader.cts').OwnedWrittenFixtures
let api: any, previousDocument: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..'),
    result = await build({
      stdin: {
        contents:
          "export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol';export {default as ClientEngine} from './client/ClientEngine';export {default as Manager} from './shared/entity/Manager';export * from './shared/written/OriginalWrittenAssets';export * from './server/authority/OriginalWrittenReading'",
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
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(result.outputFiles[0]!.text, mod.filename)
  api = mod.exports
  previousDocument = (globalThis as any).document
  ;(globalThis as any).document = {
    createElement(name: string) {
      assert.equal(name, 'canvas')
      let pixels: Uint8ClampedArray
      return {
        width: 0,
        height: 0,
        getContext() {
          return {
            createImageData(w: number, h: number) {
              return { data: new Uint8ClampedArray(w * h * 4) }
            },
            putImageData(image: any) {
              pixels = image.data
            },
          }
        },
        toDataURL() {
          return 'data:image/png;base64,' + crypto.createHash('sha256').update(pixels).digest('base64')
        },
      }
    },
  }
})
after(() => {
  ;(globalThis as any).document = previousDocument
})
const deferred = <T extends unknown = any>() => {
  let resolve!: (v: T) => void
  const promise = new Promise<T>(yes => (resolve = yes))
  return { promise, resolve }
}
const job = () => new Promise<void>(resolve => setImmediate(resolve))
const item = () => ({
  id: 'book',
  slot: 0,
  label: 'Owned book',
  type: 'Written',
  prototypeId: 14090,
  weight: 1,
  transfer: { profile: 'original-item-transfer-v1' },
  use: { profile: 'original-written-use-v1', targetIds: ['0'] },
})
const inventory = () => ({
  ownerId: '16086.json',
  items: [item()],
  useTargets: [{ id: '0', label: 'You' }],
  carrying: { supported: true, weight: 1, capacity: 100, encumbrance: 'none' },
})
const document = () =>
  api.readOriginalWritten(
    new Map([
      [1000, '37l ' + 'AAAA '.repeat(350)],
      [1001, '37l AAAA'],
    ]),
    'book',
    1000,
  )
async function fixture(t: import('node:test').TestContext, withImages = false) {
  const files = ownedWrittenFixture()
  let declaration: any = files.declaration
  if (withImages) {
    const image = files.art(668, 400, 1)
    files.files.set('owned/image.ART', image)
    const mes = Buffer.concat([files.files.get('owned/interface.mes')!, Buffer.from('\n{788}{ownedImage.ART}\n')])
    files.files.set('owned/interface.mes', mes)
    declaration = {
      ...declaration,
      version: 2,
      interfaceMes: { path: 'owned/interface.mes', sha256: files.hash(mes) },
      images: [
        { id: 788, sourceEntry: 'art/interface/ownedImage.ART', path: 'owned/image.ART', sha256: files.hash(image) },
      ],
    }
  }
  const captured = await api.loadOriginalWrittenAssets(declaration, files.reader),
    identity = captured.identity
  captured.dispose()
  const events = new EventEmitter(),
    reads: string[] = [],
    game: any = {
      events,
      options: { headless: true, standaloneMode: true },
      assetLoader: {
        async loadJsonFile(p: string) {
          assert.equal(p, 'rules/OriginalWrittenAssets.json')
          return structuredClone(declaration)
        },
        async loadFile(p: string) {
          reads.push(p)
          return files.reader.readBytes(p)
        },
      },
    },
    manager = new api.Manager(game)
  const player = await manager.newEntity('0', {})
  player.sourcePath = '16086.json'
  const map = { id: 'Owned room' },
    world = { entityManager: manager }
  game.world = world
  player.map = map
  const client = Object.create(api.ClientEngine.prototype),
    calls: any[] = [],
    updates: any[] = []
  Object.assign(client, {
    gameEngine: game,
    world,
    map,
    player,
    ready: true,
    stopped: false,
    mapGeneration: 0,
    inventoryEpoch: 0,
    ownershipRevision: 0,
    scriptEpoch: 1,
    itemUseRequest: null,
    transferRequest: null,
    inventoryRequest: null,
    mapLoading: false,
    mapActivationPending: false,
    newspaperReading: null,
    writtenReading: null,
    authorityState: {
      mapId: map.id,
      mapEpoch: 1,
      scriptEpoch: 1,
      revision: 4,
      mutationRevision: 4,
      actors: [{ id: '0', location: [1, 1] }],
    },
    invalidateConversation() {},
    clearContainerInspection() {},
  })
  client.inventoryState = client.readPrivateInventory(inventory(), 4)
  const completed = (doc: any = document(), defaultAction = 'run') => ({
    id: client.authority.nextId,
    actorId: '0',
    status: 'completed',
    revision: client.authorityState.revision + 1,
    result: {
      kind: 'use-item',
      itemId: 'book',
      targetId: '0',
      defaultAction,
      document: doc,
      assetsIdentity: identity,
      inventory: inventory(),
    },
  })
  let implementation: () => Promise<any> = async () => completed(),
    refetches = 0
  client.authority = {
    nextId: 11,
    useItem(...args: any[]) {
      calls.push(args)
      return implementation()
    },
    async inventory() {
      refetches++
      return {
        status: 'completed',
        revision: client.authorityState.revision,
        result: { kind: 'inventory', ...inventory() },
      }
    },
  }
  events.on('Player:WrittenUpdated', (r: any) => updates.push(r))
  t.after(() => {
    client.revokeItemUse('owned teardown')
    client.clearWrittenAssets()
    client.stopped = true
    for (const e of [...manager.entities.values()]) manager.removeEntity(e)
    events.removeAllListeners()
  })
  return {
    client,
    game,
    manager,
    player,
    files,
    identity,
    calls,
    updates,
    reads,
    completed,
    setUse(fn: typeof implementation) {
      implementation = fn
    },
    get refetches() {
      return refetches
    },
  }
}
test('written private ACK opens original bitmap pages and turning pages never sends another Use', async t => {
  const f = await fixture(t),
    ack = deferred()
  f.setUse(() => ack.promise)
  const pending = f.client.useInventoryItem('book', '0')
  assert.equal(f.client.writtenReading, null)
  assert.equal(f.reads.length, 0)
  ack.resolve(f.completed())
  await pending
  const first = f.client.writtenReading
  assert.ok(first.pages > 1)
  assert.equal(first.page, 0)
  assert.match(first.src, /^data:image\/png;base64,/)
  assert.equal(f.updates.length, 1)
  f.client.turnWrittenPage(1)
  assert.equal(f.client.writtenReading.page, 1)
  assert.notEqual(f.client.writtenReading.src, first.src)
  f.client.turnWrittenPage(-1)
  assert.equal(f.client.writtenReading.page, 0)
  assert.equal(f.client.writtenReading.src, first.src)
  assert.equal(f.calls.length, 1)
  assert.equal(f.client.authorityState.actors[0].location[0], 1)
})
test('SkipDefault does not load art or open a written window', async t => {
  const f = await fixture(t)
  f.setUse(async () => f.completed(null, 'skip'))
  await f.client.useInventoryItem('book', '0')
  assert.equal(f.client.writtenReading, null)
  assert.equal(f.reads.length, 0)
  assert.equal(f.calls.length, 1)
})
test('malformed documents, skipped documents and mismatched local art identities cannot open a reader', async t => {
  for (const kind of ['document', 'skip', 'assets', 'missing-assets'] as const) {
    const f = await fixture(t),
      r = f.completed()
    if (kind === 'document')
      r.result.document = {
        ...r.result.document,
        columns: [{ ...r.result.document.columns[0], width: 1 }, r.result.document.columns[1]],
      }
    if (kind === 'skip') r.result.defaultAction = 'skip'
    if (kind === 'assets') r.result.assetsIdentity = '0'.repeat(64)
    if (kind === 'missing-assets') delete (r.result as any).assetsIdentity
    f.setUse(async () => r)
    await assert.rejects(f.client.useInventoryItem('book', '0'))
    assert.equal(f.client.writtenReading, null)
    assert.equal(f.refetches, 1)
  }
})
test('a delayed written ACK is refused after the script epoch changes', async t => {
  const f = await fixture(t),
    ack = deferred()
  f.setUse(() => ack.promise)
  const pending = f.client.useInventoryItem('book', '0')
  f.client.authorityState.scriptEpoch = 2
  f.client.revokeItemUse('written world was superseded')
  ack.resolve(f.completed())
  await assert.rejects(pending, /superseded/)
  assert.equal(f.client.writtenReading, null)
  assert.equal(f.reads.length, 0)
})
test('pending local art loads are disposed and never publish after world cancellation', async t => {
  const f = await fixture(t),
    bytes = deferred(),
    entered = deferred()
  const original = f.game.assetLoader.loadFile
  f.game.assetLoader.loadFile = async (p: string) => {
    if (p === 'owned/interface.mes') {
      entered.resolve(undefined)
      return bytes.promise
    }
    return original(p)
  }
  const pending = f.client.useInventoryItem('book', '0')
  await entered.promise
  const loading = f.client.writtenAssetLoad
  f.client.authorityState.scriptEpoch = 2
  f.client.revokeItemUse('written world was superseded')
  f.client.clearWrittenAssets()
  bytes.resolve(Buffer.from(f.files.files.get('owned/interface.mes')!))
  await assert.rejects(pending, /superseded/)
  const assets = await loading
  await job()
  assert.throws(() => api.assertOriginalWrittenAssets(assets), /disposed/)
  assert.equal(f.client.writtenReading, null)
  assert.equal(f.updates.filter(Boolean).length, 0)
})
test('page controls close stale readers when their epoch or actual player allocation changes', async t => {
  for (const kind of ['epoch', 'allocation'] as const) {
    const f = await fixture(t)
    await f.client.useInventoryItem('book', '0')
    if (kind === 'epoch') f.client.authorityState.mapEpoch = 2
    else f.manager.removeEntity(f.player)
    f.client.turnWrittenPage(1)
    assert.equal(f.client.writtenReading, null)
    assert.equal(f.updates.at(-1), null)
    assert.equal(f.calls.length, 1)
  }
})
test('native Written toggling closes an existing newspaper window before a later read opens a book', async t => {
  const f = await fixture(t)
  f.client.newspaperReading = { itemId: 'owned-old-paper' }
  await f.client.useInventoryItem('book', '0')
  assert.equal(f.client.newspaperReading, null)
  assert.equal(f.client.writtenReading, null)
  f.client.authorityState.revision = 5
  f.client.authorityState.mutationRevision = 5
  f.client.authority.nextId = 12
  await f.client.useInventoryItem('book', '0')
  assert.ok(f.client.writtenReading)
  f.client.closeWritten()
  assert.equal(f.client.writtenReading, null)
})

const scripted = (f: any, doc: any = document(), sequence = 1) => ({
  version: api.AUTHORITY_PROTOCOL_VERSION,
  epoch: 1,
  sequence,
  revision: 4,
  type: 'written',
  targetId: '0',
  mapId: 'Owned room',
  mapEpoch: 1,
  assetsIdentity: f.identity,
  document: doc,
})
test('manual Use accepts its no-document ACK and presents the separate private script book with expertise', async t => {
  const f = await fixture(t),
    manual = {
      ...item(),
      type: 'Generic',
      prototypeId: 15208,
      use: { profile: 'original-manual-use-v1', targetIds: ['0'] },
    },
    state = {
      ...inventory(),
      items: [manual],
      expertise: { profile: 'original-expertise-v1', values: [0, 8, 0, 0, 0, 0, 0, 0] },
    }
  f.client.inventoryState = f.client.readPrivateInventory(state, 4)
  f.setUse(async () => {
    f.client.receiveScriptPresentation(scripted(f))
    return {
      id: f.client.authority.nextId,
      actorId: '0',
      status: 'completed',
      revision: 5,
      result: { kind: 'use-item', itemId: 'book', targetId: '0', defaultAction: 'run', inventory: state },
    }
  })
  await f.client.useInventoryItem('book', '0')
  await f.client.writtenVisualReady
  assert.equal(f.client.writtenReading.document.kind, 'book')
  assert.equal(f.client.writtenReading.itemId, null)
  assert.equal(f.updates.filter(Boolean).length, 1)
  assert.deepEqual(f.client.inventoryState.expertise.values, [0, 8, 0, 0, 0, 0, 0, 0])
  assert.equal(f.calls.length, 1)
  assert.equal(f.refetches, 0)
})
test('manual SkipDefault retains script presentation while an invented document ACK is refused', async t => {
  for (const malformed of [false, true]) {
    const f = await fixture(t),
      manual = {
        ...item(),
        type: 'Generic',
        prototypeId: 15208,
        use: { profile: 'original-manual-use-v1', targetIds: ['0'] },
      },
      state = { ...inventory(), items: [manual] }
    f.client.inventoryState = f.client.readPrivateInventory(state, 4)
    f.setUse(async () => ({
      id: f.client.authority.nextId,
      actorId: '0',
      status: 'completed',
      revision: 5,
      result: {
        kind: 'use-item',
        itemId: 'book',
        targetId: '0',
        defaultAction: 'skip',
        inventory: state,
        ...(malformed ? { document: null } : {}),
      },
    }))
    if (malformed) {
      await assert.rejects(f.client.useInventoryItem('book', '0'))
      assert.equal(f.refetches, 1)
    } else {
      f.client.receiveScriptPresentation(scripted(f))
      await f.client.useInventoryItem('book', '0')
      await f.client.writtenVisualReady
      assert.equal(f.client.writtenReading.document.kind, 'book')
    }
  }
})
test('direct book, plaque and image events open local readers without an item Use or inventory request', async t => {
  const f = await fixture(t, true)
  f.client.receiveScriptPresentation(scripted(f, { profile: 'original-written-image-v1', kind: 'image', imageId: 788 }))
  await f.client.writtenVisualReady
  assert.equal(f.client.writtenReading.document.kind, 'image')
  assert.equal(f.client.writtenReading.itemId, null)
  assert.equal(f.client.writtenReading.pages, 1)
  f.client.receiveScriptPresentation(scripted(f, document(), 2))
  await f.client.writtenVisualReady
  assert.equal(f.client.writtenReading, null)
  f.client.receiveScriptPresentation(
    scripted(f, api.readOriginalWritten(new Map([[1020, '28l Owned plaque.']]), 'plaque', 1020), 3),
  )
  await f.client.writtenVisualReady
  assert.equal(f.client.writtenReading.document.kind, 'plaque')
  assert.equal(f.calls.length, 0)
  assert.equal(f.refetches, 0)
})
test('direct requests preserve native toggle order while the first art load is delayed', async t => {
  const f = await fixture(t),
    bytes = deferred(),
    entered = deferred(),
    original = f.game.assetLoader.loadFile
  f.game.assetLoader.loadFile = async (p: string) => {
    if (p === 'owned/interface.mes') {
      entered.resolve(undefined)
      return bytes.promise
    }
    return original(p)
  }
  f.client.receiveScriptPresentation(scripted(f))
  await entered.promise
  f.client.receiveScriptPresentation(scripted(f, document(), 2))
  const done = f.client.writtenVisualReady
  bytes.resolve(Buffer.from(f.files.files.get('owned/interface.mes')!))
  await done
  assert.equal(f.client.writtenReading, null)
  assert.equal(f.updates.filter(Boolean).length, 1)
  assert.equal(f.updates.at(-1), null)
  assert.equal(f.calls.length, 0)
})
test('direct script request and held-item default use share the same ordered reader toggle', async t => {
  const f = await fixture(t),
    ack = deferred()
  f.setUse(() => ack.promise)
  const used = f.client.useInventoryItem('book', '0')
  f.client.receiveScriptPresentation(scripted(f))
  ack.resolve(f.completed())
  await used
  await f.client.writtenVisualReady
  assert.equal(f.client.writtenReading, null)
  assert.equal(f.updates.filter(Boolean).length, 1)
  assert.equal(f.calls.length, 1)
})
test('direct late art loads cannot publish into a changed epoch, authority or player allocation', async t => {
  for (const kind of ['epoch', 'authority', 'allocation'] as const) {
    const f = await fixture(t),
      bytes = deferred(),
      entered = deferred(),
      original = f.game.assetLoader.loadFile
    f.game.assetLoader.loadFile = async (p: string) => {
      if (p === 'owned/interface.mes') {
        entered.resolve(undefined)
        return bytes.promise
      }
      return original(p)
    }
    f.client.receiveScriptPresentation(scripted(f))
    const pending = f.client.writtenVisualReady
    await entered.promise
    if (kind === 'epoch') {
      f.client.scriptEpoch = 2
      f.client.authorityState.scriptEpoch = 2
      f.client.clearWrittenAssets()
    }
    if (kind === 'authority') f.client.authority = { ...f.client.authority }
    if (kind === 'allocation') f.manager.removeEntity(f.player)
    bytes.resolve(Buffer.from(f.files.files.get('owned/interface.mes')!))
    await pending
    assert.equal(f.client.writtenReading, null)
    assert.equal(f.updates.filter(Boolean).length, 0)
  }
})
test('direct art mismatch is observable and stale map events load no assets', async t => {
  const f = await fixture(t),
    errors: Error[] = []
  f.client.events.on('Game:Error', (e: Error) => errors.push(e))
  f.client.receiveScriptPresentation({ ...scripted(f), mapEpoch: 2 })
  assert.equal(f.reads.length, 0)
  f.client.receiveScriptPresentation({ ...scripted(f), assetsIdentity: '0'.repeat(64) })
  await assert.rejects(f.client.writtenVisualReady, /art differs/)
  await job()
  assert.equal(errors.length, 1)
  assert.equal(f.client.writtenReading, null)
  assert.equal(f.calls.length, 0)
})
test('direct private documents cannot name another recipient or carry arbitrary loader paths', async t => {
  const f = await fixture(t)
  assert.throws(() => f.client.receiveScriptPresentation({ ...scripted(f), targetId: 'other' }), /another player/)
  assert.throws(
    () =>
      f.client.receiveScriptPresentation({
        ...scripted(f),
        document: { profile: 'original-written-image-v1', kind: 'image', imageId: 788, url: 'outside' },
      }),
    /Invalid authoritative/,
  )
  assert.equal(f.reads.length, 0)
  assert.equal(f.client.writtenReading, null)
})

test('held Written default may present a declared native image without inventing an item identity', async t => {
  const f = await fixture(t, true)
  f.setUse(async () => f.completed({ profile: 'original-written-image-v1', kind: 'image', imageId: 788 }))
  await f.client.useInventoryItem('book', '0')
  assert.equal(f.client.writtenReading.document.kind, 'image')
  assert.equal(f.client.writtenReading.itemId, 'book')
  assert.equal(f.client.writtenReading.pages, 1)
  f.client.turnWrittenPage(1)
  assert.equal(f.client.writtenReading.page, 0)
  assert.equal(f.calls.length, 1)
})
