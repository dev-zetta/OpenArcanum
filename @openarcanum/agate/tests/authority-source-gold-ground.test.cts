// SPDX-License-Identifier: GPL-3.0-or-later
// Optional actual derived Source Gold ground acceptance. Real owner/observer RPCs,
// original Container3043 content and canonical commits; no world/ownership injection.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { existsSync } = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-gold-ground-attempt3'),
  dataPath = path.join(stage, 'data'),
  MAP = 'Arcanum1-024-fixed',
  selected = process.env.OPENARCANUM_SOURCE_GOLD_GROUND === '1',
  rulePath = path.join(dataPath, 'rules/OriginalPcMotion.json'),
  ruleSha = '613fd10c0a819b4224dffedd05be8d3f691698f32a67747e9d1c70b40ded5a37'
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex'),
  same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1],
  immediate = () => new Promise<void>(resolve => setImmediate(resolve))
let api: any,
  clips: any,
  expectedFiles: readonly { path: string; bytes: number; sha256: string }[] = [],
  protectedSaves: readonly { path: string; bytes: number; sha256: string }[] = []
async function bounded(file: string, maximum: number): Promise<Buffer> {
  const h = await fs.open(file, 'r')
  try {
    const before = await h.stat()
    assert.equal(before.isFile(), true)
    assert.equal(before.size <= maximum, true)
    const bytes = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < bytes.length) {
      const r = await h.read(bytes, count, bytes.length - count, count)
      if (!r.bytesRead) break
      count += r.bytesRead
    }
    assert.equal(count, before.size)
    for (const now of [await h.stat(), await fs.stat(file)])
      assert.deepEqual(
        [now.dev, now.ino, now.size, now.mtimeMs, now.ctimeMs],
        [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
      )
    return bytes.subarray(0, count)
  } finally {
    await h.close()
  }
}
before(async () => {
  assert.equal(
    process.env.OPENARCANUM_SOURCE_GOLD_GROUND === undefined || selected,
    true,
    'route opt-in must be exactly1',
  )
  if (!selected) return
  assert.equal(existsSync(stage), true, 'explicit actual route requires private Source7')
  assert.equal(await fs.realpath(stage), stage)
  const raw = await bounded(path.join(stage, 'staging-report.json'), 6 * 1024 * 1024)
  assert.equal(raw.length, 5728218)
  assert.equal(hash(raw), '2bf4a2bdf0a7e453f446d2b4a4ad03a654738a2e93d5c10674b4a7013fc228df')
  const report = JSON.parse(raw.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.sourceOnly, report.runtimeVerified, report.dataPath],
    ['openarcanum-source-gold-ground-staging', 3, true, true, false, dataPath],
  )
  assert.deepEqual(
    [report.files.length, report.baseFiles, report.addedFiles, report.basePreserved, report.changedFiles],
    [27140, 27131, 9, false, 2],
  )
  assert.deepEqual(report.basePreservedExcept, [
    'rules/OriginalItemBirthTerrain.json',
    'rules/OriginalObjectLights.json',
  ])
  assert.deepEqual(report.parentReport, {
    path: 'local-data/workshops/source-gold-ground-attempt2/staging-report.json',
    bytes: 5727266,
    sha256: '2d52735fe887abaae81644285e63fbc03f62b525c51b39bd49881176e56d4825',
  })
  assert.equal(report.terrainChange.sectors, 13)
  assert.deepEqual(report.terrainChange.after, {
    path: 'rules/OriginalItemBirthTerrain.json',
    bytes: 7178,
    sha256: '3dd74bd72d73014950c758f2439c6c0a9abd1f00f9b38328ff2d787628e8c74d',
  })
  assert.equal(report.objectLightChange.prototypeId, 3043)
  assert.deepEqual(report.objectLightChange.after, {
    path: 'rules/OriginalObjectLights.json',
    bytes: 60188,
    sha256: 'b35f9f699f170a38ed8f6d8026236f15a9c71c9e5718dc75e7fcd1fb4349319a',
  })
  assert.equal(report.copyMethod, 'cp -a --reflink=always; independent regular files')
  assert.deepEqual(report.baseReport, {
    path: 'local-data/workshops/source-salve-17190-attempt7/staging-report.json',
    bytes: 5753420,
    sha256: '4133fab1fd1ee50c1a6489b818392ebeaa0baaad2aee06ff65e426790d2ce506',
  })
  assert.deepEqual(report.overlay, {
    path: 'local-data/research/source-pc-gold-ground-2026-10-20/container-source-overlay-attempt1/overlay-manifest.json',
    bytes: 10098,
    sha256: '0ba795ba7530a298be431c547ef4d19ed2be361c0f3824b5ead5f09473a52c56',
  })
  expectedFiles = report.files
  assert.equal(Array.isArray(report.protectedPublicSaves), true)
  assert.equal(report.protectedPublicSaves.length, 8)
  protectedSaves = report.protectedPublicSaves
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer} from './server/authority/AuthorityServer'",
          "export {AUTHORITY_PROTOCOL_VERSION as PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
          "export {readGoldGroundTransferOutcome} from './shared/network/GoldGroundTransfer'",
          "export {MAX_CHECKPOINT_BYTES} from './server/authority/CheckpointStore'",
          "export {readAuthorityResourceRevision} from './server/authority/AuthorityResources'",
          "export {default as Location} from './shared/Location'",
          "export {readActorSourcePose} from './client/ClientNpcTypes'",
          "export {parseArt} from '@openarcanum/original-formats/art/BinaryArt'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
  const ruleRaw = await bounded(rulePath, 65536)
  assert.equal(ruleRaw.length, 9173)
  assert.equal(hash(ruleRaw), ruleSha)
  const rule = JSON.parse(ruleRaw.toString('utf8'))
  assert.equal(rule.profile, 'selected-source-pc16086-walk-run-content-v1')
  clips = {}
  for (const [gait, name, fps] of [
    ['walk', 'hmmuwxab.ART', 17],
    ['run', 'hmmuwxag.ART', 20],
  ] as const) {
    const source = rule.clips[gait].source
    assert.equal(source.path, 'source/OriginalPcMotion/' + name)
    const bytes = await bounded(path.join(dataPath, source.path), 256 * 1024)
    assert.equal(hash(bytes), source.sha256)
    const parsed = api.parseArt(bytes, source.sourceEntry)
    assert.deepEqual(
      [parsed.header.fps, parsed.storedRotations, parsed.header.framesPerRotation, parsed.header.actionFrame],
      [fps, 8, 10, 9],
    )
    clips[gait] = {
      rawFps: fps,
      motions: Array.from({ length: 8 }, (_, rotation) =>
        parsed.frames
          .filter((frame: any) => frame.rotation === rotation)
          .map((frame: any) => [frame.motion.x, frame.motion.y]),
      ),
    }
  }
})
function own(view: any): any {
  const actor = view.actors.find((row: any) => row.id === '0')
  assert.equal(!!actor, true)
  assert.equal(actor.movement, null)
  return actor
}
function scalar(view: any): any {
  const actor = own(view),
    pose = api.readActorSourcePose(actor)
  assert.equal(!!pose, true)
  return { location: [...actor.location], pose }
}
function stepAllowed(map: any, from: readonly number[], to: readonly number[]): boolean {
  const dx = to[0] - from[0],
    dy = to[1] - from[1]
  if (Math.max(Math.abs(dx), Math.abs(dy)) !== 1 || map.isTileBlocked(to[0], to[1])) return false
  return !dx || !dy || (!map.isTileBlocked(from[0] + dx, from[1]) && !map.isTileBlocked(from[0], from[1] + dy))
}
async function census(): Promise<void> {
  const actual: string[] = [],
    queue = ['']
  for (let i = 0; i < queue.length; i++)
    for (const entry of await fs.readdir(path.join(dataPath, queue[i]!), { withFileTypes: true })) {
      const name = queue[i] ? queue[i] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false, 'source census rejects symbolic links')
      if (entry.isDirectory()) queue.push(name)
      else {
        assert.equal(entry.isFile(), true)
        actual.push(name)
      }
      assert.equal(actual.length + queue.length <= 40000, true, 'bounded source membership census')
    }
  const wanted = expectedFiles.map(row => row.path).sort()
  actual.sort()
  assert.equal(actual.length, wanted.length, 'complete Source7 membership count is immutable')
  for (let i = 0; i < actual.length; i++) assert.equal(actual[i], wanted[i], 'immutable Source7 member ' + i)
  for (const row of expectedFiles) {
    assert.equal(
      path.posix.normalize(row.path) === row.path && !row.path.startsWith('/') && !row.path.split('/').includes('..'),
      true,
    )
    const raw = await bounded(path.join(dataPath, row.path), 40 * 1024 * 1024)
    assert.equal(raw.length, row.bytes, 'source bytes ' + row.path)
    assert.equal(hash(raw), row.sha256, 'source SHA ' + row.path)
  }
  for (const row of protectedSaves) {
    const raw = await bounded(path.join(root, row.path), 32 * 1024 * 1024)
    assert.equal(raw.length, row.bytes)
    assert.equal(hash(raw), row.sha256)
  }
}

