// SPDX-License-Identifier: GPL-3.0-or-later
// Bounded actual Source read-cost diagnostic. One fresh host, twelve abandoned
// genuine drafts, no advancement or provider instrumentation. This measures
// complete existing facades; it does not attribute time to a private helper.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-lukan-rotation-attempt2'),
  dataPath = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_NPC_ROUTE_READ_PERF === '1',
  MAP = 'Arcanum1-024-fixed',
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json'
// Exact closed Root-only stage2 report. Its producer performed full original
// archive/parent/save before+after guards; this test independently checks its census.
const STAGE_REPORT_PIN = { bytes: 7360109, sha256: 'e2dd4026625bda80197c4c1410800370a48f53d533235a0cc3567f125c7e0558' }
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
  assert.equal(process.env.OPENARCANUM_SOURCE_NPC_ROUTE_READ_PERF === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  const bytes = await bounded(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024)
  assert.equal(
    Number.isSafeInteger(STAGE_REPORT_PIN.bytes) &&
      STAGE_REPORT_PIN.bytes > 0 &&
      /^[a-f0-9]{64}$/.test(STAGE_REPORT_PIN.sha256),
    true,
    'exact closed rotation stage report pin required',
  )
  assert.equal(bytes.length, STAGE_REPORT_PIN.bytes)
  assert.equal(hash(bytes), STAGE_REPORT_PIN.sha256)
  report = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.dataPath, report.baseFiles],
    ['openarcanum-source-lukan-rotation-staging', 1, true, dataPath, 27279],
  )
  assert.equal(report.files.length, 27280)
  assert.equal(report.protectedPublicSaves.length, 8)
  assert.deepEqual(report.parentReport, {
    path: 'local-data/workshops/source-lukan-motion-attempt1/staging-report.json',
    bytes: 7380543,
    sha256: '4b2c96a864fda0e46e2a58a5201e67f36b764571e12923d91e33ffd3e3b1c5fd',
  })
  assert.deepEqual(report.baseReport, report.parentReport)
  assert.deepEqual(report.removedFiles, [])
  assert.deepEqual(report.addedFiles, [
    {
      path: 'source/OriginalNpcMotion/hmmv1xaa.ART',
      bytes: 16657,
      sha256: '496d8853840866705d4c535753fed261fa0730c8b46ce61b81f32883f1e7a914',
    },
  ])
  assert.deepEqual(report.changedExistingFiles, [
    {
      path: 'rules/OriginalNpcMotion.json',
      bytes: 14958,
      sha256: '7e53383dce380eeeac4887695b8d527aa2cb8730e4de47782aed73381231c35d',
    },
  ])
  assert.equal(report.sourceInputsUnchanged, true)
  const parent = await bounded(path.join(root, report.parentReport.path), 8 * 1024 * 1024)
  assert.equal(parent.length, report.parentReport.bytes)
  assert.equal(hash(parent), report.parentReport.sha256)
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {default as Planner,readAuthorityOriginalNpcPlannerInputs} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcPlannerInputs'",
          "export {default as Route} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRouteWorld'",
          "export {readAuthorityOriginalNpcMotionInputs} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcMotionInputs'",
          "export {readAuthorityResourceRevision} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
          "export {captureOriginalRouteTerrainCatalog} from './@openarcanum/agate/src/server/authority/OriginalItemBirthTerrain'",
        ].join('\n'),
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
test('bounded actual Source facade read timings use twelve isolated abandoned drafts', {
  skip: !selected,
  timeout: 180000,
}, async t => {
  const started = performance.now(),
    mark = (phase: string, detail: Record<string, unknown> = {}) => {
      const row = { phase, elapsedMs: Math.round(performance.now() - started), ...detail }
      process.stderr.write('NPC route read timing ' + JSON.stringify(row) + '\n')
      t.diagnostic('NPC route read timing ' + JSON.stringify(row))
    }
  mark('source-census-before')
  await census()
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-route-read-performance-')),
    checkpointPath = path.join(directory, 'checkpoint.json')
  let server: any = null,
    planner: any = null,
    route: any = null
  t.after(async () => {
    mark('teardown')
    try {
      try {
        route?.dispose()
        route = null
      } finally {
        planner?.dispose()
        planner = null
      }
    } finally {
      try {
        if (server) {
          await server.stop()
          assert.equal(server.timer, null)
          assert.equal(server.httpServer?.listening ?? false, false)
          assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
          assert.equal(server.assetLoader.archives.length, 0)
          server = null
        }
        assert.equal(
          await fs.stat(checkpointPath).then(
            () => true,
            (error: any) => {
              assert.equal(error.code, 'ENOENT')
              return false
            },
          ),
          false,
        )
        mark('source-census-after')
        await census()
        mark('complete')
      } finally {
        await fs.rm(directory, { recursive: true, force: true })
      }
    }
  })
  mark('bootstrap')
  server = api.createAuthorityServer({
    dataPath,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath,
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'selected-source-npc17106-private-walk-run-v1' },
  })
  await server.start()
  clearInterval(server.timer)
  server.timer = null
  const healthy = () => {
    assert.equal(server.stopped, false)
    assert.equal(server.worldFault, null)
    assert.equal(server.scripts.fault, null)
  }
  healthy()
  mark('bootstrapped')
  const actor = server.npcMotionActor,
    motion = server.npcMotionOwner,
    manager = server.world.entityManager,
    registry = manager.entities,
    registryRows = [...registry] as [string, any][],
    refs = server.liveReferences,
    handle = refs.handleFor(actor),
    lease = manager.captureEntityAllocation(actor),
    birthOwner = server.npcBirths,
    generatorContext = server.generatorContext
  assert.equal(
    Boolean(
      actor &&
        motion &&
        server.npcMotionInputs &&
        server.sourceSpellWorld &&
        server.itemBirthTerrains &&
        server.originalPortals,
    ),
    true,
  )
  assert.equal(Boolean(handle), true)
  assert.equal(lease.isCurrent(), true)
  assert.equal(
    Boolean(birthOwner) && typeof generatorContext === 'function',
    true,
    'normal Generator suppliers remain present',
  )
  assert.equal(server.npcAnimationPump ?? null, null, 'this existing-motion profile creates no opt-in scheduler')
  assert.equal(server.scripts.engine.host.queuedMovement, undefined)
  const options = {
    manager,
    maps: server.maps,
    map: server.map,
    player: server.player,
    actor,
    scripts: server.scripts,
    resources: server.resources,
    references: refs,
    ground: server.sourceGroundOrder,
    sources: server.groundSources,
    world: server.sourceSpellWorld,
    inputs: server.npcMotionInputs,
    motion,
    terrain: api.captureOriginalRouteTerrainCatalog(server.itemBirthTerrains),
    portals: server.originalPortals,
    doors: server.doors,
    ownership: server.ownership,
    social: server.originalSocial,
    catalog: server.originalSocial.options.catalog,
  }
  // The constructor performs its mandatory initial ordinary read. Record it
  // separately; it is not one of the three measured draft-read samples.
  let at = performance.now()
  planner = new api.Planner({
    manager,
    map: options.map,
    player: options.player,
    actor,
    scripts: options.scripts,
    resources: options.resources,
    ownership: options.ownership,
    inputs: options.inputs,
    catalog: options.catalog,
    groundSources: options.sources,
  })
  mark('planner-constructor', { durationMs: performance.now() - at })
  at = performance.now()
  route = new api.Route({ ...options, planner })
  mark('route-constructor', { durationMs: performance.now() - at })
  const nativeOrigin = { low: actor.base.location.y, high: actor.base.location.x },
    referenceRevision = refs.allocationRevision(),
    groundRevision = server.sourceGroundOrder.queryRevision(),
    resourceRevision = api.readAuthorityResourceRevision(server.resources),
    initialClock = server.scripts.clockMs,
    initialCalendar = server.calendar.snapshot(),
    initialRng = server.scripts.engine.snapshot().rng,
    initialWord = motion.readCurrentAid(actor),
    initialOffset = [...motion.sourceOffset(actor)],
    initialLocation = [actor.base.location.x, actor.base.location.y],
    visualSupplier = actor.visual.classes.current.rawId,
    playerSupplier = server.player.visual.classes.current.rawId
  const stable = () => {
    healthy()
    assert.equal(server.timer, null)
    assert.equal(server.world.entityManager === manager, true)
    assert.equal(manager.entities === registry, true)
    assert.equal(registry.size, registryRows.length)
    let index = 0
    for (const [id, entity] of registry) {
      const previous = registryRows[index++]
      assert.equal(previous?.[0], id)
      assert.equal(previous?.[1] === entity, true)
    }
    assert.equal(refs.allocationRevision(), referenceRevision)
    assert.equal(server.sourceGroundOrder.queryRevision(), groundRevision)
    assert.equal(api.readAuthorityResourceRevision(server.resources), resourceRevision)
    assert.equal(lease.isCurrent(), true)
    assert.equal(refs.resolve(handle)?.entity === actor, true)
    assert.equal(server.scripts.clockMs, initialClock)
    assert.deepEqual(server.calendar.snapshot(), initialCalendar)
    assert.deepEqual(server.scripts.engine.snapshot().rng, initialRng)
    assert.deepEqual([actor.base.location.x, actor.base.location.y], initialLocation)
    assert.equal(motion.readCurrentAid(actor), initialWord)
    assert.deepEqual(motion.sourceOffset(actor), initialOffset)
    assert.equal(actor.visual.classes.current.rawId, visualSupplier)
    assert.equal(server.player.visual.classes.current.rawId, playerSupplier)
    assert.equal(server.npcBirths === birthOwner, true)
    assert.equal(server.generatorContext === generatorContext, true)
  }
  const timings: {
    sample: number
    facade: string
    facadeMs: number
    prepareMs: number
    rollbackMs: number
    totalMs: number
  }[] = []
  let prepared = 0
  const sample = (sample: number, facade: 'empty' | 'inputs' | 'planner' | 'route-adjacent') => {
    stable()
    assert.equal(++prepared <= 12, true)
    mark('read-begin', { sample, facade })
    let facadeMs = 0,
      result: any,
      tx: any
    const begin = performance.now()
    try {
      tx = server.scripts.engine.prepareDraft(
        (draft: any) => {
          const start = performance.now()
          if (facade === 'inputs') result = api.readAuthorityOriginalNpcMotionInputs(options.inputs, actor, draft)
          else if (facade === 'planner') result = api.readAuthorityOriginalNpcPlannerInputs(planner, draft)
          else if (facade === 'route-adjacent') result = route.adjacent(nativeOrigin, 0, draft)
          facadeMs = performance.now() - start
        },
        { scriptId: 'engine:source-npc-route-read-performance', line: prepared },
      )
    } finally {
      const preparedAt = performance.now()
      if (tx) tx.rollback()
      const end = performance.now(),
        row = {
          sample,
          facade,
          facadeMs,
          prepareMs: preparedAt - begin,
          rollbackMs: end - preparedAt,
          totalMs: end - begin,
        }
      timings.push(row)
      mark('read-end', row)
    }
    if (facade === 'inputs') assert.deepEqual([result.strength, result.life], [10, 'conscious'])
    else if (facade === 'planner')
      assert.deepEqual([result.strength, result.fireResistance, result.avoidFire], [10, 3, true])
    else if (facade === 'route-adjacent') {
      assert.equal(result === null || (Number.isInteger(result.low) && Number.isInteger(result.high)), true)
    }
    assert.equal(tx.publicationErrors.length, 0)
    stable()
  }
  for (let i = 1; i <= 3; i++)
    for (const facade of ['empty', 'inputs', 'planner', 'route-adjacent'] as const) sample(i, facade)
  assert.equal(prepared, 12)
  assert.equal(timings.length, 12)
  stable()
  mark('measurements-complete', { drafts: prepared, facadeReads: 9, registryRows: registry.size, timings })
})
export type {}
