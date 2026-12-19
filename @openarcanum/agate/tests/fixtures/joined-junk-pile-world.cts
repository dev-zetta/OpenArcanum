// SPDX-License-Identifier: GPL-3.0-or-later
// Owned encoded suppliers composed through real map and world services.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const path = require('node:path') as typeof import('node:path')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const repo = path.resolve(__dirname, '../../../..'),
  fixtureRoot = path.join(repo, '@openarcanum/agate/tests/fixtures')
const { originalMerchantInventoryFixture } = require(path.join(fixtureRoot, 'original-merchant-inventory.cts'))
const { originalStartupFixture } = require(path.join(fixtureRoot, 'original-startup.cts'))
const { originalInventoryRecipesFixture } = require(path.join(fixtureRoot, 'original-inventory-recipes.cts'))
const { originalContainerBirthSourceFixture } = require(path.join(fixtureRoot, 'authority-container-births.cts'))
const { originalItemBirthTerrainFixture } = require(path.join(fixtureRoot, 'original-item-birth-terrain.cts'))
const writer = require(path.join(repo, '@openarcanum/asset-converter/dist/src/maps/OriginalRegionWriter.cjs'))
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const mapFormats =
  require('@openarcanum/original-formats/maps/OriginalMap') as typeof import('@openarcanum/original-formats/maps/OriginalMap')
const groundFormats =
  require('@openarcanum/original-formats/maps/OriginalGroundArt') as typeof import('@openarcanum/original-formats/maps/OriginalGroundArt')
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const MAP = 'Owned',
  POINT = Object.freeze([3, 4] as const)

/** Compose the existing authored native suppliers through the real region
 * writer and GameMap/Sector loader. The catalogue fixtures' temporary records
 * are only source builders; all authority readers below receive real Entities.
 * Prototype overrides finish BEFORE any reference/source lifetime is captured.
 */
