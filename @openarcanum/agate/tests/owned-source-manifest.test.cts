// SPDX-License-Identifier: GPL-3.0-or-later
// Exercise actual desktop readiness without starting Ember, a world or Electron.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  directory = path.join(root, 'examples/inventory-workshop')
const manifestPath = path.join(directory, 'module.json'),
  dataPath = path.join(directory, 'data')
const configuration = {
  moduleId: 'inventory-workshop',
  developmentMap: 'Inventory workshop',
  dataPath,
  moduleManifestPath: manifestPath,
}
let getDataStatus: (
  options: Partial<typeof configuration> & { scriptsPath?: string },
  requireNode: (name: string) => unknown,
) => { ready: boolean; message: string; ownedModule?: boolean; moduleId?: string; mapId?: string }
before(async () => {
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export {getDataStatus} from './app/lib/runtime';",
      resolveDir: root,
      sourcefile: 'owned-source-manifest-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    plugins: [
      {
        name: 'owned-runtime-config',
        setup(plugin) {
          plugin.onResolve({ filter: /^open-arcanum\/config\/environment$/ }, () => ({
            path: 'environment',
            namespace: 'owned-runtime-config',
          }))
          plugin.onLoad({ filter: /.*/, namespace: 'owned-runtime-config' }, () => ({
            contents: 'export default { AGate: {} };',
            loader: 'js',
          }))
        },
      },
    ],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  getDataStatus = compiled.exports.getDataStatus
})
interface Manifest {
  files: unknown[]
  [key: string]: unknown
}
const manifest = (): Manifest => JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
const desktopRequire = (name: string): unknown => {
  if (name === 'node:fs') return fs
  if (name === 'node:path') return path
  throw new Error('Unexpected desktop module')
}
function withManifest(value: Manifest) {
  let assetChecks = 0
  const source = JSON.stringify(value)
  const simulatedFs = {
    ...fs,
    existsSync(filename: string) {
      if (filename !== manifestPath) assetChecks++
      return true
    },
    readFileSync(filename: string, encoding: string) {
      assert.equal(filename, manifestPath)
      assert.equal(encoding, 'utf8')
      return source
    },
  }
  const status = getDataStatus(configuration, name => (name === 'node:fs' ? simulatedFs : desktopRequire(name)))
  return { status, assetChecks }
}

test('actual600-file workshop manifest accepts authored source data and still checks every declared file', () => {
  const actual = manifest()
  assert.equal(actual.files.length, 600)
  const binary = actual.files.filter(
    (name): name is string => typeof name === 'string' && /^source\/.*\.(?:pro|art|sec|mes)$/i.test(name),
  )
  assert.equal(binary.length, 32)
  assert.equal(
    binary.some(name => name.endsWith('.ART')),
    true,
  )
  const status = getDataStatus(configuration, desktopRequire)
  assert.equal(status.ready, true, status.message)
  assert.equal(status.ownedModule, true)
  assert.equal(status.moduleId, configuration.moduleId)
  assert.equal(status.mapId, configuration.developmentMap)
  const missing = 'source/pile-builder/0.sec',
    missingPath = path.join(dataPath, missing)
  const missingFs = {
    ...fs,
    existsSync(filename: import('node:fs').PathLike) {
      return filename === missingPath ? false : fs.existsSync(filename)
    },
  }
  const unavailable = getDataStatus(configuration, name => (name === 'node:fs' ? missingFs : desktopRequire(name)))
  assert.equal(unavailable.ready, false)
  assert.equal(unavailable.message, `Bundled workshop files are missing: ${missing}.`)
  const all = withManifest(actual)
  assert.equal(all.status.ready, true)
  assert.equal(all.assetChecks, actual.files.length)
})

