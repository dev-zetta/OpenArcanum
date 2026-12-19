// SPDX-License-Identifier: GPL-3.0-or-later
// Owned byte-backed SEC history + actual startup, Manager and reference caps.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const rawFixtures =
  require('./fixtures/original-source-history.cts') as import('./fixtures/original-source-history.cts').OwnedOriginalSourceHistoryFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/AuthorityInitialSpatialOrder';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/OriginalSourceHistory';
    export * from './server/authority/OriginalRuntimeReferences'; export * from './server/authority/OriginalGroundReferences';
    export * from './server/authority/OriginalGroundSources'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalStartingInventoryEcs';
    export {default as Startup} from './server/authority/OriginalStartingInventory';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-initial-spatial-order.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))

/** Independently authored complete source projections, not retail templates. */
function template(prototypeId: number) {
  const gold = prototypeId === 9076,
    basic = prototypeId - 20,
    art = gold ? 0x60000003 : prototypeId === 8069 ? 0x60000202 : 0x600c0042
  const fields: any = {
    FLAGS: 0x434,
    SPELL_FLAGS: 0,
    ITEM_FLAGS: 0,
    LOCATION: null,
    OFFSET_X: 0,
    OFFSET_Y: 0,
    NAME: gold ? 3200 : 2800,
    DESCRIPTION: basic,
    AC: 0,
    MATERIAL: gold ? 5 : 7,
    SOUND_EFFECT: 0,
    CATEGORY: 1,
    BLOCKING_MASK: 0,
    HP_PTS: 10,
    HP_ADJ: 0,
    HP_DAMAGE: 0,
    ITEM_PARENT: null,
    SCRIPTS_IDX: null,
    ITEM_INV_LOCATION: 0,
    ITEM_WEIGHT: gold ? 1 : prototypeId === 8069 ? 40 : 10,
    ITEM_MAGIC_WEIGHT_ADJ: 0,
    ITEM_WORTH: gold ? 1 : 50,
    ITEM_MANA_STORE: 0,
    ITEM_MAGIC_TECH_COMPLEXITY: 0,
    ITEM_DISCIPLINE: 0,
    ITEM_DESCRIPTION_UNKNOWN: basic,
    ITEM_DESCRIPTION_EFFECTS: basic,
    ITEM_SPELL_MANA_STORE: 0,
    ITEM_AI_ACTION: 0,
    CURRENT_AID: art,
    ITEM_INV_AID: art + 0x1000,
    ITEM_USE_AID_FRAGMENT: gold ? -1 : art + 0x2000,
    ...Object.fromEntries(Array.from({ length: 5 }, (_, index) => [`ITEM_SPELL_${index + 1}`, 10000])),
  }
  if (gold) Object.assign(fields, { GOLD_FLAGS: 0, GOLD_QUANTITY: 1 })
  else
    Object.assign(fields, {
      ARMOR_FLAGS: prototypeId === 8069 ? 10 : 2,
      ARMOR_AC_ADJ: 2,
      ARMOR_MAGIC_AC_ADJ: 0,
      ARMOR_SILENT_MOVE_ADJ: 0,
      ARMOR_MAGIC_SILENT_MOVE_ADJ: 0,
      ARMOR_UNARMED_BONUS_DAMAGE: 0,
      ARMOR_MAGIC_RESISTANCE_ADJ_IDX: null,
    })
  const raw: any = {
    Base: {
      type: gold ? 'Gold' : 'Armor',
      prototype: prototypeId,
      offset: [0, 0],
      flags: ['Flat', 'SeeThrough', 'ShootThrough', 'NoBlock'],
      nameIndex: fields.NAME,
      descIndex: basic,
      armorClass: 0,
      material: fields.MATERIAL,
      soundEffect: 0,
      category: 1,
      blockingMask: 0,
      health: { points: 10, adjustment: 0, damage: 0 },
    },
    Item: {
      weight: fields.ITEM_WEIGHT,
      magicWeightAdj: 0,
      worth: fields.ITEM_WORTH,
      manaStore: 0,
      invLocation: 0,
      magicTechComplexity: 0,
      discipline: 0,
      descriptionUnknown: basic,
      descriptionEffects: basic,
      spellManaStore: 0,
      aiAction: 0,
      flags: [],
    },
    Spell: { flags: [] },
    Visual: {
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: art,
          resourcePath: `Original/item/owned_initial_${prototypeId}`,
          frame: 0,
          stage: 'North',
        },
      },
    },
  }
  raw[gold ? 'Gold' : 'Armor'] = gold
    ? { quantity: 1, flags: [] }
    : {
        flags: prototypeId === 8069 ? ['SizeMedium', 'MaleOnly'] : ['SizeMedium'],
        armorClassAdjustment: 2,
        magicArmorClassAdjustment: 0,
        silentMoveAdjustment: 0,
        magicSilentMoveAdjustment: 0,
        unarmedBonusDamage: 0,
      }
  return {
    prototypeId,
    basicPrototypeId: basic,
    sourceSha256: (gold ? '1' : prototypeId === 8069 ? '2' : '3').repeat(64),
    fields,
    raw,
    inventoryArt: { rawId: fields.ITEM_INV_AID, sourceSha256: '4'.repeat(64), width: 64, height: gold ? 32 : 64 },
  }
}
function cleanup(cell: { current: any }) {
  return () => {
    const current = cell.current
    cell.current = null
    current?.close()
  }
}
async function fixture(
  t: import('node:test').TestContext,
  options: { capture?: boolean; extraInitial?: boolean } = {},
) {
  const raw = await rawFixtures.createOriginalSourceHistoryFixture(api),
    cell = { current: null as any }
  t.after(cleanup(cell))
  cell.current = {
    close() {
      raw.close()
      raw.files.clear()
    },
  }
  raw.map.width = 32
  raw.map.height = 32
  raw.map.loadedSectorRegion = raw.census.loadedSectorRegion
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>(),
    point = [raw.census.loadedSectorRegion.x * 64 + 3, raw.census.loadedSectorRegion.y * 64 + 2]
  raw.map.getTile = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= 2048 || y >= 2048) return undefined
    const key = `${x},${y}`
    if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
    return tiles.get(key)
  }
  raw.map.getSectorFromLocation = (location: { x: number; y: number }) => {
    const key = `${location.x >> 6},${location.y >> 6}`
    if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
    return sectors.get(key)
  }
  const templates = { gold: template(9076), clothing: template(8069), fallbackClothing: template(8130) },
    pcDocument = {
      Base: { type: 'Pc', prototype: 16086, location: point, offset: [0, 0], flags: [] },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
      Spell: { flags: [] },
    }
  for (const [id, document] of [
    [16086, pcDocument],
    ...Object.values(templates).map(row => [row.prototypeId, row.raw]),
  ] as [number, any][]) {
    const file = `owned/initial-spatial/${id}.json`
    raw.files.set(file, Buffer.from(JSON.stringify(document)))
    await raw.manager.loadPrototype(String(id), file)
  }
  // Startup mutates the source instance's empty inventory and cache, so these
  // fields must belong to the instance rather than its prototype fallback.
  const player = await raw.manager.newEntity('0', {
    Base: { prototype: 16086 },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
  })
  player.sourcePath = '16086.json'
  player.map = raw.map
  let extra: any
  if (options.extraInitial) {
    extra = await raw.manager.newEntity('owned-extra', { Base: { prototype: 9076 } })
    extra.sourcePath = 'owned/extra.json'
    extra.map = raw.map
  }
  for (const actor of raw.manager.entities.values()) {
    const tile = raw.map.getTile(actor.base.location.x, actor.base.location.y)
    ;(tile[actor.base.type] ??= {})[actor.id] = actor
    raw.map.getSectorFromLocation(actor.base.location).entities.set(actor.id, actor)
  }
  api.bindAuthorityWorld(raw.maps, raw.map)
  const history = api.captureOriginalSourceHistory(raw.sources, raw.initialRows, raw.manager),
    initial = api.captureAuthorityReferenceInitialWorld({
      manager: raw.manager,
      maps: raw.maps,
      player,
      modernInitial: extra ? [extra] : [],
      sourceRows: raw.initialRows,
      contentIdentity: 'a'.repeat(64),
    }),
    settings = { manager: raw.manager, maps: raw.maps, player, initial, history, initialRows: raw.initialRows }
  let capture: any, references: any, startup: any, pending: any
  const ledgers: any[] = [],
    f: any = {
      ...raw,
      player,
      point,
      history,
      initial,
      settings,
      templates,
      extra,
      capture() {
        capture = api.captureAuthorityInitialSpatialOrder(settings)
        return capture
      },
      start(permission = 0) {
        const clothing = (row: any) => ({
            format: 'openarcanum-original-starting-clothing',
            version: 1,
            prototypeId: row.prototypeId,
            basicPrototypeId: row.basicPrototypeId,
            sourceSha256: row.sourceSha256,
            fields: structuredClone(row.fields),
          }),
          content = {
            identity: 'b'.repeat(64),
            sourceProfile: 'owned-initial-spatial',
            actorId: '16086.json',
            backgroundId: 0,
            goldQuantity: 400,
            clothing: clothing(templates.clothing),
            fallbackClothing: clothing(templates.fallbackClothing),
            clothingPermission: permission,
          }
        startup = new api.Startup(content)
        pending = startup.prepare(
          api.createOriginalStartingInventoryEcsHost({
            actor: player,
            manager: raw.manager,
            content,
            templates,
            carryCapacity: 4000,
          }),
        )
        pending.apply()
        pending.publish()
        pending = undefined
        return startup
      },
      references() {
        references ??= new api.References({
          manager: raw.manager,
          maps: raw.maps,
          universe: api.captureAuthorityReferenceUniverse({ initial }),
          initialRows: raw.initialRows,
          sourceHistory: history,
          contentIdentity: 'a'.repeat(64),
          namespace: '5'.repeat(32),
          currentMap: () => ({ mapId: raw.map.id, nativeMapId: 1 }),
        })
        return references
      },
      finish() {
        return capture.finish(f.references(), startup)
      },
      boot(insertions: any[]) {
        const ledger = new api.Ground({ ...settings, references: f.references(), modernInsertions: insertions })
        ledgers.push(ledger)
        return ledger
      },
      close() {
        try {
          capture?.dispose()
          for (const ledger of ledgers) ledger.dispose()
          references?.dispose()
          pending?.rollback()
          initial.dispose()
          history.dispose()
          raw.close()
        } finally {
          ledgers.length = 0
          tiles.clear()
          sectors.clear()
          raw.files.clear()
          for (const key of Object.keys(f)) delete f[key]
        }
      },
    }
  cell.current = f
  if (options.capture !== false) f.capture()
  return f
}
const handleKey = (value: { low: number; high: number }) => `${value.low}:${value.high}`
function findPrefix(f: any, ledger: any, count: number) {
  return ledger
    .queryFind({ mapId: f.map.id, sector: f.point.map((value: number) => Math.floor(value / 64)) })
    .slice(0, count)
    .map((handle: any) => f.references().resolve(handle).entity.sourcePath)
}

