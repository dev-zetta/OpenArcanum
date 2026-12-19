// SPDX-License-Identifier: GPL-3.0-or-later
// Authored rule suppliers for a real AuthorityServer Native attack fixture.
import type { OriginalFieldValue, OriginalObjectRecord } from '@openarcanum/original-formats'
import type { RawEntityDocument } from '../../dist-types/shared/entity/EntityData'
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { native, sparse } =
  require('./original-generators.cts') as import('./original-generators.cts').OwnedOriginalGeneratorsFixtures
const { originalMerchantInventoryFixture } =
  require('./original-merchant-inventory.cts') as import('./original-merchant-inventory.cts').OwnedOriginalMerchantInventoryFixtures
const { originalInventoryRecipesFixture } =
  require('./original-inventory-recipes.cts') as import('./original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { originalProjectileBirthFixture } =
  require('./original-projectile-births.cts') as import('./original-projectile-births.cts').OwnedOriginalProjectileBirthFixtures
const { originalProjectileArtContentFixture } =
  require('./original-projectile-art-content.cts') as import('./original-projectile-art-content.cts').OwnedProjectileArtContentFixtures
const { originalContainerBirthSourceFixture } =
  require('./authority-container-births.cts') as import('./authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
const { artwork, item } =
  require('./original-startup.cts') as import('./original-startup.cts').OwnedOriginalStartupFixtures
const { originalItemBirthTerrainFixture } =
  require('./original-item-birth-terrain.cts') as import('./original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
const { createSpellEyeCandyFixture } =
  require('./original-spell-eye-candy.cts') as import('./original-spell-eye-candy.cts').SpellEyeCandyFixtures
const { ownedItemSpell150Source, ownedItemSpell150Names } =
  require('./original-item-spell150.cts') as import('./original-item-spell150.cts').OwnedItemSpell150Fixtures

interface Ref {
  path: string
  sha256: string
}
interface PrototypeRow {
  prototypeId: number
  source: Ref
  facts: Ref
  runtime: Ref
}
interface MobileRow {
  sourceId: string
  source: Ref
  facts: Ref
  runtime: Ref
}
interface ItemArt {
  itemGround: Ref
  itemInventory: Ref
  itemPaper: Ref
  itemSchematic: Ref
  arts: readonly { rawId: number; sourceEntry: string; file: Ref }[]
}
interface Options {
  mapId: string
  stockLocation: [number, number]
  terrain: Ref
}
type Api = Parameters<typeof originalMerchantInventoryFixture>[0] &
  Parameters<typeof originalInventoryRecipesFixture>[0] &
  Parameters<typeof originalItemBirthTerrainFixture>[0]
type Put = (path: string, value: unknown) => Ref

const supplier = 'owned/native-attack/'
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = <T,>(files: ReadonlyMap<string, Buffer>, name: string): T =>
  JSON.parse(files.get(name)!.toString('utf8')) as T
const ref = (value: unknown): value is Ref =>
  !!value &&
  typeof value === 'object' &&
  typeof Reflect.get(value, 'path') === 'string' &&
  typeof Reflect.get(value, 'sha256') === 'string'
const merchantEffects = new Map<number, string>([
  [79, 'in +1, pe +2, wp +2, ch +2'],
  [330, 'st -1, cn +1'],
  [66, 'wp +1, dx +1, be +1, cn -2, st -1, repair -2, firearms -2, picklock -2, armtrap -2, magicpts +3, age +180'],
])
const merchantAiPacket = [50, 20, 3, 20, 20, 20, 20, 20, 2, 0, 0, 2001, 100, 15, 100, 0, 1]

function nativeIntegerArray(words: readonly number[]) {
  return sparse(
    4,
    words.map((word, slot) => {
      const bytes = Buffer.alloc(4)
      bytes.writeInt32LE(word)
      return { slot, bytes }
    }),
  )
}

function merchantSeedFields(point: readonly [number, number]): Record<string, OriginalFieldValue> {
  const standpoint = { kind: 'int64', low: point[1], high: point[0] } as const
  return {
    NAME: 6623,
    FLAGS: 0x404032,
    SPELL_FLAGS: 0,
    CRITTER_FLAGS: 0,
    CRITTER_FLAGS2: 0,
    NPC_FLAGS: 0x680042,
    NPC_AI_DATA: 4,
    NPC_RETAIL_PRICE_MULTIPLIER: 90,
    NPC_REACTION_BASE: 50,
    NPC_SOCIAL_CLASS: 4,
    NPC_FACTION: 0,
    NPC_ORIGIN: 1,
    NPC_GENERATOR_DATA: -1200603008,
    NPC_WAIT: 2,
    NPC_STANDPOINT_DAY: standpoint,
    NPC_STANDPOINT_NIGHT: standpoint,
    HP_PTS: 0,
    HP_ADJ: 5,
    HP_DAMAGE: 0,
    CRITTER_FATIGUE_DAMAGE: 2,
    CRITTER_INVENTORY_NUM: 7,
    CRITTER_INVENTORY_SOURCE: 0,
    CRITTER_STAT_BASE_IDX: nativeIntegerArray([
      10, 8, 8, 8, 12, 14, 9, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 24, 0, 250, 0, 0, 3, 3, 0, 60, 0, 2,
    ]),
    CRITTER_EFFECTS_IDX: nativeIntegerArray([79, 330, 66]),
    CRITTER_EFFECT_CAUSE_IDX: nativeIntegerArray([2, 9, 0]),
  }
}

/** Copy only named byte suppliers. Preserve logical source entries and the canonical runtime prototype paths. */
function suppliers<T>(value: T, from: ReadonlyMap<string, Buffer>, put: Put, group: string): T {
  if (ref(value)) {
    const bytes = from.get(value.path)
    if (!bytes || hash(bytes) !== value.sha256) throw Error(`Missing owned supplier ${value.path}`)
    const path = value.path.startsWith('Prototypes/') ? value.path : `${supplier}${group}/${value.path}`
    return { ...value, ...put(path, bytes) }
  }
  if (Array.isArray(value)) return value.map(row => suppliers(row, from, put, group)) as T
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, suppliers(child, from, put, group)]),
    ) as T
  return value
}