test('new extensions stay under source and reject executables, unsafe paths, duplicates and oversized manifests without new legacy requirements', () => {
  for (const name of [
    'source/owned.PRO',
    'source/owned.art',
    'source/nested/owned.SEC',
    'source/nested/owned.MES',
    'source/ground/owned.MOB',
    'source/ground/native.MOBS',
    'source/town/owned.TMI',
    'source/town/owned.BMP',
    'source/jumps/MAP.JMP',
  ]) {
    const value = manifest()
    value.files.push(name)
    const { status, assetChecks } = withManifest(value)
    assert.equal(status.ready, true, name)
    assert.equal(assetChecks, value.files.length, name)
  }
  const rejected: unknown[] = [
    'owned.pro',
    'art/owned.ART',
    'Gfx/owned.art',
    'rules/owned.sec',
    'mes/owned.mes',
    'Source/owned.pro',
    'source-other/owned.art',
    'owned.mob',
    'maps/owned.mob',
    'source-other/owned.mob',
    'Source/owned.mob',
    'source/owned.mob.js',
    'owned.mobs',
    'maps/owned.mobs',
    'source-other/owned.mobs',
    'Source/owned.mobs',
    'source/owned.mobs.js',
    'owned.tmi',
    'Townmaps/owned.bmp',
    'Source/owned.tmi',
    'source-other/owned.bmp',
    'source/owned.tmi.js',
    'owned.jmp',
    'Source/map.jmp',
    'source/../outside.jmp',
    'source/owned.jmp.js',
    'source/owned.js',
    'source/owned.ts',
    'source/owned.cts',
    'source/owned.cjs',
    'source/owned.mjs',
    'source/owned.node',
    'source/owned.exe',
    'source/owned.dll',
    'source/owned.sh',
    'source/owned.scr',
    'source/owned.pro.js',
    'source/../outside.pro',
    'source/./owned.pro',
    'source//owned.pro',
    '/source/owned.pro',
    'source\\owned.pro',
    'C:/source/owned.pro',
    'source/owned\u0000.pro',
    'source/owned\u0001.pro',
    'source/owned.pro\n',
    17,
    null,
  ]
  for (const name of rejected) {
    const value = manifest()
    value.files.push(name)
    const { status, assetChecks } = withManifest(value)
    assert.equal(status.ready, false, String(name))
    assert.equal(status.message.includes('manifest is missing or invalid'), true, String(name))
    assert.equal(assetChecks, 0, String(name))
  }
  const duplicate = manifest()
  duplicate.files.push(duplicate.files[0])
  const duplicateResult = withManifest(duplicate)
  assert.equal(duplicateResult.status.ready, false)
  assert.equal(duplicateResult.assetChecks, 0)
  const oversized = manifest()
  oversized.files = Array.from({ length: 4097 }, (_, index) => `source/${index}.pro`)
  const oversizedResult = withManifest(oversized)
  assert.equal(oversizedResult.status.ready, false)
  assert.equal(oversizedResult.assetChecks, 0)
  const legacy = manifest()
  legacy.files = legacy.files.filter(name => typeof name === 'string' && !name.startsWith('source/'))
  const legacyResult = withManifest(legacy)
  assert.equal(legacyResult.status.ready, true, 'older asset-only manifests acquire no required binary source paths')
  assert.equal(legacyResult.assetChecks, legacy.files.length)
})

// Real filesystem readiness only: no Source payload, engine, world or renderer.
function looseMapFixture(t: import('node:test').TestContext) {
  const os = require('node:os') as typeof import('node:os')
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'openarcanum-loose-readiness-')),
    mapId = 'Authored Source map'
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  const put = (name: string, value: string) => {
    const filename = path.join(directory, name)
    fs.mkdirSync(path.dirname(filename), { recursive: true })
    fs.writeFileSync(filename, value)
    return filename
  }
  for (const name of [
    'gui/gui-images.css',
    'gui/gui-images.json',
    '16086.json',
    'archives/Prototypes.zip',
    'archives/Gfx.zip',
    'archives/Gfx-tiles.zip',
  ])
    put(name, '{}')
  fs.mkdirSync(path.join(directory, 'scripts/client/gui'), { recursive: true })
  const map = {
    width: 2000,
    height: 2000,
    startLocation: [84163, 90219],
    loadedSectorRegion: { x: 1313, y: 1407, width: 3, height: 4 },
    nonSpatialEntities: [],
  }
  const mapPath = `${mapId}/Map.json`,
    writeMap = (value: unknown = map) => put(mapPath, JSON.stringify(value))
  writeMap()
  for (let y = 1407; y <= 1410; y++)
    for (let x = 1313; x <= 1315; x++) put(`${mapId}/Sector/${x}/${y}/Sector.json`, JSON.stringify({ tiles: [] }))
  const options = { dataPath: directory, developmentMap: mapId, scriptsPath: path.join(directory, 'scripts') }
  return {
    directory,
    mapId,
    map,
    mapPath,
    put,
    writeMap,
    options,
    status: () => getDataStatus(options, desktopRequire),
  }
}

test('real loose map readiness accepts a complete declared absolute Source region without a map ZIP', t => {
  const f = looseMapFixture(t)
  assert.equal(fs.existsSync(path.join(f.directory, `archives/${f.mapId}.zip`)), false)
  const status = f.status()
  assert.equal(status.ready, true, status.message)
  assert.equal(status.mapId, f.mapId)
  assert.match(status.message, /have not been validated/, 'file readiness is not Source/campaign approval')
  assert.equal(fs.readdirSync(path.join(f.directory, 'archives')).length, 3)
})

