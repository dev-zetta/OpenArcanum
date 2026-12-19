// SPDX-License-Identifier: GPL-3.0-or-later
// Optional actual retail source service checks. Direct trusted-host dispatch is
// diagnostic only; it does not admit the encounter, scheduled heartbeat or Kill.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-actor-metadata-attempt1'),
  dataPath = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_ACTOR_METADATA === '1',
  MAP = 'Arcanum1-024-fixed',
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json'
let api: any, report: any
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function bounded(file: string, maximum = 40 * 1024 * 1024): Promise<Buffer> {
  const handle = await fs.open(file, 'r')
  try {
    const before = await handle.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    const bytes = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < bytes.length) {
      const read = await handle.read(bytes, count, bytes.length - count, count)
      if (!read.bytesRead) break
      count += read.bytesRead
    }
    assert.equal(count, before.size)
    for (const after of [await handle.stat(), await fs.stat(file)])
      assert.deepEqual(
        [after.dev, after.ino, after.size, after.mtimeMs, after.ctimeMs],
        [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
      )
    return bytes.subarray(0, count)
  } finally {
    await handle.close()
  }
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_ACTOR_METADATA === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  const bytes = await bounded(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024)
  assert.equal(bytes.length, 7314980)
  assert.equal(hash(bytes), '2ab86b2d9264d994f2b8184c67fdeba1b1beccacfec1660e750a52a722a5cabe')
  report = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.dataPath, report.baseFiles],
    ['openarcanum-source-actor-metadata-staging', 1, true, dataPath, 27141],
  )
  assert.equal(report.actorMetadata.npcIds.length, 3)
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
        resolveDir: root,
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function census() {
  const files: string[] = [],
    queue = ['']
  for (let index = 0; index < queue.length; index++)
    for (const entry of await fs.readdir(path.join(dataPath, queue[index]!), { withFileTypes: true })) {
      const relative = queue[index] ? queue[index] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false)
      if (entry.isDirectory()) queue.push(relative)
      else {
        assert.equal(entry.isFile(), true)
        files.push(relative)
      }
      assert.equal(files.length + queue.length < 40000, true)
    }
  assert.deepEqual(files.sort(), report.files.map((row: any) => row.path).sort())
  for (const row of report.files) {
    const bytes = await bounded(path.join(dataPath, row.path))
    assert.equal(bytes.length, row.bytes, row.path)
    assert.equal(hash(bytes), row.sha256, row.path)
  }
  for (const row of report.protectedPublicSaves) {
    const bytes = await bounded(path.join(root, row.path))
    assert.equal(bytes.length, row.bytes)
    assert.equal(hash(bytes), row.sha256)
  }
}
test('source reputation, original heartbeat branches and standpoint checkpoint transactions use actual retained actors', {
  skip: !selected,
  timeout: 600000,
}, async t => {
  await census()
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-actor-metadata-')),
    errors: string[] = [],
    consoleError = console.error
  let server: any = null
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(value =>
            value instanceof Error ? value.message : typeof value === 'string' ? value : '[nontext error]',
          )
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(consoleError, console, values)
  }
  const stop = async () => {
    if (!server) return
    await server.stop()
    assert.equal(server.timer, null)
    assert.equal(server.httpServer?.listening ?? false, false)
    assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    assert.equal(server.originalActorMetadata, null)
    assert.equal(server.originalNearbyActors, null)
    server = null
  }
  t.after(async () => {
    try {
      await stop()
      await census()
      assert.deepEqual(errors, [])
    } finally {
      console.error = consoleError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const start = async () => {
    server = api.createAuthorityServer({
      dataPath,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath: path.join(directory, 'checkpoint.json'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    })
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    assert.equal(server.setPaused({ id: 1, type: 'pause', actorId: '0' }).ok, true)
    assert.equal(server.paused, true)
  }
  const publish = (tx: any) => {
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
  }
  const metadata = () => server.originalActorMetadata.snapshot()
  const entity = (id: string) => {
    const matches = [...server.world.entityManager.entities.values()].filter((actor: any) => actor.sourcePath === id)
    assert.equal(matches.length, 1, 'one actual allocation for source path ' + id)
    return matches[0] as any
  }
  const points = (id: string) => {
    const actor = entity(id)
    return [
      [actor.npc.standpointDay.x, actor.npc.standpointDay.y],
      [actor.npc.standpointNight.x, actor.npc.standpointNight.y],
    ]
  }
  const invoke = (draft: any, id: string, scriptId: string, slot: number, entryLine = 0) => {
    const attachmentId = id + '#' + slot,
      binding = draft.attachmentBinding(attachmentId)
    assert.equal(binding.scriptId, scriptId)
    return draft.invoke({
      scriptId,
      attachmentId,
      attachmentPoint: slot,
      entryLine,
      attacheeId: id,
      triggererId: id,
      playerId: '0',
    })
  }
  await start()
  const before = metadata(),
    locations = report.actorMetadata.npcIds.map((id: string) => [id, ...points(id)])
  assert.equal(before.standpoints.length, 3)
  // Original2774 reaches reputation1050=false, then leaves the heartbeat intact.
  const heartbeat = server.scripts.engine.prepareDraft((draft: any) => {
    assert.equal(server.scripts.engine.host.actorMetadata.hasReputation('0', 1050, draft), false)
    for (const id of report.actorMetadata.npcIds) assert.equal(invoke(draft, id, 'arcanum:2774', 19), true)
  })
  publish(heartbeat)
  assert.deepEqual(metadata(), before)
  const scriptsBefore = server.scripts.snapshot()
  for (const id of report.actorMetadata.npcIds)
    assert.equal(server.scripts.engine.peekBinding(id + '#19').scriptId, 'arcanum:2774')
  // Actual removal branch, deliberately undone before publication. It is not
  // a permanent source-rule change or a heartbeat compatibility workaround.
  const remove = server.scripts.engine.prepareDraft((draft: any) => {
    draft.setSharedFlag('arcanum', 2640, 1)
    for (const id of report.actorMetadata.npcIds) {
      assert.equal(invoke(draft, id, 'arcanum:2774', 19), true)
      assert.equal(draft.attachmentBinding(id + '#19'), null)
    }
  })
  remove.commit()
  remove.rollback()
  assert.deepEqual(server.scripts.snapshot(), scriptsBefore)
  // The real departure stages its two standpoint writes, then faults at the
  // still-unadmitted native Run goal. Earlier source cells must not leak.
  assert.throws(
    () => server.scripts.engine.prepareDraft((draft: any) => invoke(draft, LUKAN, 'arcanum:1041', 9, 3)),
    /Script operation actionRunTo is not implemented \(arcanum:1041:7 actionRunTo\)/,
  )
  assert.deepEqual(metadata(), before)
  assert.deepEqual(
    report.actorMetadata.npcIds.map((id: string) => [id, ...points(id)]),
    locations,
  )
  const dayCell = entity(LUKAN).npc.standpointDay,
    nightCell = entity(LUKAN).npc.standpointNight
  publish(
    server.scripts.engine.prepareDraft((draft: any) => {
      const host = server.scripts.engine.host.actorMetadata
      host.setStandpoint(LUKAN, 'day', 90081, 84168, draft)
      host.setStandpoint(LUKAN, 'night', 90081, 84168, draft)
      const rows = server.scripts.engine.host.select(
        8,
        { scriptId: 'engine:source-query', attacheeId: LUKAN, playerId: '0' },
        draft,
      )
      assert.equal(
        rows.some((row: any) => row.id === LUKAN),
        true,
      )
      assert.equal(
        rows.every((row: any) => ['Pc', 'Npc'].includes(row.type)),
        true,
      )
    }),
  )
  assert.deepEqual(points(LUKAN), [
    [84168, 90081],
    [84168, 90081],
  ])
  assert.equal(entity(LUKAN).npc.standpointDay === dayCell && entity(LUKAN).npc.standpointNight === nightCell, true)
  const saved = server.createCheckpoint()
  assert.equal(saved.version, 71)
  assert.deepEqual(saved.originalActorMetadata, metadata())
  const invalid = structuredClone(saved)
  invalid.originalActorMetadata.standpoints[0].id = 'foreign'
  assert.throws(() => server.validateCheckpoint(invalid), /checkpoint/i)
  assert.deepEqual(metadata(), saved.originalActorMetadata)
  assert.throws(() => server.validateCheckpoint({ ...saved, version: 52 }), /different content or rules/)
  // A late reference failure must rewind applied metadata with the other
  // domains and release its reservation for another save/load attempt.
  publish(
    server.scripts.engine.prepareDraft((draft: any) =>
      server.scripts.engine.host.actorMetadata.setStandpoint(LUKAN, 'day', 90082, 84169, draft),
    ),
  )
  const changed = metadata(),
    candidate = server.validateCheckpoint(saved),
    references = candidate.objectReferences
  let referenceFailureReached = false
  candidate.objectReferences = {
    ...references,
    apply() {
      references.apply()
      referenceFailureReached = true
      throw Error('owned late reference failure')
    },
  }
  assert.throws(() => server.applyCheckpoint(candidate), /checkpoint/i)
  assert.equal(referenceFailureReached, true)
  assert.deepEqual(metadata(), changed)
  server.applyCheckpoint(server.validateCheckpoint(saved))
  assert.deepEqual(metadata(), saved.originalActorMetadata)
  assert.equal(entity(LUKAN).npc.standpointDay === dayCell && entity(LUKAN).npc.standpointNight === nightCell, true)
  // An observer failure after commit must not prevent metadata reservation
  // release. The expected diagnostic is consumed explicitly below.
  const publication = server.validateCheckpoint(saved),
    resources = publication.resources
  let observerFailureReached = false
  publication.resources = {
    ...resources,
    publish() {
      resources.publish()
      observerFailureReached = true
      throw Error('owned restore observer failure')
    },
  }
  server.applyCheckpoint(publication)
  assert.deepEqual(metadata(), saved.originalActorMetadata)
  assert.equal(observerFailureReached, true)
  assert.equal(errors.length, 1)
  assert.match(errors.shift()!, /World restore publication failed: owned restore observer failure/)
  await stop()
  await start()
  server.applyCheckpoint(server.validateCheckpoint(saved))
  assert.deepEqual(metadata(), saved.originalActorMetadata)
  assert.deepEqual(points(LUKAN), [
    [84168, 90081],
    [84168, 90081],
  ])
  assert.equal(
    server.scripts.snapshot().heartbeats.some((row: any) => row.objectId === LUKAN),
    false,
    'retail heartbeat scheduling remains unadmitted',
  )
  await stop()
  await census()
  assert.deepEqual(errors, [])
})
export type {}
