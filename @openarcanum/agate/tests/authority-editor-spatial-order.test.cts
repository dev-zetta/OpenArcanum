// SPDX-License-Identifier: GPL-3.0-or-later
// Owned editor-MOB/SEC/PRO bytes, genuine GameMap/Sector loading and Manager leases.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
const fixtures =
  require('../../asset-converter/lib/__tests__/fixtures/original-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-ground-census.cts').OwnedOriginalGroundCensusFixtures
const writer =
  require('../../asset-converter/dist/src/maps/OriginalRegionWriter.cjs') as typeof import('../../asset-converter/lib/src/maps/OriginalRegionWriter.cjs')
const objects =
  require('@openarcanum/original-formats/maps/OriginalObject') as typeof import('@openarcanum/original-formats/maps/OriginalObject')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/AuthorityEditorSpatialOrder';
    export * from './server/authority/AuthorityInitialSpatialOrder'; export * from './server/authority/AuthorityReferenceUniverse';
    export * from './server/authority/OriginalGroundSources'; export * from './server/authority/OriginalGroundReferences';
    export * from './server/authority/OriginalRuntimeReferences'; export * from './server/authority/AuthorityWorldScope';
    export {default as References} from './server/authority/AuthorityRuntimeReferences'; export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as Manager} from './shared/entity/Manager'; export {default as GameMap} from './shared/map/GameMap';
    export {default as Sector} from './shared/map/Sector';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-editor-spatial-order.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
