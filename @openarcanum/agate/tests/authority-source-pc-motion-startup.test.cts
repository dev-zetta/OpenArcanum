// SPDX-License-Identifier: GPL-3.0-or-later
// Optional private Source7: actual Server startup with the separately derived
// native Walk+Run suppliers. This admits immutable content only; no AID writer,
// movement timing, public motion fields or native renderer acceptance is claimed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { existsSync } = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-salve-17190-attempt7'),
  dataPath = path.join(stage, 'data'),
  present = existsSync(stage),
  MAP = 'Arcanum1-024-fixed',
  TARGET = MAP + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
let api: any
async function bounded(file: string, maximum: number): Promise<Buffer> {
  const handle = await fs.open(file, 'r')
  try {
    const before = await handle.stat()
    assert.equal(before.isFile(), true)
    assert.equal(before.size <= maximum, true)
    const value = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < value.length) {
      const read = await handle.read(value, count, value.length - count, count)
      if (!read.bytesRead) break
      count += read.bytesRead
    }
    const after = await handle.stat(),
      current = await fs.stat(file)
    assert.equal(count, before.size)
    for (const now of [after, current])
      assert.deepEqual(
        [now.dev, now.ino, now.size, now.mtimeMs, now.ctimeMs],
        [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
      )
    return value.subarray(0, count)
  } finally {
    await handle.close()
  }
}
before(async () => {
  if (!present) return
  assert.equal(await fs.realpath(stage), stage)
  const bytes = await bounded(path.join(stage, 'staging-report.json'), 6 * 1024 * 1024)
  assert.equal(bytes.length, 5753420)
  assert.equal(hash(bytes), '4133fab1fd1ee50c1a6489b818392ebeaa0baaad2aee06ff65e426790d2ce506')
  const report = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.profile, report.dataPath],
    ['openarcanum-source-salve-staging', 7, true, 'selected-editor-source-realtime-salve-150-2-17190-v1', dataPath],
  )
  assert.deepEqual(
    [report.files.length, report.baseFiles, report.addedFiles.length, report.source6Preserved],
    [27131, 27062, 69, true],
  )
  assert.deepEqual(report.changedExistingFiles, [])
  assert.equal(report.motionContentProfile, 'selected-source-pc16086-walk-run-content-v1')
  assert.deepEqual(
    [
      report.sourceInputsUnchanged,
      report.originalDataUnchanged,
      report.protectedPublicSavesUnchanged,
      report.worldLoads,
      report.runtimeVerified,
    ],
    [true, true, true, 0, false],
  )
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {createAuthorityServer,PROTOCOL_VERSION} from './server/authority/AuthorityServer';export {default as AssetLoader} from './shared/assets/AssetLoader'",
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
})
test('actual private Source7 startup loads immutable native PC Walk and Run before final content identity without mutable AID opt-in', {
  skip: !present,
  timeout: 90000,
}, async t => {
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'source-pc-motion-startup-')),
    rule = path.join(dataPath, 'rules/OriginalPcMotion.json'),
    ruleBefore = await bounded(rule, 65536),
    server = api.createAuthorityServer({
      dataPath,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath: path.join(directory, 'checkpoint.json'),
    })
  assert.equal(ruleBefore.length, 9173)
  assert.equal(hash(ruleBefore), '613fd10c0a819b4224dffedd05be8d3f691698f32a67747e9d1c70b40ded5a37')
  const runtimeErrors: string[] = [],
    originalError = console.error
  console.error = (...values: unknown[]) => {
    if (runtimeErrors.length < 8)
      runtimeErrors.push(
        values
          .map(value =>
            value instanceof Error ? value.message : typeof value === 'string' ? value : '[nontext error]',
          )
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(originalError, console, values)
  }
  t.after(async () => {
    try {
      await server.stop()
      assert.equal(server.timer, null)
      assert.equal(server.httpServer?.listening ?? false, false)
      assert.equal(server.sourceSpellWorld, null)
      assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
      assert.equal(server.assetLoader.archives.length, 0)
      assert.deepEqual(runtimeErrors, [])
      assert.equal(hash(await bounded(rule, 65536)), hash(ruleBefore))
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const connection = await server.start()
  clearInterval(server.timer)
  server.timer = null
  assert.equal(connection.version, 27)
  assert.equal(server.stopped, false)
  const identity = server.sourceSpellWorld.pcMotionContentIdentity
  assert.match(identity, /^[a-f0-9]{64}$/)
  assert.match(server.contentIdentity, /^[a-f0-9]{64}$/)
  assert.equal(
    server.assetLoader.loadJsonFile === api.AssetLoader.prototype.loadJsonFile,
    true,
    'the actual JSON capture finalized after motion intake',
  )
  assert.equal(server.player.visual.classes.current.rawId, 0x28002000)
  assert.equal(server.player.visual.classes.current.animation, 'Stand')
  assert.equal(server.sourceSpellWorld.backend.policyIdentity, 'source-pc16086-npc17190-salve20-v1:editor-occupancy')
  const snapshot = server.getSnapshot(),
    resources = snapshot.resources.actors.filter((row: any) => row.id === '0' || row.id === TARGET)
  assert.deepEqual(
    resources.map((row: any) => [row.id, row.profile, row.hitPoints, row.maxHitPoints]),
    [
      ['0', 'original-pc64', 30, 30],
      [TARGET, 'original-npc82-68', 55, 58],
    ],
  )
  assert.equal(snapshot.originalOverlays.lanes.length, 0)
  assert.equal(snapshot.originalOverlays.animationMs, 0)
  assert.equal(Object.hasOwn(snapshot, 'pcMotion'), false)
  assert.equal(Object.hasOwn(snapshot, 'pcMotionContentIdentity'), false)
  const words = server.sourceSpellWorld.snapshot()
  assert.equal(words.continuations.length, 0)
  for (const actor of words.actors)
    assert.deepEqual([...actor.fore, ...actor.back, ...actor.underlay], Array(18).fill(0xffffffff))
  assert.equal(server.sourceSpellWorld.pcMotionContentIdentity, identity)
})
export type {}
