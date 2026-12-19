// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const scratchRoot = path.join(root, 'local-tmp')
const source = path.join(root, '@openarcanum/agate/src')
const workshopData = path.join(root, 'examples/inventory-workshop/data')
const { MAP_ID } = require('../../../examples/inventory-workshop/generate.cts')

let PROTOCOL: number
let parseModuleManifest: typeof import('../dist-types/shared/modules/ModuleManifest').parseModuleManifest
let resolveModuleLoadOrder: typeof import('../dist-types/shared/modules/ModuleManifest').resolveModuleLoadOrder
let satisfiesSemverRange: typeof import('../dist-types/shared/modules/ModuleManifest').satisfiesSemverRange
let resolveUnifiedRulesProfile: typeof import('../dist-types/server/authority/UnifiedRulesProfile').resolveUnifiedRulesProfile
let createAuthorityServer: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { AUTHORITY_PROTOCOL_VERSION as PROTOCOL } from './shared/AuthorityProtocol';
        export { parseModuleManifest, resolveModuleLoadOrder, satisfiesSemverRange } from './shared/modules/ModuleManifest.ts';
        export { resolveUnifiedRulesProfile } from './server/authority/UnifiedRulesProfile.ts';
        export { createAuthorityServer } from './server/authority/AuthorityServer.ts';
      `,
      resolveDir: source,
      sourcefile: 'module-manifest-b1-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(path.join(__dirname, 'module-manifest-b1-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'module-manifest-b1-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  PROTOCOL = compiled.exports.PROTOCOL
  parseModuleManifest = compiled.exports.parseModuleManifest
  resolveModuleLoadOrder = compiled.exports.resolveModuleLoadOrder
  satisfiesSemverRange = compiled.exports.satisfiesSemverRange
  resolveUnifiedRulesProfile = compiled.exports.resolveUnifiedRulesProfile
  createAuthorityServer = compiled.exports.createAuthorityServer
})

const baseManifest = (overrides: Record<string, unknown> = {}) => ({
  format: 'openarcanum-module',
  version: 1,
  id: 'openarcanum:base',
  name: 'Base Module',
  semver: '1.2.0',
  engineProtocol: [PROTOCOL, PROTOCOL],
  contentProfile: 'arcanum-1074-full-v1',
  rulesProfile: 'source-native-unified-v1',
  entryMapId: 'Arcanum1-024-fixed',
  maps: ['Arcanum1-024-fixed', 'Shrouded Hills-Panarii Temple Lev 1'],
  dependencies: [],
  conflicts: [],
  loadOrder: 0,
  ...overrides,
})

test('ModuleManifest resolves topological load order deterministically, checks semver/protocol/conflicts/cycles', () => {
  assert.equal(satisfiesSemverRange('1.2.3', '^1.2.0'), true)
  assert.equal(satisfiesSemverRange('2.0.0', '^1.2.0'), false)
  assert.equal(satisfiesSemverRange('1.2.9', '~1.2.0'), true)
  assert.equal(satisfiesSemverRange('1.3.0', '~1.2.0'), false)
  assert.equal(satisfiesSemverRange('1.5.0', '>=1.2.0'), true)

  const base = parseModuleManifest(baseManifest())
  const modA = parseModuleManifest(
    baseManifest({
      id: 'mod:quest-pack',
      name: 'Quest Pack',
      semver: '0.5.0',
      dependencies: [{ id: 'openarcanum:base', semverRange: '^1.0.0' }],
      loadOrder: 10,
    }),
  )
  const modB = parseModuleManifest(
    baseManifest({
      id: 'mod:balance-patch',
      name: 'Balance Patch',
      semver: '0.1.0',
      dependencies: [{ id: 'mod:quest-pack', semverRange: '>=0.5.0' }],
      loadOrder: 20,
    }),
  )

  // Input order does not change resolved load order or composite manifestHash.
  const order1 = resolveModuleLoadOrder([modB, base, modA], PROTOCOL)
  const order2 = resolveModuleLoadOrder([base, modA, modB], PROTOCOL)
  assert.deepEqual(
    order1.ordered.map(m => m.id),
    ['openarcanum:base', 'mod:quest-pack', 'mod:balance-patch'],
  )
  assert.equal(order1.manifestHash, order2.manifestHash)
  assert.match(order1.manifestHash, /^[a-f0-9]{64}$/)

  const unified = resolveUnifiedRulesProfile(base)
  assert.equal(unified.profile, 'source-native-unified-v1')
  assert.equal(unified.nativeCombat, true)
  assert.equal(unified.multiplayerCapable, true)

  // Missing dependency rejected.
  assert.throws(() => resolveModuleLoadOrder([modA], PROTOCOL), { code: 'MISSING_DEPENDENCY' })
  // Incompatible protocol rejected.
  assert.throws(() => resolveModuleLoadOrder([base], PROTOCOL + 1), { code: 'INCOMPATIBLE_ENGINE_PROTOCOL' })
  // Conflict rejected.
  const conflicting = parseModuleManifest(baseManifest({ id: 'mod:conflict', conflicts: ['openarcanum:base'] }))
  assert.throws(() => resolveModuleLoadOrder([base, conflicting], PROTOCOL), { code: 'MODULE_CONFLICT' })
  // Cycle rejected.
  const cycA = parseModuleManifest(
    baseManifest({ id: 'mod:cyc-a', dependencies: [{ id: 'mod:cyc-b', semverRange: '^1.0.0' }] }),
  )
  const cycB = parseModuleManifest(
    baseManifest({ id: 'mod:cyc-b', dependencies: [{ id: 'mod:cyc-a', semverRange: '^1.0.0' }] }),
  )
  assert.throws(() => resolveModuleLoadOrder([cycA, cycB], PROTOCOL), { code: 'DEPENDENCY_CYCLE' })
  // Path traversal rejected.
  assert.throws(() => parseModuleManifest(baseManifest({ scriptManifest: '../escape.json' })), {
    code: 'INVALID_MODULE_MANIFEST',
  })
})

test('AuthorityServer automatically loads, validates, and hashes module.json from dataPath', {
  timeout: 15000,
}, async t => {
  await fs.mkdir(scratchRoot, { recursive: true })
  const dataPath = await fs.mkdtemp(path.join(scratchRoot, 'agate-b1-module-'))
  await fs.cp(workshopData, dataPath, { recursive: true })
  t.after(() => fs.rm(dataPath, { recursive: true, force: true }))

  const manifest = baseManifest({
    id: 'openarcanum:inventory-workshop',
    name: 'Inventory Workshop',
    semver: '1.0.0',
    contentProfile: 'owned',
    rulesProfile: 'owned-workshop-v1',
    entryMapId: MAP_ID,
    maps: [MAP_ID],
  })
  await fs.writeFile(path.join(dataPath, 'module.json'), JSON.stringify(manifest, null, 2) + '\n')

  const server = createAuthorityServer({ dataPath, mapId: MAP_ID, tickMs: 25 })
  t.after(() => server.stop())
  await server.start()
  assert.equal(server.moduleManifest?.id, 'openarcanum:inventory-workshop')
  assert.equal(
    server.moduleManifestHash,
    resolveModuleLoadOrder([parseModuleManifest(manifest)], PROTOCOL).manifestHash,
  )
  assert.equal(server.unifiedRules.profile, 'owned-workshop-v1')
  assert.equal(server.unifiedRules.multiplayerCapable, true)
})