interface Settings {
  capture?: boolean
  noPlayerPlacement?: boolean
  nonSpatial?: boolean
  emptySector?: boolean
  reverseFiles?: boolean
}
async function fixture(t: import('node:test').TestContext, settings: Settings = {}) {
  const authored = fixtures.createOriginalGroundCensusFixture(),
    options = { ...authored.options, includeGroundCensus: true }
  // This local source-byte edit precedes conversion/admission. The ordinary
  // fixture intentionally retains a held object outside its loaded SEC; the
  // successful editor policy instead observes that genuine held allocation in
  // the loaded SEC, while still omitting Inventory from loaded ground links.
  if (!settings.nonSpatial)
    options.mobileSources = options.mobileSources.map(row => {
      if (!row.sourceEntry.endsWith(`${fixtures.HELD}.mob`)) return row
      const record = objects.parseOriginalObject(row.bytes, { storage: 'mobile', sourceEntry: row.sourceEntry })
      return {
        sourceEntry: row.sourceEntry,
        bytes: objects.encodeOriginalObject({
          ...record,
          fields: { ...record.fields, LOCATION: { kind: 'int64', high: 131, low: 260 } },
        }),
      }
    })
  if (settings.emptySector) {
    // The independently authored legacy SEC header/ground/facade prefix is
    // 4 +4096*4 +8 bytes; an empty supplier has only a zero object footer.
    const original = options.sectorSources[0]!,
      empty = Buffer.concat([Buffer.from(original.bytes).subarray(0, 4 + 4096 * 4 + 8), Buffer.alloc(4)])
    options.sectorSources = [
      ...options.sectorSources,
      {
        sourceEntry: original.sourceEntry.replace(/[^/]+\.sec$/, `${(4n + (3n << 26n)).toString()}.sec`),
        bytes: empty,
      },
    ]
    options.loadedSectorRegion = { ...options.loadedSectorRegion!, width: 2 }
  }
  const output = writer.prepareOriginalRegion(options),
    census: any = output.groundCensus!,
    files = new Map<string, Buffer>([...output.files].map(([name, bytes]) => [name, Buffer.from(bytes)]))
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sourceDirectory = 'OriginalGround/Owned/editor-mobiles',
    suppliers = [...options.sectorSources, ...options.mobileSources, ...authored.bundle.prototypeSources].map(
      (row, i) => ({
        ...put(
          row.sourceEntry.endsWith('.mob')
            ? `${sourceDirectory}/${row.sourceEntry.slice(row.sourceEntry.lastIndexOf('/') + 1)}`
            : `OriginalGround/Owned/editor/${i}.bin`,
          row.bytes,
        ),
        sourceEntry: row.sourceEntry,
      }),
    )
  const descriptor = {
    format: 'openarcanum-original-ground-sources',
    version: 1,
    maps: [
      {
        mapId: fixtures.MAP,
        sourceDirectory,
        census: put(`${fixtures.MAP}/OriginalGroundCensus.json`, census),
        sources: suppliers,
      },
    ],
  }
  const events = new EventEmitter(),
    logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  let editor: any, initial: any, baseline: any, runtime: any, references: any
  const ledgers: any[] = []
  const listing = [...files.keys()],
    assetLoader = {
      async loadJsonFile(name: string) {
        const value = files.get(name)
        return value ? JSON.parse(value.toString()) : null
      },
      async findDirs(prefix: string) {
        return [
          ...new Set(
            listing
              .filter(name => name.startsWith(prefix) && name.slice(prefix.length).includes('/'))
              .map(name => name.slice(prefix.length).split('/')[0]),
          ),
        ]
      },
      async findFiles(prefix: string, extension: string) {
        const names = listing.filter(
          name =>
            name.startsWith(prefix + '/') && !name.slice(prefix.length + 1).includes('/') && name.endsWith(extension),
        )
        return settings.reverseFiles ? names.reverse() : names
      },
    }
  const game: any = { options: { headless: true }, events, assetLoader },
    manager = new api.Manager(game),
    acquisition = manager.beginInitialSpatialAcquisition(),
    maps = new Map<string, any>(),
    world: any = { gameEngine: game, entityManager: manager, events, maps }
  game.world = world
  t.after(() => {
    try {
      for (const ledger of ledgers) ledger.dispose()
      references?.dispose()
      editor?.dispose()
      initial?.dispose()
      runtime?.dispose()
      baseline?.dispose()
      manager.disposeInitialSpatialAcquisition(acquisition)
      for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
      files.clear()
      events.removeAllListeners()
    } finally {
      if (logger) Object.defineProperty(globalThis, 'lll', logger)
      else Reflect.deleteProperty(globalThis, 'lll')
    }
  })
  for (const row of output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  const pcFile = 'owned/editor-pc.json',
    pc = {
      Base: { type: 'Pc', prototype: 16086, location: [130, 258], offset: [0, 0], flags: [] },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
      Spell: { flags: [] },
    }
  put(pcFile, pc)
  await manager.loadPrototype('16086', pcFile)
  const map = new api.GameMap(world, fixtures.MAP)
  maps.set(map.id, map)
  await map.load(fixtures.MAP)
  const sourceEntities = [...manager.entities.values()],
    entries = sourceEntities.map(entity => ({ entity, role: 'source' }))
  const player = await manager.newEntity('0', {
    Base: { prototype: 16086 },
    Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
  })
  player.sourcePath = '16086.json'
  player.map = map
  if (!settings.noPlayerPlacement) map.getSectorFromLocation(player.base.location).addEntity(player)
  api.bindAuthorityWorld(maps, map)
  const sources = await api.loadOriginalGroundSources(descriptor, {
    world: () => [...entries, { entity: player, role: 'controlled-prototype' }],
    region: (id: string) => (id === map.id ? map.loadedSectorRegion : null),
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      const value = files.get(name)
      return value ? JSON.parse(value.toString()) : undefined
    },
    async listFiles(directory: string, extension: string) {
      assert.equal(directory, sourceDirectory)
      assert.equal(extension, '.mob')
      return suppliers.filter(row => row.path.startsWith(directory + '/')).map(row => row.path)
    },
  })
  const allEntities = [...sourceEntities, player]
  baseline = api.captureOriginalGroundReferences(sources, manager, allEntities)
  runtime = api.captureOriginalRuntimeReferences(sources, baseline, manager, allEntities)
  const initialRows = api.captureOriginalRuntimeInitialRows(runtime)
  initial = api.captureAuthorityReferenceInitialWorld({
    manager,
    maps,
    player,
    modernInitial: sourceEntities,
    sourceRows: initialRows,
    contentIdentity: 'a'.repeat(64),
  })
  const config = { manager, maps, player, sources, initialRows, acquisition },
    f: any = {
      manager,
      maps,
      map,
      player,
      sources,
      sourceEntities,
      initialRows,
      acquisition,
      initial,
      config,
      census,
      output,
      files,
      capture(overrides: any = {}) {
        editor = api.captureAuthorityEditorSpatialOrder({ ...config, ...overrides })
        f.editor = editor
        return editor
      },
      boot() {
        const spatial = api.captureAuthorityInitialSpatialOrder({ manager, maps, player, initial, initialRows, editor })
        references ??= new api.References({
          manager,
          maps,
          universe: api.captureAuthorityReferenceUniverse({ initial }),
          initialRows,
          contentIdentity: 'a'.repeat(64),
          namespace: '5'.repeat(32),
          currentMap: () => ({ mapId: map.id, nativeMapId: 1 }),
        })
        const insertions = spatial.finish(references),
          ledger = new api.Ground({
            manager,
            maps,
            player,
            references,
            initialRows,
            editor,
            modernInsertions: insertions,
          })
        ledgers.push(ledger)
        return { ledger, references, insertions }
      },
    }
  if (settings.capture !== false) f.capture()
  return f
}
const sourcePaths = (references: any, handles: readonly any[]) =>
  handles.map(handle => references.resolve(handle).entity.sourcePath)

