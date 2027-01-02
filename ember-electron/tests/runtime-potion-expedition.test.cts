// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
interface RuntimeTestConfiguration {
  moduleId?: string
  developmentMap?: string
  dataPath?: string
  moduleManifestPath?: string
  scriptManifestPath?: string
}
interface RuntimeTestStatus {
  ready: boolean
  ownedModule?: boolean
  moduleId?: string
  mapId?: string
  message: string
}
type RuntimeTestRequire = (name: string) => unknown
let api: {
  getDataStatus(configuration: RuntimeTestConfiguration, requireNode: RuntimeTestRequire | null): RuntimeTestStatus
}
before(async () => {
  const root = path.resolve(__dirname, '../..'),
    { build } = await import('esbuild')
  const result = await build({
    entryPoints: [path.join(root, 'app/lib/runtime.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    plugins: [
      {
        name: 'owned-runtime-config',
        setup(builder) {
          builder.onResolve({ filter: /^open-arcanum\/config\/environment$/ }, () => ({
            path: 'config',
            namespace: 'owned-runtime',
          }))
          builder.onLoad({ filter: /.*/, namespace: 'owned-runtime' }, () => ({
            contents: 'export default {AGate:{}}',
            loader: 'js',
          }))
        },
      },
    ],
  })
  const Ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] }
  const compiled = new Ctor(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Ctor._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
/** Independent DATA-only census. No original bytes, executable suppliers or
 * runtime module are loaded by these readiness checks. */
function fixture() {
  const root = '/owned-private-candidate',
    data = root + '/data',
    digest = 'a'.repeat(64)
  const names = [
    '16086.json',
    'rules/Creation.json',
    'rules/CharacterSkills.json',
    'rules/Travel.json',
    'rules/Combat.json',
    'rules/Equipment.json',
    'rules/Progression.json',
    'rules/AiProfiles.json',
    'rules/Conversations.json',
    'rules/ScriptBindings.json',
    'rules/ScriptModule.json',
    'rules/OriginalPotions.json',
    'rules/OriginalScriptEyeCandy.json',
    'rules/MagicTech.json',
    'rules/ItemDecay.json',
    'rules/OwnedInventoryGeometry.json',
    'scripts/manifest.json',
    'Portraits/Owned-0-0.png',
    'Gfx/2D/Critter/Human/Female/Coat/None/Unarmed/Stand/Meta.json',
    'Gfx/2D/Tile/tiles.json',
    'Gfx/2D/Tile/tiles.png',
    'archives/Prototypes.zip',
    'archives/Gfx.zip',
    'Travel camp/Sector/0/0/Container/owned-travel-armory.json',
    'Travel camp/Sector/0/0/Container/owned-travel-storage.json',
    'Travel expedition/Sector/0/0/Container/owned-travel-relic-box.json',
    'Travel expedition/Sector/0/0/Generic/owned-travel-relic.json',
    'Travel camp/Sector/0/0/Npc/owned-travel-guide.mob.json',
    'Travel expedition/Sector/0/0/Npc/owned-travel-hostile.mob.json',
    'source/Potions/scr/owned-potion.scr',
    'source/Potions/owned.pro',
    'source/Effects/owned.ART',
    'scripts/modules/scripts/owned-potion.0123456789abcdef.cjs',
    'scripts/modules/helpers/owned-helper.1123456789abcdef.mjs',
    'scripts/source/scripts/owned-potion.2123456789abcdef.ts',
    'scripts/source/symbols/OwnedSymbols.3123456789abcdef.ts',
    'scripts/.typecheck.json',
  ]
  for (const map of ['Travel camp', 'Travel expedition'])
    names.push(`${map}/Map.json`, `${map}/Sector/0/0/Sector.json`, `archives/${map}.zip`)
  for (const id of [10094, 10154, 10155, 10156]) names.push(`Prototypes/Food/${id}.json`)
  for (const [id, map] of [
    [10094, 'Travel camp'],
    [10155, 'Travel camp'],
    [10154, 'Travel expedition'],
    [10156, 'Travel expedition'],
  ]) {
    names.push(`${map}/Sector/0/0/Food/private-potion-${id}.json`)
  }
  const configuration = {
    moduleId: 'potion-expedition',
    developmentMap: 'Travel camp',
    dataPath: data,
    moduleManifestPath: root + '/module.json',
    scriptManifestPath: data + '/scripts/manifest.json',
  }
  const manifest = {
    format: 'openarcanum-private-research-workshop',
    version: 1,
    id: 'potion-expedition',
    name: 'Created-character potion expedition',
    mapId: 'Travel camp',
    data: 'data',
    spawn: [3, 5],
    redistribution: 'local suppliers only; do not redistribute retail data',
    scope: 'Owned fixture; no retail suppliers.',
  }
  const report = {
    format: 'openarcanum-potion-expedition-staging',
    version: 1,
    completed: true,
    mapId: 'Travel camp',
    mapIds: ['Travel camp', 'Travel expedition'],
    originalInputsUnchanged: true,
    potionIdentity: digest,
    fxIdentity: digest,
    files: names.map(name => ({ path: name, bytes: 1, sha256: digest })),
  }
  const scripts = {
    apiVersion: 1,
    scripts: [
      {
        id: 'owned:potion',
        realm: 'server',
        source: 'source/scripts/owned-potion.2123456789abcdef.ts',
        compiled: 'modules/scripts/owned-potion.0123456789abcdef.cjs',
      },
    ],
  }
  const available = new Set([
    root + '/module.json',
    root + '/staging-report.json',
    ...names.map(name => data + '/' + name),
  ])
  const reads: string[] = [],
    probes: string[] = [],
    sizes = new Map<string, number>()
  const text = (name: string) =>
    JSON.stringify(
      name === root + '/module.json' ? manifest : name === root + '/staging-report.json' ? report : scripts,
    )
  const requireNode = (name: string) => {
    if (name === 'node:path') return path
    if (name !== 'node:fs') throw Error('Readiness must not require executable modules: ' + name)
    return {
      existsSync(name: string) {
        probes.push(name)
        return available.has(name)
      },
      statSync(name: string) {
        if (!available.has(name)) throw Error('Missing metadata')
        return { isFile: () => true, isDirectory: () => false, size: sizes.get(name) ?? Buffer.byteLength(text(name)) }
      },
      readFileSync(name: string) {
        reads.push(name)
        return text(name)
      },
      readdirSync() {
        throw Error('Readiness must not enumerate retail archives')
      },
    }
  }
  return { root, data, names, configuration, manifest, report, scripts, available, reads, probes, sizes, requireNode }
}
test('private potion expedition readiness preserves its module/map and reports imported provenance without executing listed scripts', () => {
  const f = fixture(),
    status = api.getDataStatus(f.configuration, f.requireNode)
  assert.equal(status.ready, true)
  assert.equal(status.ownedModule, true)
  assert.equal(status.moduleId, 'potion-expedition')
  assert.equal(status.mapId, 'Travel camp')
  assert.match(status.message, /locally imported private/)
  assert.match(status.message, /authority validates/)
  assert.equal(status.message.includes('No original game data'), false)
  assert.equal(f.probes.length, f.names.length)
  assert.equal(
    f.probes.every(name => name.startsWith(f.data + '/')),
    true,
  )
  assert.deepEqual(f.reads, [
    f.configuration.moduleManifestPath,
    f.root + '/staging-report.json',
    f.configuration.scriptManifestPath,
  ])
  const desktop = api.getDataStatus(f.configuration, null)
  assert.equal(desktop.ready, false)
  assert.equal(desktop.mapId, 'Travel camp')
  assert.match(desktop.message, /desktop runtime/)
})
test('missing declared files and concealed required potion/creation/clock or compiled script files fail closed', () => {
  for (const name of [
    'rules/Creation.json',
    'rules/CharacterSkills.json',
    'rules/OriginalPotions.json',
    'rules/MagicTech.json',
    'rules/OriginalScriptEyeCandy.json',
    'rules/ItemDecay.json',
    'scripts/modules/scripts/owned-potion.0123456789abcdef.cjs',
    'source/Effects/owned.ART',
  ]) {
    const f = fixture()
    f.available.delete(f.data + '/' + name)
    const status = api.getDataStatus(f.configuration, f.requireNode)
    assert.equal(status.ready, false)
    assert.equal(status.message.includes(name), true)
  }
  for (const name of [
    'rules/Creation.json',
    'rules/OriginalPotions.json',
    'scripts/source/scripts/owned-potion.2123456789abcdef.ts',
  ]) {
    const f = fixture()
    f.report.files = f.report.files.filter(row => row.path !== name)
    assert.equal(api.getDataStatus(f.configuration, f.requireNode).ready, false)
    assert.deepEqual(f.probes, [])
  }
})
test('private expedition metadata cannot redirect the data/script roots or masquerade as an owned-only workshop', () => {
  for (const change of [
    'format',
    'module',
    'map',
    'data',
    'spawn',
    'notice',
    'config-root',
    'script-root',
    'incomplete',
  ]) {
    const f = fixture()
    if (change === 'format') f.manifest.format = 'openarcanum-owned-module'
    if (change === 'module') f.manifest.id = 'inventory-workshop'
    if (change === 'map') f.manifest.mapId = 'Other'
    if (change === 'data') f.manifest.data = '../other'
    if (change === 'spawn') f.manifest.spawn = [9, 9]
    if (change === 'notice') f.manifest.redistribution = 'all bundled and redistributable'
    if (change === 'config-root') f.configuration.dataPath = '/unrelated/data'
    if (change === 'script-root') f.configuration.scriptManifestPath = '/unrelated/scripts/manifest.json'
    if (change === 'incomplete') f.report.completed = false
    assert.equal(api.getDataStatus(f.configuration, f.requireNode).ready, false, change)
    assert.deepEqual(f.probes, [])
  }
})
test('private census rejects duplicate/escaping/unscoped executable paths and invalid row sizes before asset probes', () => {
  for (const name of [
    '../escape.json',
    '/absolute.json',
    'source/../escape.pro',
    'outside.scr',
    'source/game.exe',
    'scripts/run.cjs',
    'scripts/modules/unhashed.cjs',
    'scripts/source/unhashed.ts',
    'scripts/start.js',
    'source/code.ts',
  ]) {
    const f = fixture()
    f.report.files.push({ path: name, bytes: 1, sha256: 'a'.repeat(64) })
    assert.equal(api.getDataStatus(f.configuration, f.requireNode).ready, false, name)
    assert.deepEqual(f.probes, [])
  }
  for (const fault of ['duplicate', 'zero', 'oversized', 'aggregate', 'digest', 'count']) {
    const f = fixture()
    if (fault === 'duplicate') f.report.files.push({ ...f.report.files[0]! })
    if (fault === 'zero') f.report.files[0]!.bytes = 0
    if (fault === 'oversized') f.report.files[0]!.bytes = 64 * 1024 * 1024 + 1
    if (fault === 'aggregate') for (let i = 0; i < 5; i++) f.report.files[i]!.bytes = 64 * 1024 * 1024
    if (fault === 'digest') f.report.files[0]!.sha256 = 'invalid'
    if (fault === 'count')
      f.report.files = Array.from({ length: 16385 }, (_, index) => ({
        path: `extra/${index}.json`,
        bytes: 1,
        sha256: 'a'.repeat(64),
      }))
    assert.equal(api.getDataStatus(f.configuration, f.requireNode).ready, false, fault)
    assert.deepEqual(f.probes, [])
  }
})
test('metadata bounds reject before reads and a script manifest cannot execute a source supplier or escape its census', () => {
  for (const name of ['module.json', 'staging-report.json']) {
    const f = fixture()
    f.sizes.set(f.root + '/' + name, 33 * 1024 * 1024)
    assert.equal(api.getDataStatus(f.configuration, f.requireNode).ready, false)
    assert.equal(f.reads.includes(f.root + '/' + name), false)
  }
  for (const compiled of [
    '../outside.cjs',
    'source/scripts/owned-potion.2123456789abcdef.ts',
    'modules/missing.0123456789abcdef.cjs',
  ]) {
    const f = fixture()
    f.scripts.scripts[0]!.compiled = compiled
    assert.equal(api.getDataStatus(f.configuration, f.requireNode).ready, false)
    assert.deepEqual(f.probes, [])
  }
})
test('old owned modules still reject compiled scripts in their ordinary asset manifests', () => {
  const manifest = structuredClone(require('../../examples/inventory-workshop/module.json')) as { files: string[] }
  const configuration = {
    moduleId: 'inventory-workshop',
    developmentMap: 'Inventory workshop',
    dataPath: '/owned/data',
    moduleManifestPath: '/owned/module.json',
  }
  const available = new Set(['/owned/module.json', ...manifest.files.map(name => '/owned/data/' + name)]),
    probes: string[] = []
  const requireNode = (name: string) =>
    name === 'node:path'
      ? path
      : {
          existsSync(name: string) {
            probes.push(name)
            return available.has(name)
          },
          readFileSync() {
            return JSON.stringify(manifest)
          },
        }
  assert.equal(api.getDataStatus(configuration, requireNode).ready, true)
  probes.length = 0
  manifest.files.push('scripts/modules/owned.0123456789abcdef.cjs')
  assert.equal(api.getDataStatus(configuration, requireNode).ready, false)
  assert.deepEqual(probes, ['/owned/module.json'])
  const status = api.getDataStatus({ moduleId: '../unknown' }, requireNode)
  assert.equal(status.ready, false)
  assert.match(status.message, /Unknown bundled module/)
})
