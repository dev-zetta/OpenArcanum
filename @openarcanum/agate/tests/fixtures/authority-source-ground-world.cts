// SPDX-License-Identifier: GPL-3.0-or-later
// Owned raw source world, genuine Manager allocations, no test registration.
const fixtures =
  require('./original-source-history.cts') as import('./original-source-history.cts').OwnedOriginalSourceHistoryFixtures
const address = (actor: any) => ({ mapId: actor.map.id, location: [actor.base.location.x, actor.base.location.y] })
const partition = (pose: any) => ({
  mapId: pose.mapId,
  sector: pose.location.map((coordinate: number) => Math.floor(coordinate / 64)),
})
async function createAuthoritySourceGroundWorld(
  api: any,
  settings: any = {},
  types: readonly string[] = [],
  locations: Record<string, [number, number]> = {},
) {
  const raw = await fixtures.createOriginalSourceHistoryFixture(api, settings),
    modern: any[] = []
  raw.map.width = 32
  raw.map.height = 32
  raw.map.loadedSectorRegion = raw.census.loadedSectorRegion
  const documents = new Map<string, any>()
  for (const [index, type] of ['Pc', ...types.filter(type => type !== 'Pc')].entries()) {
    const prototype = 910000 + index,
      document = {
        Base: {
          type,
          prototype,
          location: locations[type] ?? [131, 258],
          offset: [0, 0],
          flags: [],
          health: { damage: 0 },
        },
        ...(['Pc', 'Npc'].includes(type)
          ? {
              Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
              Spell: { flags: [] },
            }
          : {}),
        [type]: { flags: [] },
        Visual: {
          classes: {
            current: {
              type: type === 'Wall' ? 'Wall' : type === 'Portal' ? 'Portal' : 'Scenery',
              rawId: type === 'Wall' ? 0x10000000 : type === 'Portal' ? 0x30000000 : 0x20000000,
            },
          },
        },
      }
    const file = `owned/source-ground/${prototype}.json`
    documents.set(file, document)
    raw.files.set(file, Buffer.from(JSON.stringify(document)))
    await raw.manager.loadPrototype(String(prototype), file)
    const actor = await raw.manager.newEntity(type === 'Pc' ? '0' : `modern:${type}`, { Base: { prototype } })
    actor.sourcePath = file
    actor.map = raw.map
    modern.push(actor)
  }
  api.bindAuthorityWorld(raw.maps, raw.map)
  let ownership: any,
    transactions: any,
    births: any,
    engine: any,
    catalog: any,
    birthSource: any,
    birthTerrain: any,
    referenceFinalizer: ((value: any) => any) | undefined,
    lastFinal: any
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  if (settings.births) {
    raw.map.isTileBlocked = () => false
    raw.map.getTile = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= 2048 || y >= 2048) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    }
    raw.map.getSectorFromLocation = (point: { x: number; y: number }) => {
      const key = `${point.x >> 6},${point.y >> 6}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    }
    for (const actor of raw.manager.entities.values()) {
      const tile = raw.map.getTile(actor.base.location.x, actor.base.location.y)
      ;(tile[actor.base.type] ??= {})[actor.id] = actor
      raw.map.getSectorFromLocation(actor.base.location).entities.set(actor.id, actor)
    }
    birthSource = (
      require('./original-inventory-recipes.cts') as import('./original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
    ).originalInventoryRecipesFixture(api)
    catalog = await birthSource.load()
    for (const template of catalog.templates) {
      const file = `owned/birth-prototypes/${template.prototypeId}.json`
      raw.files.set(file, Buffer.from(JSON.stringify(template.sourceRaw)))
      await raw.manager.loadPrototype(String(template.prototypeId), file)
    }
    ownership = new api.InventoryOwnership(raw.map, modern[0], { getCarryCapacity: () => 1000000 })
    transactions = new api.AuthorityItemTransactions(ownership, raw.manager)
    birthTerrain = (
      require('./original-item-birth-terrain.cts') as import('./original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
    ).originalItemBirthTerrainFixture(api, 0)
    births = new api.AuthorityItemBirths({
      ownership,
      transactions,
      factory: raw.manager,
      catalog,
      terrainAt: birthTerrain.terrainAt,
    })
    ownership.bindIdentificationProfile((actor: any) => births.sourceMember(actor)?.template.sourceFlags ?? null)
    ownership.bindOriginalItemGrid(
      (actor: any) => births.sourceMember(actor)?.template.sourceRaw.Item.invLocation ?? null,
      () => {},
    )
    ownership.bindNativeItemProfile((actor: any) => births.reviewItem(actor))
  }
  // History authenticates the original admitted registry before sealing.
  const history = api.captureOriginalSourceHistory(raw.sources, raw.initialRows, raw.manager)
  // References and Ground capture the actual owned registry generation.
  if (settings.ownedRegistry) raw.manager.enableAuthorityRegistry()
  const player = modern[0],
    initialWorld = api.captureAuthorityReferenceInitialWorld({
      manager: raw.manager,
      maps: raw.maps,
      player,
      modernInitial: modern.slice(1),
      sourceRows: raw.initialRows,
      contentIdentity: 'a'.repeat(64),
      ...(settings.fixedInitialStructure
        ? {
            fixedInitialStructure: true,
            fixedStructureExcludedPrototypes: catalog?.templates.map((template: any) => template.prototypeId) ?? [],
          }
        : {}),
    }),
    universe = (extra: any = {}) =>
      api.captureAuthorityReferenceUniverse({
        initial: initialWorld,
        ...(births ? { itemBirths: births } : {}),
        ...extra,
      }),
    references = new api.References({
      manager: raw.manager,
      maps: raw.maps,
      universe: universe(),
      initialRows: raw.initialRows,
      sourceHistory: history,
      contentIdentity: 'a'.repeat(64),
      namespace: '4'.repeat(32),
      currentMap: () => ({ mapId: raw.map.id, nativeMapId: 1 }),
    }),
    insertions = modern.map(actor => ({ actor, loaded: address(actor), find: partition(address(actor)) })),
    options = {
      manager: raw.manager,
      maps: raw.maps,
      references,
      history,
      initialRows: raw.initialRows,
      modernInsertions: insertions,
    }
  const ledgers: any[] = [],
    boot = (change: object = {}) => {
      const ledger = new api.Ground({ ...options, ...change })
      ledgers.push(ledger)
      return ledger
    }
  if (births)
    engine = new api.ScriptEngine({
      seed: 123,
      resolver: { contentIdentity: 'owned-source-ground-birth-v1', resolve: () => undefined },
      host: {
        getObject(id: string, draft?: any) {
          if (id === '0' || id === player.sourcePath) return { id, type: 'Pc' }
          if (births.isActive(id, draft) === false) return null
          const view = ownership.itemView(id, draft)
          return view
            ? { id, type: view.entity.base.type, prototype: view.entity.base.prototype, location: view.location }
            : null
        },
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
        emitPresentation() {},
        finalizeDraft(draft: any) {
          transactions.finalizeDraft(draft)
          ownership.finalizeDraft(draft)
        },
        prepareFinalizedWorld(draft: any, context: { restoring: boolean }) {
          if (context.restoring) return undefined
          const value = transactions.finalCandidate(draft),
            final = value ? api.readAuthorityItemFinalCandidate(value, transactions) : null,
            reference = references.prepareUniverse(
              final?.entityRegistry ?? raw.manager.entities,
              universe(value ? { itemCandidate: { transactions, value } } : {}),
              final?.registration,
            )
          lastFinal = { draft, value, context: final, reference }
          return referenceFinalizer?.(lastFinal) ?? reference
        },
      },
    })
  const f: any = {
    ...raw,
    player,
    modern,
    history,
    initialWorld,
    references,
    universe,
    options,
    boot,
    ledgers,
    ownership,
    transactions,
    births,
    engine,
    catalog,
    setReferenceFinalizer(callback: typeof referenceFinalizer) {
      referenceFinalizer = callback
    },
    get lastFinal() {
      return lastFinal
    },
    createBirth(callback?: (draft: any, entity: any, id: string) => void) {
      let entity: any, id: string
      const tx = engine.prepareDraft((draft: any) => {
        id = births.create(10057, raw.map.id, [131, 258], draft)
        entity = ownership.itemView(id, draft).entity
        callback?.(draft, entity, id)
      })
      return { tx, entity, id: id! }
    },
    saveBirths() {
      return {
        births: births.checkpoint(),
        ownership: ownership.checkpointStates(),
        engine: engine.snapshot(),
        references: references.snapshot(),
      }
    },
    prepareBirthRestore(saved: any, finish?: (context: any) => any) {
      const resources = births.stageRestore(saved.births, saved.ownership),
        registration = raw.manager.prepareStagedEntities(resources.allocations),
        placements = new api.AuthoritySectorPlacement(),
        item = resources.prepare(registration, placements),
        inventory = ownership.validateCheckpoint(saved.ownership, placements, item.universe),
        sector = placements.prepare(),
        scripts = engine.prepareRestore(saved.engine, (id: string) => {
          const born = item.getObject(id)
          return born === undefined ? engine.host.getObject(id) : born
        }),
        reference = references.prepareRestore(
          saved.references,
          registration.entityRegistry,
          universe({ registration, ownershipUniverse: item.universe }),
          registration,
        ),
        final = finish?.({ reference, registration, item }),
        participants = [
          registration,
          inventory,
          sector,
          item.metadata,
          { apply: () => scripts.commit(), rollback: () => scripts.rollback() },
          reference,
          ...(final ? [final] : []),
        ]
      let applied = 0,
        published = false
      return {
        reference,
        registration,
        item,
        final,
        apply() {
          reference.preflight()
          final?.preflightApply()
          try {
            for (const participant of participants) {
              participant.apply()
              applied++
            }
          } catch (error) {
            while (applied) participants[--applied].rollback()
            throw error
          }
        },
        rollback() {
          if (published) throw Error('Published birth restore cannot roll back')
          while (applied) participants[--applied].rollback()
        },
        publish() {
          registration.publish()
          published = true
          scripts.flushEffects()
          reference.publish()
          final?.publish()
        },
        discard() {
          if (published) return
          while (applied) participants[--applied].rollback()
          scripts.rollback()
          final?.discard()
          reference.discard()
          resources.discard()
        },
      }
    },
    close() {
      try {
        for (const ledger of ledgers) ledger.dispose()
        references.dispose()
        initialWorld.dispose()
        history.dispose()
        engine?.dispose()
        births?.clear()
        raw.close()
      } finally {
        // node:test can retain a completed t.after callback. Its f reference
        // must be an empty shell, not twenty-one raw SEC/PRO/JSON proof worlds.
        // No Manager pool/prototype internals are altered; normal removal and
        // service disposal above revoke leases before fixture buffers drop.
        referenceFinalizer = undefined
        lastFinal = undefined
        ledgers.length = 0
        modern.length = 0
        documents.clear()
        raw.files.clear()
        tiles.clear()
        sectors.clear()
        birthSource?.files.clear()
        birthTerrain?.files.clear()
        for (const key of Object.keys(f)) delete f[key]
      }
    },
  }
  return f
}
module.exports = { createAuthoritySourceGroundWorld }
export type OwnedAuthoritySourceGroundWorldFixtures = {
  createAuthoritySourceGroundWorld: typeof createAuthoritySourceGroundWorld
}
