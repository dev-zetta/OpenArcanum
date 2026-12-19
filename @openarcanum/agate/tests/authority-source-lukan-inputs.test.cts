// SPDX-License-Identifier: GPL-3.0-or-later
// Optional actual source Resource and pending social checks. This does not
// admit the movement goal, scheduled heartbeat or complete Lukan encounter.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-lukan-motion-attempt1'),
  dataPath = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_LUKAN_INPUTS === '1',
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
  assert.equal(process.env.OPENARCANUM_SOURCE_LUKAN_INPUTS === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  const bytes = await bounded(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024)
  assert.equal(bytes.length, 7380543)
  assert.equal(hash(bytes), '4b2c96a864fda0e46e2a58a5201e67f36b764571e12923d91e33ffd3e3b1c5fd')
  report = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.dataPath, report.baseFiles],
    ['openarcanum-source-lukan-motion-staging', 1, true, dataPath, 27144],
  )
  assert.equal(report.resourceActors.actorIds.length, 3)
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer'; export {readAuthorityResourceActor} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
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
test('actual Lukan and henchman resources use their own source profiles and survive complete checkpoint restore', {
  skip: !selected,
  timeout: 600000,
}, async t => {
  await census()
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-lukan-inputs-')),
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
  const entity = (id: string) => {
    const matches = [...server.world.entityManager.entities.values()].filter((actor: any) => actor.sourcePath === id)
    assert.equal(matches.length, 1, 'one actual source allocation')
    return matches[0] as any
  }
  const readings = () =>
    report.resourceActors.actorIds.map((id: string) => {
      const actor = entity(id),
        value = api.readAuthorityResourceActor(server.resources, actor)
      return {
        id,
        prototype: actor.base.prototype,
        profile: value.profile,
        hitPoints: value.hitPoints,
        maxHitPoints: value.maxHitPoints,
        fatiguePoints: value.fatiguePoints,
        maxFatigue: value.maxFatigue,
        life: value.life,
        sourceHpDamage: actor.base.health.damage,
        sourceFtDamage: actor.critter.fatigue.damage,
      }
    })
  await start()
  const initial = readings()
  assert.equal(initial.length, 3)
  for (const row of initial) {
    assert.deepEqual(
      [
        row.profile,
        row.hitPoints,
        row.maxHitPoints,
        row.fatiguePoints,
        row.maxFatigue,
        row.life,
        row.sourceHpDamage,
        row.sourceFtDamage,
      ],
      row.prototype === 17106
        ? ['original-npc84-64', 38, 38, 36, 36, 'conscious', 0, 0]
        : ['original-npc85-71', 54, 54, 34, 38, 'conscious', 0, 4],
    )
  }
  const pendingRead = server.scripts.engine.prepareDraft((draft: any) => {
    for (const id of report.resourceActors.actorIds)
      assert.equal(server.originalSocial.currentInterlocutor(id, draft), null)
    assert.equal(server.originalSocial.currentInterlocutor('0', draft), null)
  })
  pendingRead.commit()
  pendingRead.flushEffects()
  assert.deepEqual(pendingRead.publicationErrors, [])
  assert.deepEqual(readings(), initial)
  const saved = server.createCheckpoint()
  assert.equal(saved.version, 71)
  const before = server.resources.snapshot()
  server.applyCheckpoint(server.validateCheckpoint(saved))
  assert.deepEqual(server.resources.snapshot(), before)
  assert.deepEqual(readings(), initial)
  for (const id of report.resourceActors.actorIds)
    assert.equal(
      server.scripts.snapshot().heartbeats.some((row: any) => row.objectId === id),
      false,
      'heartbeat admission remains separate',
    )
  await stop()
  await start()
  server.applyCheckpoint(server.validateCheckpoint(saved))
  assert.deepEqual(readings(), initial)
  await stop()
  await census()
  assert.deepEqual(errors, [])
})
export type {}
