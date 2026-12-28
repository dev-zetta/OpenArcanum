// SPDX-License-Identifier: GPL-3.0-or-later
// Optional actual Source singleton checkpoint acceptance. The ONE setup birth
// uses the genuine installed item-birth API in a real ScriptEngine draft/common
// Server finalizer. Every later transfer and Save/Load is an owner RPC. This is
// trusted host setup, without ownership injection or campaign-acquisition proof.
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
  selected = process.env.OPENARCANUM_SOURCE_ORDINARY_GROUND === '1',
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
    process.env.OPENARCANUM_SOURCE_ORDINARY_GROUND === undefined || selected,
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
    sha256: '4133fab1fd1ee50c1a6489b818392ebeaa0baaad2aee06ff66e426790d2ce506',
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
          "export {default as ItemBirths} from './server/authority/AuthorityItemBirths'",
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

test('actual Source ordinary singleton checkpoints restore pile, ground and PC-held states through same and fresh servers', {
  skip: !selected,
  timeout: 600000,
}, async t => {
  await census()
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'source-ordinary-singleton-')),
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
    const ack = await lane.command('move', { target, runRequested: false })
    assert.equal(ack.ok, true, ack.message)
    assert.equal(ack.status, 'accepted')
    assert.equal(scalar(view()).pose.animation.mode, 'walk')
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
    assert.equal(server.scripts.clockMs, saved.clockMs)
    assert.deepEqual(
      await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES),
      saved.bytes,
      'Load does not rewrite file bytes',
    )
    assert.equal(own(view()).lastCommand.id, ack.id)
    assert.equal(own(view()).lastCommand.type, 'load')
    publicGold(view())
  }
  let ordinaryId = '',
    pileId = '',
    incomingId = ''
  const referenceKeys = new Map<string, string>()
  const ids = () => new Set([ordinaryId, pileId, incomingId].filter(Boolean))
  const ordinaryPrivate = (row: any) => {
    assert.equal(row?.id, ordinaryId)
    assert.equal(row.type, 'Food')
    assert.equal(row.prototypeId, 10077)
    assert.equal(row.transfer?.profile, 'original-item-transfer-v1')
    return row
  }
  const ordinaryTarget = (snapshot: any) => {
    const target = (snapshot.nativePickupTargets ?? []).find((row: any) => row.id === ordinaryId)
    assert.equal(!!target, true, 'only an explicit current public capability grants ordinary pickup')
    assert.equal(target.type, 'Food')
    assert.equal(target.prototypeId, 10077)
    assert.equal(target.profile, 'original-item-transfer-v1')
    const object = snapshot.nativeItems.objects.find((row: any) => row.id === ordinaryId)
    assert.equal(object?.state, 'ground')
    assert.equal(object.prototypeId, 10077)
    assert.deepEqual(target.location, object.location)
    const template = snapshot.nativeItems.templates.find((row: any) => row.templateHash === object.templateHash)
    assert.deepEqual(Object.keys(template.document).sort(), ['Base', 'Visual'])
    assert.equal(Object.hasOwn(object, 'item'), false)
    assert.equal(Object.hasOwn(object, 'quantity'), false)
    return target
  }
  const privateRows = async (lane: any) => {
    const holding = await inventory(lane)
    return holding.items
  }
  const inspectPile = async (lane: any, id = pileId) => {
    const visible = view().containers.find((row: any) => row.id === id)
    assert.equal(visible?.usable, true, 'the actual born pile must have a current public Container action')
    const ack = await lane.command('inspect', { targetId: id })
    assert.equal(ack.ok, true, ack.message)
    return ack.result.items
  }
  const verifyState = async (lanes: any, state: 'pile' | 'ground' | 'held') => {
    const point = scalar(view()).location,
      entity = server.ownership.itemView(ordinaryId)?.entity
    assert.equal(!!entity, true)
    assert.equal(entity.base.type, 'Food')
    assert.equal(entity.base.prototype, 10077)
    const member = server.itemBirths.sourceMember(entity)
    assert.equal(member?.active, true)
    assert.equal(member.declaration.id, ordinaryId)
    assert.equal(member.declaration.basicPrototypeId, 10057)
    member.assertCurrent()
    const handle = server.liveReferences.handleFor(entity),
      row = handle && server.liveReferences.allocationRow(handle)
    assert.equal(!!row && row.actor === entity, true, 'the exact ordinary allocation has a current genuine Reference')
    assert.equal(row.row.prototypeId, 10077)
    if (referenceKeys.size)
      assert.equal(row.row.key, referenceKeys.get(ordinaryId), 'ordinary Reference lineage key survives save/restore')
    const loaded = server.sourceGroundOrder
      .queryLoaded({ mapId: MAP, location: point }, 0x7fe0, 3)
      .some((entry: any) => server.liveReferences.allocationRow(entry)?.actor === entity)
    assert.equal(loaded, state === 'ground', 'ground loaded-link state is independent of retained allocation identity')
    const holding = await privateRows(lanes.owner),
      held = holding.find((entry: any) => entry.id === ordinaryId)
    if (state === 'held') {
      ordinaryPrivate(held)
      assert.equal(held.canDrop, true)
      assert.equal(server.ownership.itemView(ordinaryId).parent, server.player.sourcePath)
    } else assert.equal(held === undefined, true, 'ordinary item is absent from PC private inventory')
    if (state === 'pile') {
      const contents = await inspectPile(lanes.owner)
      assert.equal(contents.length, 2)
      ordinaryPrivate(contents.find((entry: any) => entry.id === ordinaryId))
      const gold = contents.find((entry: any) => entry.id === incomingId)
      assert.equal(gold?.type, 'Gold')
      assert.equal(gold.quantity, 7)
      assert.equal(server.ownership.itemView(ordinaryId).parent, pileId)
      assert.equal(server.ownership.nativeContainerState(pileId).destroyed, false)
      assert.equal(
        (view().nativePickupTargets ?? []).some((entry: any) => entry.id === ordinaryId),
        false,
      )
    } else {
      assert.equal(server.ownership.nativeContainerState(pileId).destroyed, true)
      assert.equal(
        view().containers.some((entry: any) => entry.id === pileId),
        false,
      )
      if (state === 'ground') {
        ordinaryTarget(view())
        assert.equal(server.ownership.itemView(ordinaryId).parent, null)
        assert.deepEqual([entity.base.offset.x, entity.base.offset.y], [0, 0])
      } else
        assert.equal(
          (view().nativePickupTargets ?? []).some((entry: any) => entry.id === ordinaryId),
          false,
        )
    }
    // The observer receives only public projection; private inspection/inventory
    // remain owner-only, including after a restore recreates the source rows.
    assert.equal((await lanes.observer.command('inventory')).code, 'FORBIDDEN')
    assert.equal((await lanes.observer.command('inspect', { targetId: pileId })).code, 'FORBIDDEN')
    publicGold(view())
  }
  const takeGold = async (lanes: any, id = pileId) => {
    const contents = await inspectPile(lanes.owner, id),
      row = contents.find((entry: any) => entry.type === 'Gold')
    assert.equal(!!row, true)
    const ack = await lanes.owner.command('take', { targetId: id, itemId: row.id, expectedRevision: view().revision })
    const result = outcome(ack, 'pickup')
    assert.equal(result.sourceId, row.id)
    assert.equal(result.quantity, row.quantity)
    heldOutcome(result, ack.result.inventory)
    assert.equal(server.ownership.itemView(ordinaryId).parent, null)
    assert.equal(server.ownership.nativeContainerState(id).destroyed, true)
    ordinaryTarget(view())
    return ack
  }
  const pickupOrdinary = async (lanes: any) => {
    const target = ordinaryTarget(view()),
      denied = await lanes.observer.command('pickup', { targetId: ordinaryId, expectedRevision: view().revision })
    assert.equal(denied.code, 'FORBIDDEN')
    const ack = await lanes.owner.command('pickup', { targetId: target.id, expectedRevision: view().revision })
    assert.equal(ack.ok, true, ack.message)
    assert.equal(ack.status, 'completed')
    assert.equal(ack.result.kind, 'pickup')
    assert.equal(ack.result.targetId, ordinaryId)
    ordinaryPrivate(ack.result.inventory.items.find((entry: any) => entry.id === ordinaryId))
    assert.equal(server.ownership.itemView(ordinaryId).parent, server.player.sourcePath)
    return ack
  }
  const dropOrdinary = async (lanes: any) => {
    const row = ordinaryPrivate((await privateRows(lanes.owner)).find((entry: any) => entry.id === ordinaryId))
    assert.equal(row.canDrop, true)
    const ack = await lanes.owner.command('drop', { itemId: ordinaryId, expectedRevision: view().revision })
    assert.equal(ack.ok, true, ack.message)
    assert.equal(ack.status, 'completed')
    assert.equal(ack.result.kind, 'drop')
    assert.equal(ack.result.itemId, ordinaryId)
    assert.equal(
      ack.result.inventory.items.some((entry: any) => entry.id === ordinaryId),
      false,
    )
    ordinaryTarget(view())
    return ack
  }
  const proof = (document: any) => {
    const selected = ids(),
      selectedKeys = new Set(referenceKeys.values()),
      references = document.objectReferences.rows.filter((row: any) => selectedKeys.has(row.key))
    assert.equal(
      references.length,
      3,
      'ordinary, incoming Gold and retained pile all persist their Reference identities',
    )
    const keys = new Set(references.map((row: any) => row.key))
    const ground = document.sourceGroundOrder,
      lights = document.objectLights
    assert.equal(!!ground && !!lights, true)
    const lightOwners = lights.owners.filter((row: any) => selected.has(row.sourcePath))
    assert.equal(lightOwners.length, 3, 'derived Light owns the same three canonical allocations')
    return {
      actor: document.actor,
      pcMotion: document.originalPcMotion,
      ownership: {
        owners: document.ownership.owners.filter((row: any) => row.id === pileId || row.id === '16086.json'),
        items: document.ownership.items.filter((row: any) => selected.has(row.id)),
        destroyed: document.ownership.destroyed.filter((row: any) => selected.has(row.id)),
        nativeOwners: document.ownership.nativeOwners.filter((row: any) => row.id === pileId),
      },
      items: document.originalItems.births.filter((row: any) => row.id === ordinaryId),
      containers: document.originalContainers.births.filter((row: any) => row.id === pileId),
      currency: {
        quantities: document.currency.quantities,
        caches: document.currency.caches,
        births: document.currency.births.filter((row: any) => row.id === incomingId),
      },
      scripts: {
        clockMs: document.scripts.engine.clockMs,
        rng: document.scripts.engine.rng,
        randomProfile: document.scripts.engine.randomProfile,
        nextCall: document.scripts.engine.nextCall,
        scheduled: document.scripts.engine.scheduled,
      },
      decay: document.originalItemDecay,
      references,
      ground: {
        rows: ground.rows.filter((row: any) => keys.has(row.key)),
        loaded: ground.loaded.filter((row: any) => row.keys.some((key: string) => keys.has(key))),
        find: ground.find.filter((row: any) => row.keys.some((key: string) => keys.has(key))),
      },
      lights: { clockMs: lights.clockMs, owners: lightOwners },
    }
  }
  const saveImage = async (lanes: any, name: 'pile' | 'ground' | 'held') => {
    const saved = await save(lanes.owner),
      filename = path.join(directory, name + '.json')
    await fs.copyFile(checkpointPath, filename)
    assert.deepEqual(await bounded(filename, api.MAX_CHECKPOINT_BYTES), saved.bytes)
    const image = {
      filename,
      name,
      bytes: saved.bytes.length,
      sha256: hash(saved.bytes),
      pose: saved.pose,
      inventory: saved.inventory,
      clockMs: saved.document.scripts.engine.clockMs,
      proof: proof(saved.document),
    }
    const timers = saved.document.scripts.engine.scheduled.filter(
      (row: any) => row.event?.kind === 'original-item-decay' && row.event.holderId === ordinaryId,
    )
    if (name === 'ground')
      assert.equal(timers.length, 1, 'full singleton redrop persists the reached ordinary decay event')
    if (name === 'held') assert.equal(timers.length, 0, 'native PC insertion cancels ordinary ground decay')
    t.diagnostic(
      'saved singleton ' +
        JSON.stringify({
          name,
          ordinaryId,
          pileId,
          incomingId,
          bytes: saved.bytes.length,
          sha256: hash(saved.bytes),
          clockMs: saved.document.scripts.engine.clockMs,
          rng: saved.document.scripts.engine.rng,
          ordinaryTimers: timers.length,
        }),
    )
    return image
  }
  const loadImage = async (lanes: any, image: any) => {
    if (!view().pause.paused) await pause(lanes.owner)
    // Selecting an earlier unmodified PRIVATE save file is fixture I/O, not a
    // rewritten checkpoint document or an injected ownership/world candidate.
    const bytes = await bounded(image.filename, api.MAX_CHECKPOINT_BYTES)
    assert.equal(bytes.length, image.bytes)
    assert.equal(hash(bytes), image.sha256)
    await fs.copyFile(image.filename, checkpointPath)
    await load(lanes.owner, { ...image, bytes })
    assert.deepEqual(proof(server.createCheckpoint()), image.proof)
    // Load restores a paused world. Inspect is an active interaction, so resume
    // through its real owner RPC before checking the restored private pile.
    await resume(lanes.owner)
    await verifyState(lanes, image.name)
    const observed = await waitLatest(
      lanes.observer,
      (snapshot: any) =>
        snapshot.scriptEpoch === view().scriptEpoch && own(snapshot).lastCommand?.id === own(view()).lastCommand?.id,
    )
    publicGold(observed)
    assert.equal(
      observed.nativeItems.objects.some((row: any) => row.id === ordinaryId && Object.hasOwn(row, 'Item')),
      false,
    )
  }
  let lanes = await start()
  const initial = await inventory(lanes.owner),
    initialGold = goldRows(initial)
  assert.equal(initialGold.length, 1)
  assert.equal(initialGold[0].quantity >= 8, true)
  {
    const beforeRegistry = server.world.entityManager.entities,
      point = scalar(view()).location
    // The only trusted setup operation. Genuine API/source/terrain admission,
    // leases, ownership, scripts, References, Ground and Light are prepared by the
    // installed Server common finalizer; no transaction participant is substituted.
    const setup = server.scripts.engine.prepareDraft(
      (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
        ordinaryId = api.ItemBirths.prototype.create.call(server.itemBirths, 10057, MAP, [...point], draft)
      },
    )
    assert.equal(server.world.entityManager.entities === beforeRegistry, true)
    assert.equal(server.world.entityManager.entities.has(ordinaryId), false)
    setup.commit()
    setup.flushEffects()
    assert.deepEqual(setup.publicationErrors, [])
    server.publish()
    ordinaryTarget(view())
    const member = server.itemBirths.sourceMember(server.ownership.itemView(ordinaryId).entity)
    assert.equal(member.template.fields.NAME, 3600)
    assert.equal(member.template.fields.ITEM_MAGIC_WEIGHT_ADJ, 0)
    assert.equal(member.template.fields.SCRIPTS_IDX, null)
    member.assertCurrent()
  }
  const dropped = await drop(lanes.owner, initialGold[0], 7)
  incomingId = dropped.result.droppedId
  pileId = server.ownership.itemView(ordinaryId).parent
  assert.equal(typeof pileId, 'string')
  assert.equal(pileId !== server.player.sourcePath, true)
  // Reference keys are opaque lineage digests, not public/source item IDs.
  // Capture their genuine allocation join once, then use the saved keys for
  // selected JSON comparisons through every same/fresh restoration.
  for (const id of ids()) {
    const entity = server.ownership.itemView(id)?.entity ?? server.ownership.inventoryOwnerRecord(id)?.entity,
      handle = entity && server.liveReferences.handleFor(entity),
      member = handle && server.liveReferences.allocationRow(handle)
    assert.equal(!!member && member.actor === entity, true)
    referenceKeys.set(id, member.row.key)
  }
  assert.equal(referenceKeys.size, 3)
  await verifyState(lanes, 'pile')
  const pileImage = await saveImage(lanes, 'pile')
  await resume(lanes.owner)
  await takeGold(lanes)
  await verifyState(lanes, 'ground')
  const groundImage = await saveImage(lanes, 'ground')
  await resume(lanes.owner)
  await pickupOrdinary(lanes)
  await verifyState(lanes, 'held')
  const heldImage = await saveImage(lanes, 'held')
  await resume(lanes.owner)
  await dropOrdinary(lanes)
  await moveOne(lanes.owner)
  // Same-world restore of each actually saved ownership/loaded-link branch.
  for (const image of [pileImage, groundImage, heldImage]) {
    await loadImage(lanes, image)
    if (image.name === 'pile') await takeGold(lanes)
    else if (image.name === 'ground') await pickupOrdinary(lanes)
    else await dropOrdinary(lanes)
  }
  await stop()
  // Each image starts in a genuinely fresh world, with no prior ordinary/pile
  // allocation. Restore must reconstruct the saved births before timers/refs.
  for (const image of [pileImage, groundImage, heldImage]) {
    lanes = await start()
    assert.equal(server.ownership.itemView(ordinaryId) === null, true, 'fresh host has no ordinary item record')
    assert.equal(
      server.world.entityManager.entities.has(ordinaryId),
      false,
      'fresh host has no previous ordinary allocation',
    )
    await loadImage(lanes, image)
    if (image.name === 'pile') await takeGold(lanes)
    else if (image.name === 'ground') {
      await pickupOrdinary(lanes)
      await dropOrdinary(lanes)
    } else {
      await dropOrdinary(lanes)
      const holding = goldRows(await inventory(lanes.owner))[0],
        again = await drop(lanes.owner, holding, 1),
        newPile = server.ownership.itemView(ordinaryId).parent
      assert.equal(typeof newPile, 'string')
      assert.equal(newPile !== pileId, true)
      assert.equal(again.result.droppedId !== incomingId, true)
      await takeGold(lanes, newPile)
    }
    const moved = await moveOne(lanes.owner),
      command = own(view()).lastCommand.id
    await waitLatest(
      lanes.observer,
      (snapshot: any) =>
        same(scalar(snapshot).location, moved) &&
        own(snapshot).lastCommand?.id === command &&
        own(snapshot).lastCommand.status === 'completed',
    )
    t.diagnostic(
      'fresh singleton restored ' +
        JSON.stringify({ name: image.name, ordinaryId, pileId, scriptEpoch: view().scriptEpoch, location: moved }),
    )
    await stop()
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(transportFaults, [])
})
export type {}