test('controlled acquisition is explicit after the source baseline with separate loaded and Find membership', async t => {
  const f = await fixture(t),
    before = [...f.manager.entities.keys()],
    insertions = f.finish(),
    ledger = f.boot(insertions)
  assert.equal(insertions.length, 1)
  assert.equal(insertions[0].actor === f.player, true)
  assert.deepEqual(insertions[0].loaded, { mapId: f.map.id, location: f.point })
  assert.deepEqual(insertions[0].find, {
    mapId: f.map.id,
    sector: f.point.map((value: number) => Math.floor(value / 64)),
  })
  assert.equal(Object.isFrozen(insertions) && Object.isFrozen(insertions[0].find.sector), true)
  assert.deepEqual([...f.manager.entities.keys()], before)
  assert.deepEqual(findPrefix(f, ledger, 1), ['16086.json'])
  assert.throws(() => f.finish(), /consumed/)
})

test('real Gold and clothing use minted creation ordinal despite reversed final registry order', async t => {
  const f = await fixture(t),
    startup = f.start(),
    marker = startup.snapshot(),
    rows = [...f.manager.entities]
  f.manager.entities.clear()
  for (const [id, actor] of rows.reverse()) f.manager.entities.set(id, actor)
  const insertions = f.finish(),
    ledger = f.boot(insertions)
  assert.deepEqual(
    insertions.map((row: any) => row.actor.sourcePath),
    ['16086.json', marker.goldId, marker.clothingId],
  )
  assert.deepEqual(
    insertions.map((row: any) => row.loaded !== null),
    [true, false, false],
  )
  assert.deepEqual(findPrefix(f, ledger, 3), [marker.clothingId, marker.goldId, '16086.json'])
  const loaded = ledger.queryLoaded({ mapId: f.map.id, location: f.point }, (1 << 7) | (1 << 8), 0)
  assert.deepEqual(loaded, [])
})