function installSpellRules(put: Put) {
  const assign = (
    table: Buffer,
    index: number,
    callback: number,
    yes: number,
    no = 0x90000000,
    params = [0, -1, -1],
  ) => {
    const at = 32 + index * 32
    table.writeUInt32LE(callback, at)
    params.forEach((value, slot) => table.writeInt32LE(value, at + 4 + slot * 4))
    table.writeUInt32LE(no, at + 16)
    table.writeUInt32LE(yes, at + 24)
  }
  const friendly = Buffer.alloc(512),
    ordinary = Buffer.alloc(512)
  friendly.writeInt32LE(3)
  friendly.writeInt32LE(3, 4)
  friendly.writeInt32LE(1, 8)
  assign(friendly, 0, 0x429b50, 2, 0x90000000, [0, 1, -1])
  assign(friendly, 1, 0x429bc0, 3, 0x90000000, [0, 1, -1])
  assign(friendly, 2, 0x4246c0, 0x7000001b, 0x90000000, [-1, -1, -1])
  ordinary.writeInt32LE(3)
  ordinary.writeInt32LE(4, 4)
  assign(ordinary, 0, 0x431320, 2)
  assign(ordinary, 1, 0x429f00, 0x90000000, 3, [11, -1, -1])
  assign(ordinary, 2, 0x429c80, 0x90000000, 0x90000000, [11, -1, -1])
  assign(ordinary, 14, 0x429cd0, 0, 0x90000000, [0, 11, 1])
  put('rules/OriginalItemSpells.json', {
    format: 'openarcanum-original-item-spells',
    version: 1,
    profile: 'original-item-spell-150-v1',
    sources: {
      spellList: { ...put(`${supplier}SpellList.mes`, ownedItemSpell150Source()), sourceEntry: 'rules/SpellList.mes' },
      componentNames: {
        ...put(`${supplier}MagicTech.mes`, ownedItemSpell150Names()),
        sourceEntry: 'rules/MagicTech.mes',
      },
    },
  })
  put('rules/OriginalSpellGoals.json', {
    format: 'openarcanum-original-spell-goals',
    version: 1,
    profile: 'original-item-spell-goals-v1',
    sources: {
      friendly: { ...put(`${supplier}friendly.bin`, friendly), sourceEntry: 'Arcanum.exe/005AE7D0-005AE9D0' },
      ordinary: { ...put(`${supplier}ordinary.bin`, ordinary), sourceEntry: 'Arcanum.exe/005A8BD0-005A8DD0' },
    },
  })
  const eye = createSpellEyeCandyFixture({ castingEntries: true })
  for (const [path, bytes] of eye.files) put(path, bytes)
  put('rules/OriginalSpellEyeCandy.json', eye.document)
}