test('real loose map readiness follows GameMap dimension reversal and supports bounded maps without a region', t => {
  const f = looseMapFixture(t)
  f.writeMap({ width: 4, height: 5, loadedSectorRegion: { x: 4, y: 1, width: 1, height: 1 }, startLocation: [256, 64] })
  f.put(`${f.mapId}/Sector/4/1/Sector.json`, '{"tiles":[]}')
  assert.equal(f.status().ready, true, 'runtime x fits converted height5, not width4')
  f.writeMap({ width: 2, height: 3 })
  for (let y = 0; y < 2; y++)
    for (let x = 0; x < 3; x++) f.put(`${f.mapId}/Sector/${x}/${y}/Sector.json`, '{"tiles":[]}')
  assert.equal(f.status().ready, true, 'small complete maps can retain the loader default center')
  fs.unlinkSync(path.join(f.directory, f.mapId, 'Sector/2/1/Sector.json'))
  assert.equal(f.status().ready, false, 'full finite declaration still needs every sector')
})

test('real loose map readiness refuses incomplete, malformed and unbounded declarations', t => {
  for (const fault of [
    'missing-map',
    'invalid-json',
    'oversized-map',
    'missing-sector',
    'sector-directory',
    'negative-region',
    'outside-region',
    'extra-region-key',
    'missing-start',
    'outside-start',
    'unsafe-size',
    'too-many-sectors',
  ]) {
    const f = looseMapFixture(t),
      sector = `${f.mapId}/Sector/1315/1410/Sector.json`
    if (fault === 'missing-map') fs.unlinkSync(path.join(f.directory, f.mapPath))
    if (fault === 'invalid-json') f.put(f.mapPath, '{')
    if (fault === 'oversized-map') f.put(f.mapPath, ' '.repeat(1024 * 1024 + 1))
    if (fault === 'missing-sector') fs.unlinkSync(path.join(f.directory, sector))
    if (fault === 'sector-directory') {
      fs.unlinkSync(path.join(f.directory, sector))
      fs.mkdirSync(path.join(f.directory, sector))
    }
    if (fault === 'negative-region')
      f.writeMap({ ...f.map, loadedSectorRegion: { ...f.map.loadedSectorRegion, x: -1 } })
    if (fault === 'outside-region')
      f.writeMap({ ...f.map, loadedSectorRegion: { ...f.map.loadedSectorRegion, x: 1999 } })
    if (fault === 'extra-region-key')
      f.writeMap({ ...f.map, loadedSectorRegion: { ...f.map.loadedSectorRegion, extra: 1 } })
    if (fault === 'missing-start') {
      const { startLocation: _start, ...rest } = f.map
      f.writeMap(rest)
    }
    if (fault === 'outside-start') f.writeMap({ ...f.map, startLocation: [0, 0] })
    if (fault === 'unsafe-size') f.writeMap({ ...f.map, width: Number.MAX_SAFE_INTEGER })
    if (fault === 'too-many-sectors') f.writeMap({ width: 1, height: 4097 })
    const status = f.status()
    assert.equal(status.ready, false, fault)
    assert.match(status.message, /Map\.json|Sector\.json/, fault)
  }
})

test('real archive-only map readiness remains compatible without reading or requiring a loose map', t => {
  const f = looseMapFixture(t),
    reads: string[] = []
  f.put(`archives/${f.mapId}.ZIP`, 'archive presence remains the existing readiness contract')
  fs.rmSync(path.join(f.directory, f.mapId), { recursive: true })
  const actualFs = {
    ...fs,
    readFileSync(filename: string, encoding: 'utf8') {
      reads.push(filename)
      return fs.readFileSync(filename, encoding)
    },
  }
  const status = getDataStatus(f.options, name => (name === 'node:fs' ? actualFs : desktopRequire(name)))
  assert.equal(status.ready, true, status.message)
  assert.deepEqual(reads, [])
})

test('complete real loose geometry cannot hide missing global retail readiness assets', t => {
  for (const missing of [
    'gui/gui-images.css',
    'gui/gui-images.json',
    '16086.json',
    'archives/Prototypes.zip',
    'archives/Gfx.zip',
    'archives/Gfx-tiles.zip',
    'scripts/client/gui',
  ]) {
    const f = looseMapFixture(t)
    fs.rmSync(path.join(f.directory, missing), { recursive: true })
    const status = f.status()
    assert.equal(status.ready, false, missing)
    assert.equal(status.message.includes(missing), true, status.message)
  }
})