test('actual derived Source Gold ground RPCs merge, form junk piles, and restore held and ground checkpoints in the same and a fresh server', {
  skip: !selected,
  timeout: 300000,
}, async t => {
  await census()
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'source-gold-ground-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    errors: string[] = [],
    transportFaults: string[] = [],
    originalError = console.error,
    sockets: import('socket.io-client').Socket[] = []
  let server: any = null
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(v => (v instanceof Error ? v.message : typeof v === 'string' ? v : '[nontext error]'))
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(originalError, console, values)
  }
  const stop = async () => {
    for (const socket of sockets.splice(0)) socket.disconnect()
    if (!server) return
    await server.stop()
    assert.equal(server.timer, null)
    assert.equal(server.httpServer?.listening ?? false, false)
    assert.equal(server.sourceSpellWorld, null)
    assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    server = null
  }
  t.after(async () => {
    try {
      await stop()
      await census()
      assert.deepEqual(errors, [])
      assert.deepEqual(transportFaults, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const view = () => {
    const value = server.getSnapshot()
    assert.equal(server.stopped, false)
    assert.equal(value.checkpoint.supported, true)
    return value
  }
  const publicGold = (snapshot: any) => {
    for (const object of snapshot.nativeItems.objects.filter((row: any) => row.prototypeId === 9076)) {
      assert.equal(Object.hasOwn(object, 'quantity'), false)
      assert.equal(Object.hasOwn(object, 'gold'), false)
    }
    for (const template of snapshot.nativeItems.templates.filter((row: any) => row.prototypeId === 9076))
      assert.deepEqual(Object.keys(template.document).sort(), ['Base', 'Visual'])
    for (const target of snapshot.nativePickupTargets ?? [])
      if (target.type === 'Gold') {
        assert.equal(target.prototypeId, 9076)
        assert.equal(Object.hasOwn(target, 'quantity'), false)
      }
    for (const row of snapshot.nativeContainers.objects) {
      assert.equal(Object.hasOwn(row, 'inventory'), false)
      assert.equal(Object.hasOwn(row, 'items'), false)
    }
  }
  const waitLatest = async (lane: any, predicate: (snapshot: any) => boolean) => {
    for (let n = 0; n < 200; n++) {
      const snapshot = lane.latest()
      if (snapshot && predicate(snapshot)) return snapshot
      await immediate()
    }
    assert.fail('bounded observer publication did not arrive')
  }
  const start = async () => {
    server = api.createAuthorityServer({
      dataPath,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath,
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    })
    const connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
    const connect = async (token: string) => {
      const socket = io(connection.url, {
        auth: { version: api.PROTOCOL_VERSION, token },
        autoConnect: false,
        reconnection: false,
        forceNew: true,
        transports: ['websocket'],
        timeout: 5000,
      })
      sockets.push(socket)
      let latest: any = null
      socket.on('authority:snapshot', (snapshot: any) => {
        try {
          assert.equal(snapshot.version, api.PROTOCOL_VERSION)
          scalar(snapshot)
          publicGold(snapshot)
          latest = snapshot
        } catch (error) {
          if (transportFaults.length < 8)
            transportFaults.push(error instanceof Error ? error.message : 'Gold snapshot failed')
        }
      })
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      latest = joined.snapshot
      publicGold(latest)
      let id = joined.nextCommandId ?? 1
      return {
        latest: () => latest,
        command: async (type: string, fields: Record<string, unknown> = {}) =>
          socket.timeout(20000).emitWithAck('authority:command', {
            version: api.PROTOCOL_VERSION,
            id: id++,
            actorId: '0',
            type,
            ...fields,
            ...(view().travel ? { mapEpoch: view().mapEpoch } : {}),
          }),
      }
    }
    return { owner: await connect(connection.ownerToken), observer: await connect(connection.observerToken) }
  }
  const pump = async () => {
    server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt + 250))
    await immediate()
    assert.equal(server.stopped, false)
    assert.deepEqual(errors, [])
  }
  const finish = async (id: number) => {
    for (let n = 0; server.movement && n < 40; n++) await pump()
    assert.equal(server.movement, null, 'bounded actual native route must finish')
    const completed = own(view()).lastCommand
    assert.equal(completed.id, id)
    assert.equal(completed.status, 'completed', String(completed.code ?? ''))
    const pose = scalar(view())
    assert.equal(pose.pose.animation, null)
    assert.deepEqual(pose.pose.screenOffset, [0, 0])
    return pose
  }
  const inventory = async (lane: any) => {
    const result = await lane.command('inventory')
    assert.equal(result.ok, true, result.message)
    return result.result
  }
  const inventoryRows = (value: any) =>
    value.items
      .map((row: any) => ({ id: row.id, type: row.type, quantity: row.quantity }))
      .sort((a: any, b: any) => a.id.localeCompare(b.id))
  const goldRows = (value: any) => {
    const rows = value.items.filter((row: any) => row.type === 'Gold')
    for (const row of rows) {
      assert.equal(row.prototypeId, 9076)
      assert.equal(Number.isInteger(row.quantity) && row.quantity > 0 && row.quantity <= 0x7fffffff, true)
    }
    return rows
  }
  const total = (value: any) => goldRows(value).reduce((sum: number, row: any) => sum + row.quantity, 0)
  const outcome = (ack: any, action: 'drop' | 'pickup') => {
    assert.equal(ack.ok, true, ack.message)
    assert.equal(ack.status, 'completed')
    return api.readGoldGroundTransferOutcome(ack.result.gold, action)
  }
  const heldOutcome = (result: any, holding: any) => {
    const positive = goldRows(holding)
    if (result.heldId === undefined)
      assert.equal(positive.length, 0, 'absent heldId has no final positive private Gold row')
    else
      assert.equal(
        positive.some((row: any) => row.id === result.heldId),
        true,
        'heldId joins an actual final positive private row',
      )
  }
  const drop = async (lane: any, item: any, quantity?: number) => {
    const ack = await lane.command('drop', {
        itemId: item.id,
        expectedRevision: view().revision,
        ...(quantity === undefined ? {} : { quantity }),
      }),
      result = outcome(ack, 'drop')
    assert.equal(result.sourceId, item.id)
    assert.equal(result.quantity, quantity ?? item.quantity)
    assert.notEqual(result.droppedId, item.id)
    heldOutcome(result, ack.result.inventory)
    publicGold(view())
    return { ack, result }
  }
  const moveOne = async (lane: any) => {
    const from = scalar(view()).location,
      candidates = [
        [from[0], from[1] - 1],
        [from[0] - 1, from[1]],
        [from[0], from[1] + 1],
        [from[0] + 1, from[1]],
      ],
      target = candidates.find(point => stepAllowed(server.map, from, point))
    assert.equal(!!target, true, 'actual loaded cardinal neighbor must be walkable')
    const ack = await lane.command('move', { target, runRequested: true })
    assert.equal(ack.ok, true, ack.message)
    assert.equal(ack.status, 'accepted')
    assert.equal(scalar(view()).pose.animation.mode, 'run')
    const arrived = await finish(ack.id)
    assert.deepEqual(arrived.location, target)
    return target!
  }
  const pause = async (lane: any) => {
    const ack = await lane.command('pause')
    assert.equal(ack.ok, true, ack.message)
    assert.equal(view().pause.paused, true)
  }
  const resume = async (lane: any) => {
    const ack = await lane.command('resume')
    assert.equal(ack.ok, true, ack.message)
    assert.equal(view().pause.paused, false)
  }
  const save = async (lane: any) => {
    await pause(lane)
    const ack = await lane.command('save')
    assert.equal(ack.ok, true, ack.message)
    const bytes = await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES),
      document = JSON.parse(bytes.toString('utf8'))
    // No exported checkpoint-version constant exists in the current host.
    assert.equal(document.version, 71)
    assert.equal(document.originalPcMotion.version, 1)
    assert.deepEqual(document.actor.location, scalar(view()).location)
    return { bytes, document, pose: scalar(view()), inventory: inventoryRows(await inventory(lane)) }
  }
  const load = async (lane: any, saved: any) => {
    const epoch = Number(api.readAuthorityResourceRevision(server.resources).split('/')[0]),
      script = view().scriptEpoch,
      ack = await lane.command('load')
    assert.equal(ack.ok, true, ack.message + '; ' + JSON.stringify(server.checkpointFailure))
    assert.deepEqual(scalar(view()), saved.pose)
    assert.deepEqual(inventoryRows(await inventory(lane)), saved.inventory)
    assert.equal(Number(api.readAuthorityResourceRevision(server.resources).split('/')[0]), epoch + 1)
    assert.equal(view().scriptEpoch, script + 1)
    assert.equal(view().pause.paused, true)
    assert.equal(server.scripts.clockMs, saved.document.scripts.engine.clockMs)
    assert.deepEqual(
      await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES),
      saved.bytes,
      'Load does not rewrite file bytes',
    )
    assert.equal(own(view()).lastCommand.id, ack.id)
    assert.equal(own(view()).lastCommand.type, 'load')
    publicGold(view())
  }
  // Only public ground targets or genuine public Container actions can be used.
  // Inspect selects CURRENT positive private Gold rows, never a born ID assumed
  // to survive the native pile/merge/Destroy2 chain.
  const recover = async (lanes: any, wanted: number, expectFirstMerge?: boolean) => {
    let first = true,
      transfers = 0
    for (; transfers < 8 && total(await inventory(lanes.owner)) < wanted; transfers++) {
      const snapshot = view(),
        point = scalar(snapshot).location,
        target = (snapshot.nativePickupTargets ?? []).find(
          (row: any) => row.type === 'Gold' && same(row.location, point),
        )
      if (target) {
        const ack = await lanes.owner.command('pickup', { targetId: target.id, expectedRevision: view().revision }),
          result = outcome(ack, 'pickup')
        assert.equal(result.sourceId, target.id)
        heldOutcome(result, ack.result.inventory)
        if (first && expectFirstMerge !== undefined) assert.equal(result.merged, expectFirstMerge)
      } else {
        const candidates = snapshot.containers.filter((row: any) => row.usable && same(row.location, point))
        assert.equal(candidates.length <= 16, true)
        let selectedContainer: any = null,
          item: any = null
        for (const candidate of candidates) {
          const inspected = await lanes.owner.command('inspect', { targetId: candidate.id })
          assert.equal(inspected.ok, true, inspected.message)
          const actual = goldRows(inspected.result)[0]
          if (actual) {
            selectedContainer = candidate
            item = actual
            break
          }
        }
        assert.equal(
          !!selectedContainer && !!item,
          true,
          'a current public ground Gold target or inspectable pile must contain the actual positive Gold',
        )
        const denied = await lanes.observer.command('inspect', { targetId: selectedContainer.id })
        assert.equal(denied.code, 'FORBIDDEN')
        const taken = await lanes.owner.command('take', {
          targetId: selectedContainer.id,
          itemId: item.id,
          expectedRevision: view().revision,
        })
        assert.equal(taken.ok, true, taken.message)
        assert.equal(taken.status, 'completed')
        const result = api.readGoldGroundTransferOutcome(taken.result.gold, 'pickup')
        assert.equal(result.sourceId, item.id)
        assert.equal(result.quantity, item.quantity)
        heldOutcome(result, taken.result.inventory)
        if (first && expectFirstMerge !== undefined) assert.equal(result.merged, expectFirstMerge)
      }
      first = false
      publicGold(view())
    }
    const held = await inventory(lanes.owner)
    assert.equal(total(held), wanted)
    assert.equal(transfers > 0, true)
    return goldRows(held)
  }
  const first = await start(),
    origin = scalar(view()),
    initial = await inventory(first.owner),
    initialGold = goldRows(initial)
  assert.equal(initialGold.length, 1, 'actual source startup has one positive held Gold pile')
  const original = initialGold[0],
    amount = original.quantity
  assert.equal(amount >= 8 && amount < 0x7fffffff, true)
  assert.equal(
    original.canDrop,
    true,
    JSON.stringify({
      sourceHistory: !!server.sourceHistory,
      groundOrder: !!server.sourceGroundOrder,
      queries: !!server.draftGroundQueries,
      containerInventory: !!server.nativeContainerInventory,
      containers: !!server.containerBirths,
      gold: !!server.gold,
      transfers: !!server.nativeItemTransfers,
      decay: !!server.itemDecay,
      terrain: !!server.itemBirthTerrains,
      host: !!server.goldGroundTransfers,
      parent: server.ownership.itemView(original.id)?.parent,
      actor: server.player.sourcePath,
      active: server.gold?.isActive(original.id),
      selected: server.gold?.recipientPile(server.player.sourcePath)?.id,
    }),
  )
  assert.equal(
    (await first.observer.command('drop', { itemId: original.id, quantity: 1, expectedRevision: view().revision }))
      .code,
    'FORBIDDEN',
  )
  assert.equal((await first.observer.command('inventory')).code, 'FORBIDDEN')
  const beforeRefusal = inventoryRows(await inventory(first.owner)),
    beforePose = scalar(view()),
    stale = view().revision + 1
  assert.equal(
    (await first.owner.command('drop', { itemId: original.id, quantity: 1, expectedRevision: stale })).code,
    'STALE_REVISION',
  )
  const excess = await first.owner.command('drop', {
    itemId: original.id,
    quantity: amount + 1,
    expectedRevision: view().revision,
  })
  assert.equal(excess.ok, false, 'a quantity greater than the current selected pile is refused')
  assert.equal(excess.code, 'INVALID_QUANTITY')
  assert.deepEqual(inventoryRows(await inventory(first.owner)), beforeRefusal)
  assert.deepEqual(scalar(view()), beforePose)
  const partial = await drop(first.owner, original, 3)
  assert.equal(partial.result.heldId, original.id)
  assert.equal(total(partial.ack.result.inventory), amount - 3)
  const merged = await recover(first, amount, true)
  assert.equal(
    merged.some((row: any) => row.id === original.id),
    true,
  )
  // Two successive genuine drops require the full native nonempty Ground host.
  const one = await drop(first.owner, goldRows(await inventory(first.owner))[0], 1)
  const two = await drop(first.owner, goldRows(await inventory(first.owner))[0], 2)
  assert.notEqual(one.result.droppedId, two.result.droppedId)
  const pileSnapshot = view(),
    point = scalar(pileSnapshot).location,
    pile = pileSnapshot.nativeContainers.objects.find(
      (row: any) => row.prototypeId === 3043 && row.state === 'visible' && same(row.location, point),
    )
  assert.equal(!!pile, true, 'successive real drops form or reuse the native junk pile at the actual tile')
  assert.equal(
    pileSnapshot.containers.some((row: any) => row.id === pile.id && row.usable),
    true,
    'born pile has its actual public Container action',
  )
  const contents = await first.owner.command('inspect', { targetId: pile.id })
  assert.equal(contents.ok, true, contents.message)
  assert.equal(total(contents.result), 3, 'actual private pile Gold combines both selected quantities')
  assert.equal((await first.observer.command('inspect', { targetId: pile.id })).code, 'FORBIDDEN')
  await recover(first, amount, true)
  let heldSave: any = await save(first.owner)
  assert.equal(
    heldSave.inventory.some((row: any) => row.type === 'Gold'),
    true,
  )
  await resume(first.owner)
  await moveOne(first.owner)
  await pause(first.owner)
  await load(first.owner, heldSave)
  heldSave = null
  await resume(first.owner)
  const fullSource = goldRows(await inventory(first.owner))[0],
    whole = await drop(first.owner, fullSource)
  assert.equal(whole.result.quantity, amount)
  assert.equal(total(whole.ack.result.inventory), 0)
  const groundSave = await save(first.owner)
  assert.equal(
    groundSave.inventory.some((row: any) => row.type === 'Gold'),
    false,
  )
  assert.equal(
    groundSave.document.currency.births.some((row: any) => row.id === whole.result.droppedId),
    true,
  )
  await resume(first.owner)
  const returned = await recover(first, amount, false)
  assert.equal(
    returned.every((row: any) => row.id !== fullSource.id),
    true,
    'whole drop returns the actual new held allocation',
  )
  await moveOne(first.owner)
  await pause(first.owner)
  await load(first.owner, groundSave)
  assert.equal(
    total(await inventory(first.owner)),
    0,
    'same-server Load restores ground ownership, not merely quantity',
  )
  await resume(first.owner)
  await recover(first, amount, false)
  await moveOne(first.owner)
  t.diagnostic(
    'same-server derived Source Gold ' +
      JSON.stringify({
        initial: original.id,
        partialBorn: partial.result.droppedId,
        pile: pile.id,
        wholeBorn: whole.result.droppedId,
        amount,
        scriptEpoch: view().scriptEpoch,
        at: scalar(view()).location,
      }),
  )
  await stop()
  const fresh = await start()
  assert.deepEqual(scalar(view()).location, origin.location)
  await pause(fresh.owner)
  await load(fresh.owner, groundSave)
  assert.equal(total(await inventory(fresh.owner)), 0)
  await resume(fresh.owner)
  const freshHolding = await recover(fresh, amount, false)
  assert.equal(
    freshHolding.every((row: any) => row.id !== fullSource.id),
    true,
  )
  const moved = await moveOne(fresh.owner),
    finalCommand = own(view()).lastCommand.id,
    observed = await waitLatest(
      fresh.observer,
      (snapshot: any) =>
        same(scalar(snapshot).location, moved) &&
        own(snapshot).lastCommand?.id === finalCommand &&
        own(snapshot).lastCommand.status === 'completed',
    )
  assert.deepEqual(scalar(observed).location, moved)
  publicGold(observed)
  t.diagnostic(
    'fresh-server derived Source Gold ' +
      JSON.stringify({
        restoredBorn: whole.result.droppedId,
        amount,
        scriptEpoch: view().scriptEpoch,
        completedAt: moved,
      }),
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(transportFaults, [])
})
export type {}