function installAmmunitionRules(put: Put, terrain: Ref, visualSources: ItemArt, arrows: { source: Ref; facts: Ref }) {
  const ground = 0x60000000,
    inventory = 0x60001000
  const prototypes = [7038, 7039, 7040, 7041].map((basicPrototypeId, ammoType) => {
    const prototypeId = basicPrototypeId + 20
    if (ammoType === 0) return { ammoType, basicPrototypeId, prototypeId, ...arrows }
    const source = native('Ammo', prototypeId, `proto/00${prototypeId} - Owned ammunition.pro`, 'prototype', {
      CURRENT_AID: ground,
      AID: ground,
      ITEM_INV_AID: inventory,
      DESTROYED_AID: -1,
      SHADOW: -1,
      LIGHT_AID: -1,
      LOCATION: null,
      ITEM_PARENT: null,
      SCRIPTS_IDX: null,
      FLAGS: 0x434,
      ITEM_WEIGHT: 4,
      AMMO_TYPE: ammoType,
      AMMO_QUANTITY: 20,
    })
    return {
      ammoType,
      basicPrototypeId,
      prototypeId,
      source: put(`${supplier}ammunition/${prototypeId}.pro`, source.bytes),
      facts: put(`${supplier}ammunition/${prototypeId}.json`, source.record),
    }
  })
  put('rules/OriginalAmmoBirths.json', {
    format: 'openarcanum-original-ammo-birth-content',
    version: 1,
    profile: 'native-ammo-basic-prototypes-v1',
    prototypes,
    visualSources,
    terrain,
  })
}