async function joinedJunkPileFixture(
  api: any,
  t: import('node:test').TestContext,
  settings: { itemFlags?: number } = {},
) {
  const merchantSource = await originalMerchantInventoryFixture(api, { runtimeInventoryProfile: true }),
    startupSource = originalStartupFixture(api),
    startup = await startupSource.load(),
    containerSource = originalContainerBirthSourceFixture(api),
    containerCatalog = await containerSource.load(),
    recipeSource = originalInventoryRecipesFixture(api),
    terrainSource = originalItemBirthTerrainFixture(api)
  // The narrow birth fixture needs only metadata selectors0/200. Loading its
  // complete SEC through the real map renderer also needs the nonflippable
  // selectors. One owned MES supplies BOTH conversion and birth witnesses.
  const tileNames = Buffer.from('{0}{own 5}\n{100}{own 5}\n{200}{own 5}\n{300}{own 5}'),
    terrainProofs = new Map<string, any>()
  const terrain = {
    inputAt(mapId: string, point: [number, number]) {
      return {
        ...terrainSource.inputAt(mapId, point),
        tileNames: { bytes: tileNames, sourceEntry: 'art/tile/tilename.mes', sha256: hash(tileNames) },
      }
    },
    terrainAt(mapId: string, point: [number, number]) {
      const key = JSON.stringify([mapId, point])
      let proof = terrainProofs.get(key)
      if (!proof) {
        proof = api.captureOriginalItemBirthTerrain(terrain.inputAt(mapId, point))
        terrainProofs.set(key, proof)
      }
      return proof
    },
  }
  // Source variant, before encoding/loading: ordinary weight adjustment is
  // exactly zero. No provider invents a character aptitude result at runtime.
  for (const basic of recipeSource.basics)
    recipeSource.replacePrototype(basic, (row: any) => {
      row.fields.ITEM_MAGIC_WEIGHT_ADJ = 0
    })
  if (settings.itemFlags !== undefined)
    recipeSource.replacePrototype(10057, (row: any) => {
      row.fields.ITEM_FLAGS = settings.itemFlags
    })
  const itemCatalog = await recipeSource.load(),
    source = merchantSource
  const json = (file: string) => JSON.parse(source.files.get(file)!.toString('utf8'))
  const prototypes = [
    ...source.generatorDocument.prototypes,
    ...source.descriptor.prototypes,
    source.stock.prototype,
    ...source.generatorDocument.reviewedUnlistedItems.map((row: any) => row.prototype),
  ]
  const prototypeSources = new Map<number, any>(),
    art = new Map<number, any>()
  for (const row of prototypes)
    if (!prototypeSources.has(row.prototypeId)) {
      const bytes = source.files.get(row.source.path)!,
        record = formats.parseOriginalPrototype(bytes, json(row.facts.path).sourceEntry)
      prototypeSources.set(row.prototypeId, { bytes, record })
      const visual = json(row.runtime.path).Visual?.classes?.current
      if (visual) art.set(visual.rawId >>> 0, visual)
    }
  const members = [
    source.generatorDocument.seed,
    ...source.generatorDocument.children,
    ...source.generatorDocument.reviewedUnlistedItems,
    source.stock,
    ...source.descriptor.stockItems,
  ]
  for (const row of members) {
    const visual = json(row.runtime.path).Visual?.classes?.current
    if (visual) art.set(visual.rawId >>> 0, visual)
  }
  const mobiles = members.map((row: any) => {
    const bytes = source.files.get(row.source.path)!,
      facts = json(row.facts.path),
      record = facts.mobile
    assert.equal(record.serializedId.kind, 'guid')
    return { sourceEntry: `Owned/maps/${MAP}/${record.serializedId.id}.mob`, bytes }
  })
  const prototypeMap = new Map([...prototypeSources].map(([id, row]) => [id, row.record]))
  const arts = [...source.generatorDocument.visualSources.arts, ...source.descriptor.visualSources.arts]
  const visualSources = source.generatorDocument.visualSources,
    merchantVisualSources = source.descriptor.visualSources
  const artOptions = {
    missingArt: source.files.get(visualSources.missingArt.path)!,
    mes: new Map([
      ['art/item/item_ground.mes', formats.parseOriginalMes(source.files.get(visualSources.itemGround.path)!)],
      ['art/item/item_inven.mes', formats.parseOriginalMes(source.files.get(visualSources.itemInventory.path)!)],
      [
        'art/container/container.mes',
        formats.parseOriginalMes(source.files.get(merchantVisualSources.container.path)!),
      ],
    ]),
  }
  const properties = Buffer.alloc(24)
  properties.writeBigInt64LE(64n, 8)
  properties.writeBigInt64LE(64n, 16)
  const tile = terrain.inputAt(MAP, [...POINT]),
    sector = { sourceEntry: `Owned/maps/${MAP}/0.sec`, bytes: tile.sector.bytes }
  const unlisted = source.generatorDocument.reviewedUnlistedItems.map((row: any) => {
    const record = json(row.facts.path).mobile
    return { itemId: record.serializedId.id, ownerId: record.fields.ITEM_PARENT.id, sourceSha256: row.source.sha256 }
  })
  const output = writer.prepareOriginalRegion({
    sourceProfile: 'owned-joined-junk-pile',
    mapName: MAP,
    registry: mapFormats.parseOriginalMapList(`{5000}{${MAP},3,4,Type:START_MAP}`, 'owned/MapList.mes'),
    propertiesSource: { sourceEntry: `Owned/maps/${MAP}/map.prp`, bytes: properties },
    sectorSources: [sector],
    mobileSources: mobiles,
    expectedMobileEntries: mobiles.map((row: any) => row.sourceEntry),
    prototypes: prototypeMap,
    reviewedUnlistedItems: unlisted,
    loadedSectorRegion: { x: 0, y: 0, width: 1, height: 1 },
    startLocation: POINT,
    tileNames: groundFormats.parseOriginalTileNames(Buffer.from(tile.tileNames.bytes).toString('latin1')),
    facadeNames: groundFormats.parseOriginalFacadeNames('{0}{OwnedFacade}'),
    includeGroundCensus: true,
    resolveArt(raw: number) {
      const visual = art.get(raw >>> 0),
        supplier = arts.find((row: any) => row.rawId === raw >>> 0)
      assert.equal(
        !!visual && !!supplier,
        true,
        `exact byte-backed source ART required: raw=${raw >>> 0}, visual=${!!visual}, supplier=${!!supplier}`,
      )
      const bytes = source.files.get(supplier.file.path)!
      assert.equal(hash(bytes), supplier.file.sha256, `source ART bytes changed: raw=${raw >>> 0}`)
      // Dynamic Critter resourcePath is on this OUTER official result, not its
      // runtime Visual. Reconstruct it from the same MES/missing.dat/ART bytes.
      const resolved = formats.resolveOriginalVisualArt(raw >>> 0, artOptions)
      assert.equal(resolved.sourceEntry, supplier.sourceEntry, `source ART entry changed: raw=${raw >>> 0}`)
      const parsed = formats.parseArt(bytes, supplier.sourceEntry)
      return formats.applyOriginalVisualArtPresentation(resolved, {
        sourceFlags: parsed.header.flags,
        storedRotations: parsed.storedRotations,
        framesPerRotation: parsed.header.framesPerRotation,
        paletteSlots: parsed.palettes.map(row => row.slot),
        sourceSha256: parsed.sha256,
      })
    },
  })
  const files = new Map<string, Buffer>(
    [...output.files].map(([name, bytes]: [string, Uint8Array]) => [name, Buffer.from(bytes)]),
  )
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sourceDirectory = 'OriginalGround/Owned/joined-mobiles',
    suppliers = [
      sector,
      ...mobiles,
      ...[...prototypeSources.values()].map(row => ({ sourceEntry: row.record.sourceEntry, bytes: row.bytes })),
    ].map((row: any, index: number) => ({
      ...put(
        row.sourceEntry.endsWith('.mob')
          ? `${sourceDirectory}/${row.sourceEntry.split('/').at(-1)}`
          : `OriginalGround/Owned/joined/${index}.bin`,
        row.bytes,
      ),
      sourceEntry: row.sourceEntry,
    }))
  const descriptor = {
    format: 'openarcanum-original-ground-sources',
    version: 1,
    maps: [
      {
        mapId: MAP,
        sourceDirectory,
        census: put(`${MAP}/OriginalGroundCensus.json`, output.groundCensus),
        sources: suppliers,
      },
    ],
  }
  const pcFile = 'owned/joined-pc.json'
  put(pcFile, {
    Base: { type: 'Pc', prototype: 16086, location: [...POINT], offset: [0, 0], flags: [] },
    Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
    Pc: { flags: [], background: 0 },
    Spell: { flags: [] },
  })
  const events = new EventEmitter(),
    priorLogger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  const assetLoader = {
    async loadJsonFile(file: string) {
      const bytes = files.get(file)
      return bytes ? JSON.parse(bytes.toString('utf8')) : null
    },
    async findDirs(prefix: string) {
      return [
        ...new Set(
          [...files.keys()]
            .filter(name => name.startsWith(prefix) && name.slice(prefix.length).includes('/'))
            .map(name => name.slice(prefix.length).split('/')[0]),
        ),
      ]
    },
    async findFiles(prefix: string, extension: string) {
      return [...files.keys()].filter(
        name =>
          name.startsWith(prefix + '/') && !name.slice(prefix.length + 1).includes('/') && name.endsWith(extension),
      )
    },
  }
  const game: any = { options: { headless: true }, events, assetLoader },
    manager = new api.Manager(game),
    acquisition = manager.beginInitialSpatialAcquisition(),
    maps = new Map<string, any>(),
    world: any = { gameEngine: game, entityManager: manager, events, maps }
  game.world = world
  let scripts: any,
    ownership: any,
    gold: any,
    itemBirths: any,
    containers: any,
    host: any,
    decay: any,
    maintenance: any,
    references: any,
    order: any,
    spatial: any,
    editor: any,
    initial: any,
    runtime: any,
    baseline: any,
    startupTx: any
  t.after(() => {
    try {
      order?.dispose()
      references?.dispose()
      scripts?.dispose()
      decay?.dispose()
      itemBirths?.clear()
      gold?.clear()
      containers?.clear()
      host?.disposeItemSpellSources()
      ownership?.clear()
      editor?.dispose()
      initial?.dispose()
      runtime?.dispose()
      baseline?.dispose()
      manager.disposeInitialSpatialAcquisition(acquisition)
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      files.clear()
      source.files.clear()
      recipeSource.files.clear()
      containerSource.files.clear()
      startupSource.files.clear()
      events.removeAllListeners()
    } finally {
      if (priorLogger) Object.defineProperty(globalThis, 'lll', priorLogger)
      else Reflect.deleteProperty(globalThis, 'lll')
    }
  })
  for (const row of output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  await manager.loadPrototype('16086', pcFile)
  const map = new api.GameMap(world, MAP)
  maps.set(MAP, map)
  await map.load(MAP)
  const sourceEntities = [...manager.entities.values()],
    byPath = new Map(sourceEntities.map((entity: any) => [entity.sourcePath, entity]))
  // Match the already exercised Container fixture's canonical initialization,
  // but complete it before Source/Reference captures instead of after them.
  for (const template of Object.values(startup.templates) as any[]) {
    const file = `owned/joined-prototypes/${template.prototypeId}.json`
    put(file, template.raw)
    await manager.loadPrototype(String(template.prototypeId), file)
  }
  for (const template of itemCatalog.templates) {
    const file = `owned/joined-prototypes/${template.prototypeId}.json`
    put(file, template.sourceRaw)
    await manager.loadPrototype(String(template.prototypeId), file)
  }
  put('owned/joined-prototypes/3043.json', containerCatalog.template.sourceRaw)
  await manager.loadPrototype('3043', 'owned/joined-prototypes/3043.json')
  const actor = await manager.newEntity('0', {
    Base: { prototype: 16086 },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
  })
  actor.sourcePath = '16086.json'
  actor.map = map
  map.getSectorFromLocation(actor.base.location).addEntity(actor)
  api.bindAuthorityWorld(maps, map)
  const entries = [
    ...sourceEntities.map((entity: any) => ({ entity, role: 'source' })),
    { entity: actor, role: 'controlled-prototype' },
  ]
  const groundSources = await api.loadOriginalGroundSources(descriptor, {
    world: () => entries,
    region: (id: string) => (id === MAP ? map.loadedSectorRegion : null),
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      const bytes = files.get(name)
      return bytes ? JSON.parse(bytes.toString('utf8')) : undefined
    },
    async listFiles(directory: string, extension: string) {
      assert.equal(directory, sourceDirectory)
      assert.equal(extension, '.mob')
      return suppliers.filter((row: any) => row.path.startsWith(directory + '/')).map((row: any) => row.path)
    },
  })
  const all = [...sourceEntities, actor]
  baseline = api.captureOriginalGroundReferences(groundSources, manager, all)
  runtime = api.captureOriginalRuntimeReferences(groundSources, baseline, manager, all)
  const initialRows = api.captureOriginalRuntimeInitialRows(runtime)
  initial = api.captureAuthorityReferenceInitialWorld({
    manager,
    maps,
    player: actor,
    modernInitial: sourceEntities,
    sourceRows: initialRows,
    contentIdentity: 'c'.repeat(64),
  })
  editor = api.captureAuthorityEditorSpatialOrder({
    manager,
    maps,
    player: actor,
    sources: groundSources,
    initialRows,
    acquisition,
  })
  const initialSpatial = api.captureAuthorityInitialSpatialOrder({
    manager,
    maps,
    player: actor,
    initial,
    initialRows,
    editor,
  })
  // Real startup is required: MerchantHost needs the genuine initial Gold and
  // clothing; InitialSpatialOrder needs their actual producer ordinals.
  const startingInventory = new api.OriginalStartingInventory(startup.content)
  startupTx = startingInventory.prepare(
    api.createOriginalStartingInventoryEcsHost({
      actor,
      manager,
      content: startup.content,
      templates: startup.templates,
      carryCapacity: startup.carryCapacity,
    }),
  )
  startupTx.apply()
  const marker = startingInventory.snapshot(),
    clothing = manager.entities.get(marker.clothingId),
    clothingSource = marker.clothingPrototypeId === 8069 ? startup.content.clothing : startup.content.fallbackClothing,
    clothingTemplate =
      marker.clothingPrototypeId === 8069 ? startup.templates.clothing : startup.templates.fallbackClothing
  source.reader.entities = byPath
  source.reader.generator = await api.loadOriginalGenerators(source.generatorDocument, source.reader)
  source.reader.inventorySources = await api.loadOriginalInventorySources(source.inventoryDocument, source.reader)
  const content = await source.load(),
    generator = source.reader.generator
  const quarantine = generator.reviewedUnlistedItems.map((row: any) => ({
    entity: byPath.get(row.sourceId),
    owner: byPath.get(row.ownerId),
    review: () => api.matchesOriginalGeneratorDocument(byPath.get(row.sourceId), row.raw),
  }))
  ownership = new api.InventoryOwnership(map, actor, {
    inventorySources: source.reader.inventorySources,
    reviewedUnlistedItems: quarantine,
    getCarryCapacity: () => startup.carryCapacity,
    reviewedCarriedArmor: [
      {
        id: marker.clothingId,
        source: clothingSource,
        review: (entity: any) =>
          entity === clothing && api.originalStartingInventoryEcsItemMatches(entity, clothingTemplate),
      },
    ],
  })
  const transactions = new api.AuthorityItemTransactions(ownership, manager),
    trace: { point: number; id: string }[] = [],
    definitions = new Map<string, any>()
  const invoke = (point: number, id: string, triggerer: string, extra: string | null, draft: any, invocation: any) => {
    trace.push({ point, id })
    const attachmentId = `${id}#${point}`,
      binding = draft.attachmentBinding(attachmentId)
    return binding
      ? draft.invoke({
          scriptId: binding.scriptId,
          attachmentId,
          attachmentPoint: point,
          attacheeId: id,
          triggererId: triggerer,
          extraId: extra,
          playerId: invocation.playerId ?? null,
        })
      : true
  }
  host = new api.OriginalMerchantInventoryHost({
    content,
    generator,
    startup,
    ownership,
    gold: () => gold,
    sourceMember: () => null,
    itemSourceMember: (entity: any, universe?: any) => itemBirths?.sourceMember(entity, universe) ?? null,
    itemSourceHistory: (id: string, universe?: any) => itemBirths?.sourceHistory(id, universe) ?? null,
    pcCarryCapacity: () => startup.carryCapacity,
    npcCarryCapacity: () => startup.carryCapacity,
    stageNpcCheckWield() {
      throw Error('Joined PC/Container fixture must not enter NPC maintenance')
    },
  })
  containers = new api.AuthorityContainerBirths({
    ownership,
    factory: manager,
    catalog: containerCatalog,
    transactions,
    terrainAt: terrain.terrainAt,
  })
  const inventory = new api.AuthorityNativeContainerInventory({ ownership, containers, merchant: host }),
    grid = inventory.originalGrid(host.originalGrid)
  ownership.bindIdentificationProfile((entity: any) => host.identificationSource(entity))
  ownership.bindOriginalItemGrid(
    (entity: any) => host.itemGridSource(entity),
    (saved: any, records: any, owners: any) => grid.validateOwnership(saved, records, owners),
  )
  const lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => gold?.reviewGold(entity) === true || host.reviewNativeItem(entity),
    invokeHook: (point: number, id: string, triggerer: string, draft: any, invocation: any) =>
      invoke(point, id, triggerer, null, draft, invocation),
    maintainRemovedContainer: (id: string, draft: any, invocation: any) => {
      assert.equal(!!maintenance, true, 'genuine maintenance service must exist')
      maintenance.maintain(id, draft, invocation)
    },
  })
  gold = new api.AuthorityGold({
    ownership,
    factory: manager,
    transactions,
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: startup.templates.gold.raw },
    existingIds: [marker.goldId, content.initialStockGold.sourceId],
    recipientIds: [actor.sourcePath],
    cacheOwnerIds: [actor.sourcePath],
    insertionProfile: 'original-grid-v1',
    originalGrid: grid,
    terrainAt: terrain.terrainAt,
    reviewAdditionalRecipient: (entity: any, universe: any) => host.reviewAdditionalRecipient(entity, universe),
    lifecycle: () => lifecycle,
    invokeHook: invoke,
  })
  itemBirths = new api.AuthorityItemBirths({
    ownership,
    factory: manager,
    catalog: itemCatalog,
    transactions,
    terrainAt: terrain.terrainAt,
  })
  ownership.bindNativeItemProfile(
    (entity: any) => host.reviewNativeItem(entity),
    (entity: any, universe?: any) => host.weight(entity, universe),
  )
  const invocation = { scriptId: 'owned:joined-junk-pile', playerId: '0', triggererId: '0' },
    late = new WeakSet<object>()
  const universe = (value?: any) =>
    api.captureAuthorityReferenceUniverse({
      initial,
      itemBirths,
      containerBirths: containers,
      gold,
      ...(value ? { itemCandidate: { transactions, value } } : {}),
    })
  const resolver = {
    contentIdentity: 'owned-joined-junk-pile-v1',
    resolve(id: string) {
      return (
        definitions.get(id) ??
        (id === 'arcanum:2816'
          ? api.defineScript({
              id,
              name: 'Owned source attachment',
              realm: 'server',
              entryPoints: { 0: () => api.flow.runDefault() },
            })
          : undefined)
      )
    },
  }
  scripts = Reflect.construct(api.AuthorityScripts, [
    map,
    actor,
    resolver,
    undefined,
    () => {},
    undefined,
    undefined,
    {
      items: lifecycle,
      currency: gold,
      dispatchHostEvent(event: any, draft: any) {
        assert.equal(event.kind, 'original-item-decay')
        decay.dispatch(event, draft)
      },
      itemObject(id: string, draft?: any) {
        const owner = ownership.inventoryOwnerRecord(id, draft),
          view = ownership.itemView(id, draft),
          entity = owner?.entity ?? view?.entity
        if (!entity || itemBirths.isActive(id, draft) === false || gold.isActive(id, draft) === false) return null
        return {
          id,
          type: entity.base.type,
          prototype: entity.base.prototype,
          mapId: entity.map.id,
          location: view?.location ?? [entity.base.location.x, entity.base.location.y],
        }
      },
      finalizeDraft(draft: any) {
        transactions.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
      prepareFinalizedWorld(draft: any, context: any) {
        assert.equal(context.restoring, false, 'this focused fixture does not claim checkpoint restore')
        const value = transactions.finalCandidate(draft),
          plan = ownership.itemSpatialPlan(draft)
        if (!value && !plan.operations.length && !plan.unavailable.length) return
        const final = value ? api.readAuthorityItemFinalCandidate(value, transactions) : null,
          registry = final?.entityRegistry ?? manager.entities
        const pending = references.prepareUniverse(registry, universe(value), final?.registration)
        try {
          const links = spatial.prepareItems(plan, { allocations: pending.allocations, registry })
          const fault = {
            preflightApply() {},
            apply() {
              throw Error('owned late joined world fault')
            },
            preflightRollback() {},
            rollback() {},
            publish() {},
            discard() {},
          }
          return api.prepareAuthorityWorldCommit([pending, links, ...(late.has(draft) ? [fault] : [])])
        } catch (error) {
          pending.discard()
          throw error
        }
      },
    },
  ])
  for (const [id, slots] of Object.entries(generator.sourceBindings)) {
    const bindings = new Map<number, any>()
    for (const [point, binding] of Object.entries(slots as object) as [string, any][]) {
      bindings.set(Number(point), structuredClone(binding))
      if (binding.scriptId !== null) scripts.engine.registerAttachment(`${id}#${point}`, binding)
    }
    scripts.bindings.set(id, bindings)
  }
  decay = new api.AuthorityOriginalItemDecay({
    ownership,
    lifecycle,
    merchant: host,
    gold,
    initialProcessCount: 1,
    editor: false,
    clockIdentity: 'owned-joined-junk-pile-zero-origin',
    dateTime(draft: any) {
      const ms = draft.gameClockMs()
      return { days: Math.floor(ms / 86400000), milliseconds: ms % 86400000 }
    },
    assertDraft(draft: any) {
      scripts.engine.assertDraft(draft)
    },
  })
  const transfers = new api.AuthorityWholeItemTransfer({
    ownership,
    lifecycle,
    insertionHost: (id: string, recipient: string, draft: any) =>
      inventory.nativeItemInsertionHost(id, recipient, draft),
    invokeHook: invoke,
    stageNpcCheckWield() {
      throw Error('Joined PC/Container fixture must not enter NPC maintenance')
    },
    cancelDecay: (id: string, draft: any) => {
      decay.cancel(id, draft)
    },
    scheduleDecay: (id: string, delay: number, draft: any) => {
      decay.schedule(id, delay, draft)
    },
  })
  references = new api.References({
    manager,
    maps,
    universe: universe(),
    initialRows,
    contentIdentity: initial.identity,
    namespace: '7'.repeat(32),
    currentMap: () => ({ mapId: MAP, nativeMapId: 1 }),
  })
  const insertions = initialSpatial.finish(references, startingInventory)
  order = new api.Ground({ manager, maps, references, initialRows, editor, modernInsertions: insertions })
  spatial = new api.Spatial({ manager, maps, references, order })
  const queries = new api.DraftGround({
    ownership,
    references,
    ground: order,
    maps,
    assertDraft: (draft: any) => scripts.engine.assertDraft(draft),
  })
  const groundTransfers = new api.GoldGround({
    ownership,
    gold,
    containers,
    inventory,
    transfers,
    decay,
    queries,
    maps,
    executionFlags: () => 0,
    terrainAt: terrain.terrainAt,
    assertDraft: (draft: any) => scripts.engine.assertDraft(draft),
  })
  maintenance = new api.AuthorityJunkPileMaintenance({
    ownership,
    containers,
    lifecycle,
    decay,
    groundTransfers,
    executionFlags: () => 0,
    assertDraft: (draft: any) => scripts.engine.assertDraft(draft),
    invokeDestroyHook: (id: string, draft: any, invocation: any) => invoke(2, id, id, null, draft, invocation),
  })
  const drops = new api.AuthorityWholeItemDrop({
    ownership,
    lifecycle,
    merchant: host,
    groundTransfers,
    executionFlags: () => 0,
    assertDraft: (draft: any) => scripts.engine.assertDraft(draft),
    invokeDrop: (id: string, holderId: string, draft: any, invocation: any) =>
      invoke(5, id, holderId === actor.sourcePath ? actor.id : holderId, null, draft, invocation),
  })
  startupTx.publish()
  const prepare = (action: (draft: any) => void, failLate = false) =>
    scripts.engine.prepareDraft((draft: any) => {
      if (failLate) late.add(draft)
      action(draft)
    })
  const commit = (tx: any) => {
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
  }
  const at = () => [actor.base.location.x, actor.base.location.y]
  const state = () => ({
    ownership: ownership.checkpointStates(),
    currency: gold.checkpoint(),
    containers: containers.checkpoint(),
    items: itemBirths.checkpoint(),
    scripts: scripts.engine.snapshot(),
    decay: decay.snapshot(),
    references: references.snapshot(),
    ground: order.snapshot(),
  })
  const loaded = (mask: 4 | 0x7fe0) =>
    order
      .queryLoaded({ mapId: MAP, location: at() }, mask, 3)
      .map(
        (handle: any) =>
          references.resolve(handle)?.entity?.sourcePath ?? references.allocationRow(handle)?.row.sourceRowKey,
      )
  const queue = () =>
    scripts.engine
      .snapshot()
      .scheduled.filter((row: any) => row.event.kind === 'original-item-decay')
      .map((row: any) => ({ id: row.event.holderId, dueMs: row.dueMs }))
  let scriptSequence = 0
  const bindScript = (id: string, point: number, handler: (context: any) => any) => {
    const scriptId = `owned:joined-pile-hook-${++scriptSequence}`
    definitions.set(
      scriptId,
      api.defineScript({ id: scriptId, name: 'Owned pile hook', realm: 'server', entryPoints: { 0: handler } }),
    )
    scripts.engine.registerAttachment(`${id}#${point}`, { scriptId })
  }
  const bindVeto = (id: string) => bindScript(id, 2, () => api.flow.skipDefault())
  const makeMixed = () => {
    let ordinary = '',
      drop: any
    commit(
      prepare((draft: any) => {
        ordinary = itemBirths.create(10057, MAP, at(), draft)
      }),
    )
    assert.equal(loaded(0x7fe0).includes(ordinary), true)
    commit(
      prepare((draft: any) => {
        const pile = gold.recipientPile(actor.sourcePath, draft)
        drop = gold.dropToGround(
          pile.id,
          actor.sourcePath,
          7,
          draft,
          invocation,
          groundTransfers.groundHost(MAP, draft, invocation),
        )
      }),
    )
    const pileId = ownership.itemView(ordinary)!.parent
    assert.equal(typeof pileId, 'string')
    assert.equal(ownership.inventoryOwnerView(pileId).entries.length, 2)
    assert.equal(ownership.itemView(drop.droppedId)!.parent, pileId)
    assert.equal(loaded(4).includes(pileId), true)
    assert.equal(loaded(0x7fe0).includes(ordinary), false)
    return { pileId, ordinary, incoming: drop.droppedId, drop }
  }
  return {
    manager,
    map,
    maps,
    actor,
    source,
    startup,
    marker,
    itemBirths,
    containers,
    ownership,
    gold,
    lifecycle,
    decay,
    host,
    inventory,
    transfers,
    scripts,
    references,
    order,
    queries,
    groundTransfers,
    maintenance,
    drops,
    invocation,
    trace,
    prepare,
    commit,
    state,
    loaded,
    queue,
    bindScript,
    bindVeto,
    makeMixed,
    at,
  }
}

module.exports = { joinedJunkPileFixture }
export type JoinedJunkPileFixtures = { joinedJunkPileFixture: typeof joinedJunkPileFixture }
