// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const zlib = require('node:zlib') as typeof import('node:zlib')
const Module = require('node:module') as typeof import('node:module')
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const {
  buildFiles,
  manifest,
  MAP_ID,
  SENTINEL_ID,
  DOOR_ID,
  SENTINEL_PROFILE,
  SENTINEL_LABEL,
  WALL_IDS,
  WALL_LOCATIONS,
  PLAYER_START,
  SENTINEL_HOME,
  HIDE_LOCATION,
  DIRECTIONS,
} = require('../../../examples/perception-workshop/generate.cts')
const { buildFiles: inventoryFiles } = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
const directory = path.join(root, 'examples/perception-workshop')
const dataPath = path.join(directory, 'data')
let engine
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
    export { createAuthorityServer } from './server/authority/AuthorityServer.ts';
    export { isAuthorityTileOpaque } from './server/authority/AuthorityPerception.ts';
    export { hasTileLineOfSight } from './shared/ai/LineOfSight.ts';
    export { default as GfxPathBuilder } from './shared/assets/GfxPathBuilder.ts';
    export { default as Location } from './shared/Location.ts';
  `,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'perception-module-test-entry.js',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  engine = compiled.exports
})

function readJson(files, name) {
  return JSON.parse(files.get(name).toString('utf8'))
}
function pngInfo(bytes) {
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  let offset = 8,
    width = 0,
    height = 0
  const chunks = []
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset),
      type = bytes.toString('ascii', offset + 4, offset + 8)
    const body = bytes.subarray(offset + 8, offset + 8 + length)
    assert.ok(offset + length + 12 <= bytes.length)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      assert.equal(body[8], 8)
      assert.equal(body[9], 6)
    }
    if (type === 'IDAT') chunks.push(body)
    offset += length + 12
  }
  assert.equal(offset, bytes.length)
  const pixels = zlib.inflateSync(Buffer.concat(chunks))
  assert.equal(pixels.length, (width * 4 + 1) * height)
  for (let y = 0; y < height; y++) assert.equal(pixels[y * (width * 4 + 1)], 0)
  return { width, height, pixels }
}

test('isolated perception module regenerates deterministically and leaves inventory outputs intact', async () => {
  const files = buildFiles(),
    second = buildFiles()
  const recorded = JSON.parse(await fs.readFile(path.join(directory, 'module.json'), 'utf8'))
  assert.deepEqual(recorded, manifest(files))
  assert.equal(recorded.id, 'perception-workshop')
  assert.equal(recorded.files.length, 99)
  assert.equal(new Set(recorded.files).size, 99)
  assert.deepEqual(recorded.spawn, PLAYER_START)
  for (const [name, bytes] of files) {
    assert.equal(path.posix.normalize(name), name)
    assert.equal(path.posix.isAbsolute(name), false)
    assert.equal(name.split('/').includes('..'), false)
    assert.deepEqual(second.get(name), bytes, `deterministic: ${name}`)
    assert.deepEqual(await fs.readFile(path.join(dataPath, name)), bytes, name)
  }
  const original = inventoryFiles()
  const inventoryManifest = JSON.parse(
    await fs.readFile(path.join(root, 'examples/inventory-workshop/module.json'), 'utf8'),
  )
  assert.equal(original.size, inventoryManifest.files.length)
  for (const [name, bytes] of original) {
    assert.deepEqual(await fs.readFile(path.join(root, 'examples/inventory-workshop/data', name)), bytes, name)
    if (
      /^Gfx\/2D\/Critter\/Workshop\/Male\/Coat\/None\/Unarmed\/(?:Stand|Walk)\//.test(name) ||
      name.startsWith('Gfx/2D/Portal/Door/Workshop/0/') ||
      name.startsWith('Gfx/2D/Tile/')
    )
      assert.deepEqual(files.get(name), bytes, `shared owned asset: ${name}`)
    else if (name.startsWith('Gfx/2D/Critter/Workshop/'))
      assert.equal(files.has(name), false, `equipment remains isolated: ${name}`)
  }
})

test('perception geometry separates wall and door sight tests from a reachable covered hiding place', () => {
  const files = buildFiles(),
    sector = readJson(files, `${MAP_ID}/Sector/0/0/Sector.json`)
  let present = 0
  for (let x = 0; x < 64; x++)
    for (let y = 0; y < 64; y++) {
      assert.equal(!!sector.tiles[x][y].type, x >= 1 && x <= 12 && y >= 1 && y <= 10)
      if (sector.tiles[x][y].type) present++
    }
  assert.equal(present, 120)
  assert.deepEqual(readJson(files, `${MAP_ID}/Map.json`).startLocation, [4, 5])
  assert.deepEqual(readJson(files, '16086.json'), {
    Base: { prototype: 900101, location: [4, 5] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
  })
  assert.deepEqual(readJson(files, DOOR_ID), { Base: { prototype: 900102, location: [6, 5] } })
  assert.deepEqual(readJson(files, SENTINEL_ID), {
    Base: { prototype: 900103, location: [9, 5] },
    Npc: { aiProfile: SENTINEL_PROFILE, aiData: 0 },
  })
  assert.deepEqual(WALL_LOCATIONS, [
    [6, 2],
    [6, 3],
    [6, 4],
    [6, 6],
    [6, 7],
    [6, 8],
    [3, 6],
    [3, 7],
    [3, 8],
  ])
  for (let i = 0; i < WALL_IDS.length; i++)
    assert.deepEqual(readJson(files, WALL_IDS[i]), { Base: { prototype: 900104, location: WALL_LOCATIONS[i] } })
  assert.deepEqual(HIDE_LOCATION, [2, 8])
  assert.equal(files.has('rules/ScriptBindings.json'), false)
  assert.equal(files.has('rules/Conversations.json'), false)
  assert.equal(files.has('rules/Equipment.json'), false)
  assert.equal(Object.hasOwn(readJson(files, '16086.json').Critter, 'equipmentSupported'), false)
  assert.equal(
    [...files.keys()].some(name => /^Prototypes\/(?:Weapon|Armor)\//.test(name)),
    false,
  )
  assert.equal(
    [...files.keys()].some(name => name.includes('owned-workshop-armory')),
    false,
  )
  assert.equal(
    readJson(files, 'Prototypes/Npc/900103.json').Npc.aiProfile,
    undefined,
    'only the owned sentinel instance opts in',
  )
})

test('owned sentinel opts into sampled vision, owned companion orders and an authored door-capability packet', () => {
  const profile = readJson(buildFiles(), 'rules/AiProfiles.json')
  assert.deepEqual(profile, {
    format: 'openarcanum-ai-profiles',
    version: 1,
    profiles: [
      {
        id: 'perception:sentinel',
        objectId: SENTINEL_ID,
        home: [9, 5],
        waypoints: [[9, 5]],
        stepGameMs: 16000,
        waypointWaitGameMs: 8000,
        thinkGameMs: 1000,
        leash: 12,
        switchMargin: 0.15,
        minCommitGameMs: 2000,
        companion: { ownerId: '0', label: 'Workshop sentinel', followDistance: 2, commandRange: 32 },
        perception: {
          targetIds: ['0'],
          range: 8,
          senseGameMs: 1000,
          lastSeenGameMs: 96000,
          investigateWaitGameMs: 16000,
        },
      },
    ],
  })
  assert.equal(SENTINEL_LABEL, 'Workshop sentinel')
  assert.deepEqual(readJson(buildFiles(), 'rules/AiPackets.json'), {
    format: 'openarcanum-ai-packets',
    version: 1,
    packets: [{ id: 0, canOpenDoors: true }],
  })
})

test('owned catalogs archive the complete new map, prototypes and graphics with exact bytes', async () => {
  const files = buildFiles()
  for (const [name, prefix] of [
    ['Prototypes.zip', 'Prototypes/'],
    [`${MAP_ID}.zip`, `${MAP_ID}/`],
    ['Gfx.zip', 'Gfx/'],
  ]) {
    const archive = new StreamZip.async({ file: path.join(dataPath, 'archives', name) })
    try {
      const entries = await archive.entries(),
        expected = [...files.keys()].filter(name => name.startsWith(prefix)).sort()
      assert.deepEqual(Object.keys(entries).sort(), expected)
      for (const name of expected) assert.deepEqual(await archive.entryData(name), files.get(name), name)
    } finally {
      await archive.close()
    }
  }
})

test('sentinel directions, owned wall and reused artwork provide all 35 nonempty PNG atlases', () => {
  const files = buildFiles()
  let sheets = 0
  for (const [name, bytes] of files) {
    if (!name.endsWith('/Stage.json') && name !== 'Gfx/2D/Tile/tiles.json') continue
    const png = name.endsWith('/Stage.json') ? name.replace(/Stage\.json$/, 'Sprite.png') : 'Gfx/2D/Tile/tiles.png'
    const { width, height, pixels } = pngInfo(files.get(png))
    for (const [id, value] of Object.entries(JSON.parse(bytes.toString('utf8')).frames)) {
      const { x, y, w, h } = (value as { frame: { x: number; y: number; w: number; h: number } }).frame
      assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height, id)
      let opaque = false
      for (let yy = y; yy < y + h && !opaque; yy++)
        for (let xx = x; xx < x + w; xx++) {
          if (pixels[yy * (width * 4 + 1) + 1 + xx * 4 + 3]) {
            opaque = true
            break
          }
        }
      assert.equal(opaque, true, id)
    }
    sheets++
  }
  assert.equal(sheets, 35)
  for (const animation of ['Stand', 'Walk']) {
    const prefix = `Gfx/2D/Critter/PerceptionSentinel/Male/Coat/None/Unarmed/${animation}`
    assert.equal(readJson(files, `${prefix}/Meta.json`).imageExtension, 'png')
    for (const direction of DIRECTIONS)
      assert.equal(
        Object.keys(readJson(files, `${prefix}/0/${direction}/Stage.json`).frames).length,
        animation === 'Walk' ? 4 : 1,
      )
  }
  assert.notDeepEqual(
    files.get('Gfx/2D/Critter/PerceptionSentinel/Male/Coat/None/Unarmed/Stand/0/South/Sprite.png'),
    files.get('Gfx/2D/Critter/Workshop/Male/Coat/None/Unarmed/Stand/0/South/Sprite.png'),
  )
  for (const name of [
    'Prototypes/Pc/900101.json',
    'Prototypes/Portal/900102.json',
    'Prototypes/Npc/900103.json',
    'Prototypes/Wall/900104.json',
  ]) {
    const visual = readJson(files, name).Visual.classes.current
    assert.ok(files.has(`Gfx/2D/${engine.GfxPathBuilder.build(visual)}/Meta.json`), name)
  }
})

test('isolated module loads on the real headless authority with door opacity and wall bypass collision', async t => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-perception-module-'))
  const server = engine.createAuthorityServer({
    dataPath,
    mapId: MAP_ID,
    checkpointPath: path.join(temporary, 'save.json'),
  })
  t.after(async () => {
    await server.stop()
    await fs.rm(temporary, { recursive: true, force: true })
  })
  await server.loadWorld()
  assert.equal(server.world.entityManager.prototypes.size, 4)
  assert.equal(server.world.entityManager.systems.size, 0)
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], PLAYER_START)
  const initial = server.getSnapshot()
  assert.equal(initial.npcs.length, 1)
  assert.equal(initial.npcs[0].id, SENTINEL_ID)
  assert.equal(initial.doors.length, 1)
  assert.equal(initial.doors[0].id, DOOR_ID)
  assert.equal(initial.doors[0].open, false)
  const opacity = (x, y) => engine.isAuthorityTileOpaque(server.map, server.doors, x, y)
  const sight = (from, to) => engine.hasTileLineOfSight(from, to, opacity)
  assert.equal(sight(SENTINEL_HOME, PLAYER_START), false, 'closed portal occludes player')
  assert.equal(sight(SENTINEL_HOME, [4, 3]), false, 'stone wall occludes a separate same-range target')
  assert.equal(server.map.isTileBlocked(6, 5), true)
  for (const [x, y] of WALL_LOCATIONS) assert.equal(server.map.isTileBlocked(x, y), true)
  for (const point of [[6, 1], [6, 9], HIDE_LOCATION]) assert.equal(server.map.isTileBlocked(...point), false)
  const route = server.map.pathFind.findPath(new engine.Location(...SENTINEL_HOME), new engine.Location(5, 5))
  assert.ok(route.length > 0, 'both sides connect around the barrier')
  assert.ok(
    route.some(tile => tile.x === 6 && [1, 9, 10].includes(tile.y)),
    'closed door is bypassed',
  )
  const use = server.command(
    { data: { joined: true, role: 'owner' } },
    { version: AUTHORITY_PROTOCOL_VERSION, id: 1, actorId: '0', type: 'use', targetId: DOOR_ID },
  )
  assert.equal(use.ok, true)
  server.advanceMovement(performance.now() + 10000)
  assert.equal(server.getSnapshot().doors[0].open, true)
  assert.equal(sight(SENTINEL_HOME, [5, 5]), true, 'managed open pose clears tile opacity')
  assert.equal(sight([5, 5], HIDE_LOCATION), false, 'separate cover blocks reacquisition near last-seen tile')
  assert.equal(JSON.stringify(server.getSnapshot()).includes('lastSeen'), false, 'NPC memory is server-private')
})