async function addOwnedNativeAttackRules(
  api: Api,
  files: Map<string, Buffer>,
  { mapId, stockLocation, terrain }: Options,
) {
  const put: Put = (path, value) => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    const previous = files.get(path)
    if (previous && !previous.equals(bytes)) throw Error(`Conflicting owned fixture file ${path}`)
    files.set(path, bytes)
    return { path, sha256: hash(bytes) }
  }
  installSpellRules(put)
  const projectile = originalProjectileBirthFixture({ ...formats, ...api })
  const projectileArt = originalProjectileArtContentFixture(projectile)
  put(
    'rules/OriginalProjectileBirths.json',
    suppliers(projectile.descriptor, projectile.files, put, 'projectile-birth'),
  )
  put(
    'rules/OriginalProjectileArt.json',
    suppliers(projectileArt.descriptor, projectileArt.files, put, 'projectile-art'),
  )
  const containers = originalContainerBirthSourceFixture(api)
  put('rules/OriginalContainerBirths.json', suppliers(containers.descriptor, containers.files, put, 'container-birth'))

  const merchant = await originalMerchantInventoryFixture(api, { runtimeInventoryProfile: true })
  const originals = merchant.files
  const generator = merchant.generatorDocument,
    inventory = merchant.inventoryDocument,
    stock = merchant.descriptor
  const prefix = `${mapId}/Sector/${stockLocation[0] >> 6}/${stockLocation[1] >> 6}/`
  const relocate = (sourceId: string) => sourceId.replace('Owned/Sector/0/0/', prefix)
  const relocated = <T,>(value: T): T => JSON.parse(JSON.stringify(value).replaceAll('Owned/Sector/0/0/', prefix)) as T

  const prototypeRows: PrototypeRow[] = [
    ...generator.prototypes,
    ...stock.prototypes,
    merchant.stock.prototype,
    ...generator.reviewedUnlistedItems.map((row: { prototype: PrototypeRow }) => row.prototype),
  ]
  const prototypesById = new Map(prototypeRows.map(row => [row.prototypeId, row]))
  const sharedBirthPrototypes = new Map<number, { source: Ref; facts: Ref }>()
  // These three canonical PROs are loaded before birth-catalog initialization.
  // Preserve the merchant fields and give both catalogs the same ART and bytes.
  for (const prototypeId of [7058, 10079, 10080]) {
    const row = prototypesById.get(prototypeId)!,
      old = json<OriginalObjectRecord>(originals, row.facts.path)
    const source = native(
      old.type,
      prototypeId,
      `proto/${String(prototypeId).padStart(6, '0')} - Owned ${old.type}.pro`,
      'prototype',
      {
        ...old.fields,
        AID: old.fields.CURRENT_AID,
        DESTROYED_AID: -1,
        SHADOW: -1,
        LIGHT_AID: -1,
      },
    )
    const facts = Buffer.from(JSON.stringify(source.record))
    originals.set(row.source.path, source.bytes)
    row.source.sha256 = hash(source.bytes)
    originals.set(row.facts.path, facts)
    row.facts.sha256 = hash(facts)
    sharedBirthPrototypes.set(
      prototypeId,
      suppliers({ source: row.source, facts: row.facts }, originals, put, 'merchant'),
    )
  }
  const recipes = originalInventoryRecipesFixture(api),
    itemArt = recipes.descriptor.visualSources as ItemArt
  const sharedItemArt: ItemArt = {
    ...suppliers({ itemPaper: itemArt.itemPaper, itemSchematic: itemArt.itemSchematic }, recipes.files, put, 'recipes'),
    ...suppliers(
      {
        itemGround: stock.visualSources.itemGround,
        itemInventory: stock.visualSources.itemInventory,
        arts: stock.visualSources.arts.filter((row: { rawId: number }) => row.rawId >>> 28 === 6),
      },
      originals,
      put,
      'merchant',
    ),
  }
  const { visualSources: ignoredItemArt, ...recipeDescriptor } = recipes.descriptor
  const declaredRecipes = suppliers(recipeDescriptor, recipes.files, put, 'recipes')
  declaredRecipes.prototypes = declaredRecipes.prototypes.map((row: { prototypeId: number }) => ({
    ...row,
    ...sharedBirthPrototypes.get(row.prototypeId),
  }))
  put('rules/OriginalInventoryRecipes.json', { ...declaredRecipes, visualSources: sharedItemArt })
  installAmmunitionRules(put, terrain, sharedItemArt, sharedBirthPrototypes.get(7058)!)

  const merchantPrototypes = [...prototypesById.values()].map(row => ({
    source: Buffer.from(originals.get(row.source.path)!),
    prototype: json<OriginalObjectRecord>(originals, row.facts.path),
    raw: json<RawEntityDocument>(originals, row.runtime.path),
    runtimePath: row.runtime.path,
  }))
  const relocateRow = (row: MobileRow, changes?: Record<string, OriginalFieldValue>) => {
    const old = json<{
      mobile: OriginalObjectRecord
      prototype: OriginalObjectRecord
      effectiveFields: unknown
      sourcePath: string
    }>(originals, row.facts.path)
    const { type, prototype, sourceEntry, serializedId, fields } = old.mobile
    const prototypeRecord = json<OriginalObjectRecord>(originals, prototypesById.get(prototype)!.facts.path)
    if (serializedId.kind !== 'guid') throw Error(`Owned merchant MOB has no GUID: ${row.sourceId}`)
    const sourceId = relocate(row.sourceId)
    const { bytes: source, record: mobile } = native(
      type,
      prototype,
      sourceEntry,
      'mobile',
      {
        ...fields,
        ...changes,
        LOCATION: { kind: 'int64', low: stockLocation[1], high: stockLocation[0] },
      },
      serializedId.id,
    )
    const raw = relocated(json<RawEntityDocument>(originals, row.runtime.path))
    raw.Base!.location = [...stockLocation]
    if (changes) {
      const { classes } = raw.Visual as { classes: { current: Record<string, unknown> } }
      const current = classes.current
      const projected = formats.projectOriginalEntity(mobile, prototypeRecord, {
        mapName: mapId,
        resolveArt: () => current,
      }).document
      for (const [component, data] of Object.entries(projected)) Object.assign(raw[component]!, data)
    }
    const facts = {
      ...old,
      mobile,
      prototype: prototypeRecord,
      sourcePath: sourceId,
      effectiveFields: formats.resolveOriginalEntityFields(mobile, prototypeRecord),
    }
    return {
      sourceId,
      source,
      mobile: mobile as OriginalObjectRecord,
      prototype: prototypeRecord,
      raw,
      references: {
        sourceId,
        source: put(`${supplier}merchant/${row.source.path}`, source),
        facts: put(`${supplier}merchant/${row.facts.path}`, facts),
        runtime: put(sourceId, raw),
      },
    }
  }
  const seed = relocateRow(generator.seed, merchantSeedFields(stockLocation)),
    children = (generator.children as MobileRow[]).map(row => relocateRow(row))
  const unlisted = (
    generator.reviewedUnlistedItems as (MobileRow & { ownerId: string; prototype: PrototypeRow })[]
  ).map(row => ({
    ...relocateRow(row),
    ownerId: relocate(row.ownerId),
    template: suppliers(row.prototype, originals, put, 'merchant'),
  }))
  const container = relocateRow(merchant.stock as MobileRow, { BLIT_ALPHA: 255, BLIT_SCALE: 100, BLIT_COLOR: 0xffffff })
  const stockItems = (stock.stockItems as MobileRow[]).map(row => relocateRow(row))
  const tile = originalItemBirthTerrainFixture(api),
    tileInput = tile.inputAt(mapId, stockLocation)
  const birthTile = {
    ...generator.birthTile,
    location: stockLocation,
    sourceEntry: tileInput.sector.sourceEntry,
    sector: put(`${supplier}merchant/birth.sec`, tileInput.sector.bytes),
    tileNames: put(`${supplier}merchant/tile-names.mes`, tileInput.tileNames.bytes),
  }
  const generatorRef = put('rules/OriginalGenerators.json', {
    ...generator,
    mapId,
    birthTile,
    seed: seed.references,
    children: children.map(row => row.references),
    prototypes: suppliers(generator.prototypes, originals, put, 'merchant'),
    visualSources: suppliers(generator.visualSources, originals, put, 'merchant'),
    reviewedUnlistedItems: unlisted.map(row => ({ ...row.references, ownerId: row.ownerId, prototype: row.template })),
  })
  const inventoryRef = put('rules/OriginalInventorySources.json', {
    ...inventory,
    owners: [
      {
        ...merchant.stock,
        ...container.references,
        mapId,
        prototype: suppliers(merchant.stock.prototype, originals, put, 'merchant'),
      },
    ],
  })
  put('rules/OriginalMerchantInventory.json', {
    ...stock,
    mapId,
    sourceNpcId: seed.sourceId,
    stockId: container.sourceId,
    generators: generatorRef,
    inventorySources: inventoryRef,
    stockItems: stockItems.map(row => row.references),
    prototypes: suppliers(stock.prototypes, originals, put, 'merchant'),
    visualSources: suppliers(stock.visualSources, originals, put, 'merchant'),
  })

  function installStartup(socialModule: Ref) {
    const sourceProfile = 'owned-starter-sequence'
    const starterItems = (
      [
        ['gold', 9076, 49, 32],
        ['clothing', 8069, 63, 52],
        ['fallbackClothing', 8130, 62, 51],
      ] as const
    ).map(([name, prototypeId, width, height]) => {
      const value = item(prototypeId)
      const type = name === 'gold' ? 'Gold' : 'Armor'
      const sourceEntry = `proto/${String(prototypeId).padStart(6, '0')} - Owned starter ${type}.pro`
      const { record, bytes } = native(type, prototypeId, sourceEntry, 'prototype', {
        ...value.facts.fields,
        AID: value.facts.fields.CURRENT_AID,
        SHADOW: -1,
        DESTROYED_AID: -1,
        BLIT_SCALE: 100,
        BLIT_ALPHA: 255,
        BLIT_COLOR: 0xffffff,
        LIGHT_AID: -1,
        LIGHT_FLAGS: 0,
        LIGHT_COLOR: 0,
        OVERLAY_LIGHT_AID: nativeIntegerArray([-1, -1, -1, -1]),
        OVERLAY_LIGHT_FLAGS: nativeIntegerArray([0, 0, 0, 0]),
        OVERLAY_LIGHT_COLOR: nativeIntegerArray([0, 0, 0, 0]),
      })
      const source = { ...put(`${supplier}startup/${prototypeId}.pro`, bytes), sourceEntry }
      const sourceFacts = put(`${supplier}startup/${prototypeId}.facts.json`, {
        ...value.facts,
        sourceSha256: source.sha256,
        fields: record.fields,
      })
      const runtime = put(`${supplier}startup/${prototypeId}.json`, value.raw)
      const inventoryArt = {
        rawId: value.facts.fields.ITEM_INV_AID,
        ...put(`${supplier}startup/${prototypeId}.ART`, artwork([{ width, height }])),
        rotation: 0,
        frame: 0,
        width,
        height,
      }
      return {
        name,
        source,
        declaration: { prototypeId, basicPrototypeId: prototypeId - 20, sourceFacts, runtime, inventoryArt },
      }
    })
    const templates = Object.fromEntries(starterItems.map(({ name, declaration }) => [name, declaration]))
    const starter = put(`${supplier}startup/starting-inventory.json`, {
      format: 'openarcanum-original-starting-inventory',
      version: 1,
      phase: 'fresh-game-before-starting-shop',
      actorId: '16086.json',
      sourceProfile,
      background: put(`${supplier}startup/background.mes`, Buffer.from('{3}{400}\n{4}{}')),
      clothing: templates.clothing.sourceFacts,
      fallbackClothing: templates.fallbackClothing.sourceFacts,
    })
    put('rules/OriginalStartup.json', {
      format: 'openarcanum-original-startup',
      version: 1,
      actorId: '16086.json',
      sourceProfile,
      socialModule,
      starter,
      templates,
      permissionArt: {
        rawId: 0x28802000,
        ...put(
          `${supplier}startup/body.ART`,
          artwork(
            Array.from({ length: 8 }, () => ({ width: 32, height: 77 })),
            { rotations: 8 },
          ),
        ),
        rotation: 4,
        frame: 0,
        width: 32,
        height: 77,
      },
    })
    const prototypes = starterItems.map(({ source, declaration }) => ({ source, converted: declaration.runtime }))
    const owners = starterItems.map(({ declaration: { prototypeId, runtime } }) => ({
      mapId,
      sourcePath: runtime.path,
      kind: 'template' as const,
      source: { kind: 'prototype' as const, prototypeId },
      converted: runtime,
    }))
    return { prototypes, owners }
  }

  return {
    installStartup,
    merchantRows: [seed, ...children, ...unlisted, container, ...stockItems],
    merchantPrototypes,
    merchantSeedId: seed.sourceId,
    merchantStockId: container.sourceId,
    merchantEffects,
    merchantAiPacket,
  }
}

module.exports = { addOwnedNativeAttackRules }
export type OwnedNativeAttackRulesFixtures = { addOwnedNativeAttackRules: typeof addOwnedNativeAttackRules }