test('rejected primary clothing retains its dropped loaded node and creation-ordered Find before fallback', async t => {
  const f = await fixture(t),
    marker = f.start(9).snapshot(),
    insertions = f.finish(),
    ledger = f.boot(insertions)
  assert.deepEqual(
    insertions.map((row: any) => row.actor.sourcePath),
    ['16086.json', marker.goldId, marker.rejectedClothingId, marker.clothingId],
  )
  assert.deepEqual(
    insertions.map((row: any) => row.loaded !== null),
    [true, false, true, false],
  )
  assert.deepEqual(findPrefix(f, ledger, 4), [
    marker.clothingId,
    marker.rejectedClothingId,
    marker.goldId,
    '16086.json',
  ])
  const rejected = f.manager.entities.get(marker.rejectedClothingId),
    expected = handleKey(f.references().handleFor(rejected)),
    loaded = ledger.queryLoaded({ mapId: f.map.id, location: f.point }, 1 << 7, 0).map(handleKey)
  assert.equal(loaded.includes(expected), true)
  assert.equal(
    ledger
      .queryLoaded({ mapId: f.map.id, location: f.point }, 1 << 7, 3)
      .map(handleKey)
      .includes(expected),
    false,
  )
  assert.equal(rejected.base.flags.has('Destroyed'), true)
})