test('genuine editor placements retain physical acquisition order, F20 ties, Inventory absence and explicit empty SEC coverage', async t => {
  const f = await fixture(t, { emptySector: true, reverseFiles: true }),
    maps = api.readAuthorityEditorSpatialOrder(f.editor, f.initialRows, f.manager, f.player),
    map = maps[0]
  assert.equal(f.editor.profile, 'authority-editor-acquired-spatial-order-v1')
  assert.equal(Object.isFrozen(f.editor.maps), true)
  assert.equal(map.sectors.length, 2)
  assert.equal(map.sectors.find((row: any) => row.sector[0] === 3).loaded.length, 0)
  const sector = f.map.getSector(2, 4),
    observed = [...sector.entities.values()].filter((actor: any) => actor !== f.player),
    byPath = new Map<string, any>(f.editor.objects.map((row: any) => [row.sourcePath, row]))
  assert.equal(observed.length, f.sourceEntities.length)
  assert.deepEqual(
    map.find.find((row: any) => row.sector[0] === 2).rows,
    observed.map((actor: any) => byPath.get(actor.sourcePath).key).reverse(),
  )
  const tied = observed.filter(
    (actor: any) => actor.base.type === 'Container' && actor.base.location.x === 129 && actor.base.location.y === 257,
  )
  assert.equal(tied.length, 2, 'the raw SEC local coordinate1,1 projects to actual129,257')
  const bucket = map.sectors
    .find((row: any) => row.sector[0] === 2)
    .loaded.find((row: any) => row.location[0] === 129 && row.location[1] === 257)
  assert.deepEqual(
    bucket.rows,
    tied.map((actor: any) => byPath.get(actor.sourcePath).key),
    'ordinary equal F20 keys retain genuine acquisition order',
  )
  const { ledger, references, insertions } = f.boot()
  assert.equal(insertions.length, 1)
  assert.equal(insertions[0].actor === f.player, true)
  assert.deepEqual(
    sourcePaths(references, ledger.queryLoaded({ mapId: f.map.id, location: [129, 257] }, 4, 0)),
    tied.map((actor: any) => actor.sourcePath),
  )
  assert.deepEqual(
    sourcePaths(references, ledger.queryLoaded({ mapId: f.map.id, location: [129, 257] }, 4, 3)),
    tied.filter((actor: any) => !actor.base.flags.hasAny(['Destroyed', 'Off'])).map((actor: any) => actor.sourcePath),
  )
  const heldPath = f.census.objects.find((row: any) => row.sourceEntry.endsWith(`${fixtures.HELD}.mob`)).relativePath,
    held = observed.find((actor: any) => actor.sourcePath === heldPath)
  assert.equal(held.base.flags.has('Inventory'), true)
  assert.equal(
    sourcePaths(references, ledger.queryLoaded({ mapId: f.map.id, location: [131, 260] }, 0x7fe0, 0)).includes(
      held.sourcePath,
    ),
    false,
  )
  assert.deepEqual(sourcePaths(references, ledger.queryFind({ mapId: f.map.id, sector: [2, 4] })), [
    '16086.json',
    ...observed.map((actor: any) => actor.sourcePath).reverse(),
  ])
  const snapshot = ledger.snapshot(),
    restore = ledger.prepareRestore(snapshot)
  restore.preflightApply()
  restore.apply()
  assert.deepEqual(ledger.snapshot().loaded, snapshot.loaded)
  assert.deepEqual(ledger.snapshot().find, snapshot.find)
  restore.preflightRollback()
  restore.rollback()
  assert.deepEqual(ledger.snapshot().loaded, snapshot.loaded)
  const prior = tied[0].base.location.x
  tied[0].base.location.x++
  assert.throws(
    () => ledger.queryLoaded({ mapId: f.map.id, location: [129, 257] }, 4, 0),
    /pose|spatial|source|changed/,
  )
  tied[0].base.location.x = prior
  assert.equal(
    ledger.queryLoaded({ mapId: f.map.id, location: [129, 257] }, 4, 0).length,
    2,
    'repair permits a fresh query; editor admission is not a cached review',
  )
})
test('copied and foreign editor boundaries cannot create another world initial link authority', async t => {
  const f = await fixture(t),
    g = await fixture(t)
  assert.throws(
    () => api.readAuthorityEditorSpatialOrder({ ...f.editor }, f.initialRows, f.manager),
    /foreign|disposed/,
  )
  assert.throws(
    () => api.readAuthorityEditorSpatialOrder(f.editor, g.initialRows, g.manager, g.player),
    /foreign|disposed/,
  )
  assert.throws(
    () =>
      api.captureAuthorityInitialSpatialOrder({
        manager: f.manager,
        maps: f.maps,
        player: f.player,
        initial: f.initial,
        initialRows: f.initialRows,
        editor: { ...f.editor },
      }),
    /foreign|disposed/,
  )
})
test('duplicate genuine successful acquisitions, missing controlled observation and undeclared SEC coverage refuse', async t => {
  for (const fault of ['duplicate', 'missing-player', 'coverage']) {
    const f = await fixture(t, { capture: false, noPlayerPlacement: fault === 'missing-player' })
    if (fault === 'duplicate') {
      const actor = f.sourceEntities[0],
        sector = f.map.getSectorFromLocation(actor.base.location)
      sector.entities.delete(actor.id)
      sector.addEntity(actor)
    }
    if (fault === 'coverage') f.map.loadedSectorRegion = { ...f.map.loadedSectorRegion, width: 2 }
    assert.throws(() => f.capture(), /unique|duplicates|omits|coverage|all declared/)
    assert.throws(() => f.manager.closeInitialSpatialAcquisition(f.acquisition), /foreign|closed/)
  }
})
test('a genuine held nonspatial source requires another policy and cannot be inferred from the final ECS registry', async t => {
  const f = await fixture(t, { capture: false, nonSpatial: true })
  assert.equal(
    f.sources.maps[0].proof.objects.some((row: any) => row.census.nonSpatialInventory),
    true,
  )
  assert.throws(() => f.capture(), /nonspatial|metadata-only/)
})
test('changed observed pose and genuine pooled controlled ABA reject before editor capture', async t => {
  for (const kind of ['pose', 'allocation']) {
    const f = await fixture(t, { capture: false })
    if (kind === 'pose') f.sourceEntities[0].base.location.x++
    else {
      const old = f.player
      f.manager.removeEntity(old)
      const next = await f.manager.newEntity('0', { Base: { prototype: 16086 } })
      next.sourcePath = '16086.json'
      next.map = f.map
      f.config.player = next
      assert.equal(next === old, true, 'actual Manager repools the same Entity reference')
    }
    assert.throws(() => f.capture(), /changed|differs|lease|allocation|pose/)
  }
})
test('consumed Sector observations and disposed editor or acquisition lifetime cannot be reused', async t => {
  const f = await fixture(t)
  assert.throws(() => f.map.getSector(2, 4).takeInitialSpatialAcquisitions(f.acquisition), /consumed|unavailable/)
  f.editor.dispose()
  f.editor.dispose()
  assert.throws(() => api.readAuthorityEditorSpatialOrder(f.editor, f.initialRows, f.manager), /disposed/)
  const g = await fixture(t)
  g.manager.disposeInitialSpatialAcquisition(g.acquisition)
  assert.throws(() => api.readAuthorityEditorSpatialOrder(g.editor, g.initialRows, g.manager), /disposed/)
})

export type {}
