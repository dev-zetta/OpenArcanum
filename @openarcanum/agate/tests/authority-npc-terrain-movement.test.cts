// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Server/Ai movement over owned SEC/MES terrain. A recording observer
// delegates to the real position-script boundary; this owned world has no tile
// catalog, so these cases do not witness a compiled tile script or event32.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { MAP_ID, PATROLLER_ID } = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..'),
  WET = [9, 10] as const,
  DRY = [10, 10] as const
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer';
    export {effectiveWading} from './shared/entity/EntityTerrain';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-npc-terrain-movement.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const npcPosition = (entity: any) => [entity.base.location.x, entity.base.location.y]
const savedBit = (s: any) =>
  s.getSnapshot().critterTerrain.objects.find((row: { id: string }) => row.id === PATROLLER_ID).wading
interface Seen {
  point: number[]
  mode: 1 | 2
  effective: boolean
  placed: boolean
  registered: boolean
}
async function fixture(t: import('node:test').TestContext, options: { disallow?: boolean; fault?: boolean } = {}) {
  const scratch = path.join(root, 'local-tmp/tests')
  await fs.mkdir(scratch, { recursive: true })
  const directory = await fs.mkdtemp(path.join(scratch, 'authority-npc-terrain-')),
    servers: any[] = []
  await fs.cp(path.join(root, 'examples/inventory-workshop/data'), directory, { recursive: true })
  t.after(async () => {
    for (const server of [...servers].reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const json = async (name: string, value: unknown) => {
    const file = path.join(directory, name)
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, JSON.stringify(value))
  }
  const rules = JSON.parse(await fs.readFile(path.join(directory, 'rules/AiProfiles.json'), 'utf8'))
  const profile = rules.profiles.find((row: { objectId: string }) => row.objectId === PATROLLER_ID)
  assert.ok(profile, 'owned fixture declares its actual NPC profile')
  Object.assign(profile, {
    home: [...DRY],
    waypoints: [[...WET], [...DRY]],
    stepGameMs: 80,
    waypointWaitGameMs: 160,
    thinkGameMs: 80,
    minCommitGameMs: 80,
    leash: 3,
  })
  await json('rules/AiProfiles.json', rules)
  if (options.disallow) {
    const npc = JSON.parse(await fs.readFile(path.join(directory, PATROLLER_ID), 'utf8'))
    npc.Base.flags = ['Wading', 'DisallowWading']
    await json(PATROLLER_ID, npc)
  }
  const ground = Buffer.alloc(16384)
  for (let index = 0; index < 4096; index++) ground.writeUInt32LE(0x180, index * 4)
  ground.writeUInt32LE(0x00400180, (WET[0] * 64 + WET[1]) * 4)
  const tail = Buffer.alloc(12)
  tail.writeUInt32LE(1)
  tail.writeUInt32LE(0xaa0000, 4)
  const sector = Buffer.concat([Buffer.alloc(4), ground, tail]),
    names = Buffer.from('{0}{dry 0}\n{1}{wet/s 2}\n{100}{out 0}\n{200}{ind 0}\n{300}{inf 0}\n')
  await fs.mkdir(path.join(directory, 'source'), { recursive: true })
  await fs.writeFile(path.join(directory, 'source/0.sec'), sector)
  await fs.writeFile(path.join(directory, 'source/tilename.mes'), names)
  await json('rules/OriginalPositionTerrain.json', {
    format: 'openarcanum-original-position-terrain',
    version: 1,
    profile: 'original-sec-tile-metadata-v1',
    sectors: [
      {
        mapId: MAP_ID,
        sector: { path: 'source/0.sec', sourceEntry: 'owned/maps/workshop/0.sec', sha256: hash(sector) },
        tileNames: { path: 'source/tilename.mes', sourceEntry: 'art/tile/tilename.mes', sha256: hash(names) },
      },
    ],
  })
  const create = async () => {
    const server = api.createAuthorityServer({
      dataPath: directory,
      mapId: MAP_ID,
      tickMs: 1000,
      checkpointPath: path.join(directory, 'checkpoint.json'),
    })
    servers.push(server)
    await server.loadWorld()
    const entity = [...server.map.entityManager.entities.values()].find(
      (row: any) => row.sourcePath === PATROLLER_ID,
    ) as any
    assert.ok(entity, 'real loaded NPC allocation is available')
    const seen: Seen[] = [],
      snapshots: any[] = [],
      observer = {
        data: { joined: true, role: 'observer' },
        emit(event: string, value: unknown) {
          if (event === 'authority:snapshot') snapshots.push(value)
        },
      }
    server.io = {
      close(done: () => void) {
        done()
      },
      sockets: { sockets: new Map([['observer', observer]]) },
      to() {
        return { emit() {} }
      },
    }
    const original = Reflect.get(server, 'executePositionScripts') as (
      actor: any,
      point: readonly [number, number],
      mode: 1 | 2,
    ) => number
    Reflect.set(
      server,
      'executePositionScripts',
      function (this: any, actor: any, point: readonly [number, number], mode: 1 | 2): number {
        if (actor !== entity) return Reflect.apply(original, this, [actor, point, mode])
        seen.push({
          point: [...point],
          mode,
          effective: api.effectiveWading(actor),
          placed: server.map.getTile(point[0], point[1])?.Npc?.[actor.id] === actor,
          registered: server.map.entityManager.entities.get(actor.id) === actor,
        })
        assert.deepEqual(
          npcPosition(actor),
          [...point],
          'physical placement precedes the observed position-script boundary',
        )
        const result = Reflect.apply(original, this, [actor, point, mode]) as number
        if (options.fault) throw Error('owned downstream position-script fault')
        return result
      },
    )
    return {
      server,
      entity,
      seen,
      snapshots,
      observer,
      tick() {
        server.advanceSimulation(server.scriptTickAt + 80)
      },
      arrive(point: readonly [number, number]) {
        for (let count = 0; count < 16; count++) {
          if (entity.base.location.x === point[0] && entity.base.location.y === point[1]) return
          server.advanceSimulation(server.scriptTickAt + 80)
        }
        assert.deepEqual(npcPosition(entity), [...point], 'bounded actual AI route reaches its owned destination')
      },
    }
  }
  return { directory, create, sectorHash: hash(sector), namesHash: hash(names) }
}

test('actual NPC arrival refreshes wet then dry before mode1 position scripts and publishes the effective bit', async t => {
  const f = await fixture(t),
    run = await f.create(),
    s = run.server,
    sourceFlags = [...run.entity.base.flags]
  assert.equal(Reflect.get(s, 'tileScripts'), null, 'boundary observation grants no compiled tile-script execution')
  assert.equal(savedBit(s), false)
  run.arrive(WET)
  assert.deepEqual(run.seen[0], { point: [...WET], mode: 1, effective: true, placed: true, registered: true })
  assert.equal(savedBit(s), true)
  assert.deepEqual([...run.entity.base.flags], sourceFlags)
  assert.equal(
    run.snapshots.some(snapshot =>
      snapshot.critterTerrain.objects.some(
        (row: { id: string; wading: boolean }) => row.id === PATROLLER_ID && row.wading,
      ),
    ),
    true,
  )
  run.arrive(DRY)
  assert.deepEqual(run.seen[1], { point: [...DRY], mode: 1, effective: false, placed: true, registered: true })
  assert.equal(savedBit(s), false)
  assert.deepEqual([...run.entity.base.flags], sourceFlags)
  assert.equal(s.ai.snapshot().brains.find((row: { id: string }) => row.id === PATROLLER_ID).fault, null)
  assert.equal(hash(await fs.readFile(path.join(f.directory, 'source/0.sec'))), f.sectorHash)
  assert.equal(hash(await fs.readFile(path.join(f.directory, 'source/tilename.mes'))), f.namesHash)
})

test('actual DisallowWading NPC movement preserves its source fallback through wet and dry arrivals', async t => {
  const f = await fixture(t, { disallow: true }),
    run = await f.create(),
    sourceFlags = [...run.entity.base.flags]
  run.arrive(WET)
  run.arrive(DRY)
  assert.deepEqual(
    run.seen.map(row => row.effective),
    [true, true],
  )
  assert.equal(
    run.seen.every(row => row.placed && row.registered),
    true,
  )
  assert.equal(savedBit(run.server), true)
  assert.equal(Object.hasOwn(run.entity, 'terrainWading'), false)
  assert.deepEqual([...run.entity.base.flags], sourceFlags)
})

test('a downstream callback fault retains completed NPC wet placement and stops the actual current brain', async t => {
  const f = await fixture(t, { fault: true }),
    run = await f.create(),
    sourceFlags = [...run.entity.base.flags],
    errors: string[] = [],
    previous = console.error
  console.error = (...values: unknown[]) => {
    errors.push(values.map(String).join(' '))
  }
  try {
    run.arrive(WET)
    const brain = run.server.ai.snapshot().brains.find((row: { id: string }) => row.id === PATROLLER_ID)
    assert.equal(brain.fault, 'owned downstream position-script fault')
    assert.equal(brain.movement, null)
    assert.equal(brain.selection, null)
    assert.deepEqual(npcPosition(run.entity), [...WET])
    assert.equal(savedBit(run.server), true)
    assert.deepEqual(run.seen, [{ point: [...WET], mode: 1, effective: true, placed: true, registered: true }])
    run.tick()
    run.tick()
    assert.equal(run.seen.length, 1)
    assert.deepEqual([...run.entity.base.flags], sourceFlags)
    assert.equal(errors.length, 1)
    assert.match(errors[0]!, /AI tile script stopped.*owned downstream position-script fault/)
  } finally {
    console.error = previous
  }
})

test('actual NPC effective Wading survives same-world and fresh checkpoint restoration without new arrivals', async t => {
  const f = await fixture(t),
    run = await f.create(),
    initial = run.server.createCheckpoint()
  run.arrive(WET)
  const wet = JSON.parse(JSON.stringify(run.server.createCheckpoint())),
    callbacks = run.seen.length
  assert.equal(wet.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(wet.objectTerrain.objects.find((row: { id: string }) => row.id === PATROLLER_ID).wading, true)
  run.server.applyCheckpoint(run.server.validateCheckpoint(initial))
  assert.deepEqual(npcPosition(run.entity), [8, 10])
  assert.equal(savedBit(run.server), false)
  run.server.applyCheckpoint(run.server.validateCheckpoint(wet))
  assert.deepEqual(npcPosition(run.entity), [...WET])
  assert.equal(savedBit(run.server), true)
  assert.equal(run.seen.length, callbacks)
  await run.server.stop()
  await new Promise<void>(resolve => setImmediate(resolve))
  const fresh = await f.create()
  fresh.server.applyCheckpoint(fresh.server.validateCheckpoint(wet))
  assert.deepEqual(npcPosition(fresh.entity), [...WET])
  assert.equal(savedBit(fresh.server), true)
  assert.equal(fresh.seen.length, 0)
  assert.equal(
    fresh.entity.base.flags.has('Wading'),
    false,
    'restored instance state does not edit the source flag baseline',
  )
})