test('reference-proven initial-modern allocations still have no admitted spatial chronology', async t => {
  const f = await fixture(t, { capture: false, extraInitial: true })
  assert.throws(() => f.capture(), /unknown initial-modern/)
})

test('late capture cannot infer PC/startup chronology from already initialized allocations', async t => {
  const f = await fixture(t, { capture: false })
  f.start()
  assert.throws(() => f.capture(), /startup already began/)
})

test('an explicitly declared but unfinished startup service cannot silently admit PC-only state', async t => {
  const f = await fixture(t),
    capture = f.capture(),
    started = f.start(),
    unfinished = new api.Startup(started.content)
  assert.throws(() => capture.finish(f.references(), unfinished), /declared startup has not completed/)
})

test('unknown post-capture allocation and an unminted source history fail closed', async t => {
  const f = await fixture(t),
    references = f.references(),
    extra = await f.manager.newEntity('unwitnessed', { Base: { prototype: 9076 } })
  extra.sourcePath = 'authority:starter:lookalike'
  extra.map = f.map
  assert.throws(() => f.finish(), /lineage capability/)
  assert.throws(
    () => api.captureAuthorityInitialSpatialOrder({ ...f.settings, history: { ...f.history } }),
    /unminted|history/,
  )
  assert.equal(references instanceof api.References, true)
})

test('captured PC pose mutation expires admission before any source list can be built', async t => {
  const f = await fixture(t)
  f.references()
  f.player.base.location.x++
  assert.throws(() => f.finish(), /controlled acquisition pose/)
  assert.throws(() => f.finish(), /consumed/)
})

test('pooled PC alias reuse cannot renew the captured allocation even with the same ID and prototype', async t => {
  const f = await fixture(t),
    original = f.player
  f.references()
  f.manager.removeEntity(original)
  const replacement = await f.manager.newEntity('0', { Base: { prototype: 16086 } })
  replacement.sourcePath = '16086.json'
  replacement.map = f.map
  assert.equal(replacement === original, true, 'real Manager pool reuses the exact Entity')
  assert.throws(() => f.finish(), /allocation changed/)
})

test('disposed capture and an unminted initial-world service cannot mint an insertion plan', async t => {
  const f = await fixture(t),
    capture = f.capture()
  capture.dispose()
  assert.throws(() => capture.finish(f.references()), /disposed|consumed/)
  assert.throws(() => api.captureAuthorityInitialSpatialOrder({ ...f.settings, initial: { ...f.initial } }), /unminted/)
})
