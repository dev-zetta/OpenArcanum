// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native records, ASCII rows and artwork; no retail data.
import type {
  OriginalInventoryRecipeContent,
  OriginalInventoryRecipeReader,
} from '../../dist-types/server/authority/OriginalInventoryRecipeContent'
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { native } =
  require('./original-generators.cts') as import('./original-generators.cts').OwnedOriginalGeneratorsFixtures
const { artwork } = require('./original-startup.cts') as import('./original-startup.cts').OwnedOriginalStartupFixtures
interface Ref {
  path: string
  sha256: string
}
interface Api {
  loadOriginalInventoryRecipes(
    value: unknown,
    reader: OriginalInventoryRecipeReader,
  ): Promise<OriginalInventoryRecipeContent | null>
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function originalInventoryRecipesFixture(api: Api) {
  const files = new Map<string, Buffer>(),
    records = new Map<number, ReturnType<typeof formats.parseOriginalPrototype>>(),
    reads: string[] = []
  const put = (name: string, value: unknown): Ref => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const groundId = 0x60000000,
    inventoryId = 0x60001000
  const ground = put(
    'art/owned-ground.ART',
    artwork(
      Array.from({ length: 8 }, () => ({ width: 3, height: 4 })),
      { rotations: 8, palettes: [0] },
    ),
  )
  const inventory = put(
    'art/owned-inventory.ART',
    artwork(
      Array.from({ length: 8 }, () => ({ width: 49, height: 33 })),
      { rotations: 8, palettes: [0, 1] },
    ),
  )
  const basics = [...Array.from({ length: 35 }, (_, index) => 10057 + index), 14062, 14063, 15065, 15066]
  const entries = [...basics, ...basics.slice(0, 7)].map((prototype, index) => ({
    chance: [100, 66, 0, -3][index % 4],
    prototype,
  }))
  const sourceText =
    'Owned syntax header outside braces.\n// {999}{ignored comment}\n' +
    Array.from({ length: 123 }, (_, index) => {
      const id = index + 1
      return `{${id}}{Owned recipe ${id}: ${id === 5 ? `27,93 ${entries.map(row => `${row.chance},${row.prototype}`).join(' ')}` : '0,0'}}`
    }).join('\r\n')
  const buyText = '{1}Owned label outside braces:{ALL}\r\n{5}Owned purchase label:{10057 10057 14062}\r\n'
  const prototypes = basics.map(basic => {
    const id = basic + 20,
      type = basic < 14000 ? 'Food' : basic < 15000 ? 'Written' : 'Generic'
    const sourceEntry = `proto/${String(id).padStart(6, '0')} - Owned ${type}.pro`
    const source = native(type, id, sourceEntry, 'prototype', {
      CURRENT_AID: groundId,
      AID: groundId,
      ITEM_INV_AID: inventoryId,
      DESTROYED_AID: -1,
      SHADOW: -1,
      LIGHT_AID: -1,
      FLAGS: 0x434,
      LOCATION: null,
      ITEM_PARENT: null,
      SCRIPTS_IDX: null,
      ITEM_FLAGS: 0x180,
      ITEM_WEIGHT: 9,
      ITEM_MAGIC_WEIGHT_ADJ: -3,
      ITEM_WORTH: 47,
      ITEM_MAGIC_TECH_COMPLEXITY: -16,
      ITEM_MANA_STORE: 31,
      ITEM_DISCIPLINE: 12,
      ITEM_SPELL_MANA_STORE: 7,
      ITEM_SPELL_1: 172,
      WRITTEN_SUBTYPE: 1,
      WRITTEN_TEXT_START_LINE: 61,
      WRITTEN_TEXT_END_LINE: 64,
      GENERIC_FLAGS: 2,
      GENERIC_USAGE_BONUS: 5,
      GENERIC_USAGE_COUNT_REMAINING: 8,
    })
    records.set(basic, source.record)
    return {
      basicPrototypeId: basic,
      prototypeId: id,
      source: put(`source/${id}.pro`, source.bytes),
      facts: put(`facts/${id}.json`, source.record),
    }
  })
  const descriptor: any = {
    format: 'openarcanum-original-inventory-recipe-content',
    version: 1,
    profile: 'original-inventory-recipes-v1',
    sourceProfile: 'installed-inventory-ascii-v1',
    recipes: {
      source: put('source/InvenSource.mes', Buffer.from(sourceText, 'ascii')),
      buySource: put('source/InvenSourceBuy.mes', Buffer.from(buyText, 'ascii')),
      selectedIds: [5],
    },
    prototypes,
    visualSources: {
      itemGround: put('source/item_ground.mes', Buffer.from('{0}{owned-ground.ART}')),
      itemInventory: put('source/item_inven.mes', Buffer.from('{0}{owned-inventory.ART}')),
      itemPaper: put('source/item_paper.mes', Buffer.from('{0}{owned-paper.ART}')),
      itemSchematic: put('source/item_schematic.mes', Buffer.from('{0}{owned-schematic.ART}')),
      arts: [
        { rawId: groundId, sourceEntry: 'art/item/owned-ground.ART', file: ground },
        { rawId: inventoryId, sourceEntry: 'art/item/owned-inventory.ART', file: inventory },
      ],
    },
  }
  const reader: OriginalInventoryRecipeReader = {
    async readBytes(name) {
      reads.push(name)
      const bytes = files.get(name)
      return bytes && Buffer.from(bytes)
    },
    async readJson(name) {
      return JSON.parse(files.get(name)!.toString('utf8'))
    },
  }
  const rewriteJson = (ref: Ref, change: (value: any) => void) => {
    const value = JSON.parse(files.get(ref.path)!.toString('utf8'))
    change(value)
    ref.sha256 = put(ref.path, value).sha256
  }
  const rewriteBytes = (ref: Ref, change: (bytes: Buffer) => Buffer) => {
    const bytes = change(Buffer.from(files.get(ref.path)!))
    files.set(ref.path, bytes)
    ref.sha256 = hash(bytes)
  }
  const replacePrototype = (basic: number, change: (record: any) => void) => {
    const old = records.get(basic)!,
      value = structuredClone(old)
    change(value)
    const bytes = formats.encodeOriginalObject(value),
      parsed = formats.parseOriginalPrototype(bytes, old.sourceEntry),
      declaration = prototypes.find(row => row.basicPrototypeId === basic)!
    files.set(declaration.source.path, bytes)
    declaration.source.sha256 = hash(bytes)
    declaration.facts.sha256 = put(declaration.facts.path, parsed).sha256
    records.set(basic, parsed)
    return parsed
  }
  const addNewspaper = () => {
    const sourceEntry = 'proto/014084 - Owned newspaper.pro',
      source = native('Written', 14084, sourceEntry, 'prototype', {
        CURRENT_AID: groundId,
        AID: groundId,
        ITEM_INV_AID: inventoryId,
        DESTROYED_AID: -1,
        SHADOW: -1,
        LIGHT_AID: -1,
        FLAGS: 0x434,
        LOCATION: null,
        ITEM_PARENT: null,
        SCRIPTS_IDX: null,
        ITEM_FLAGS: 0x80,
        ITEM_WEIGHT: 1,
        ITEM_MAGIC_WEIGHT_ADJ: 0,
        ITEM_WORTH: 2,
        ITEM_MAGIC_TECH_COMPLEXITY: 0,
        ITEM_SPELL_MANA_STORE: 0,
        WRITTEN_SUBTYPE: 2,
        WRITTEN_TEXT_START_LINE: 0,
        WRITTEN_TEXT_END_LINE: 0,
      })
    records.set(14064, source.record)
    descriptor.version = 2
    descriptor.birthOnlyPrototypes = [14064]
    prototypes.push({
      basicPrototypeId: 14064,
      prototypeId: 14084,
      source: put('source/14084.pro', source.bytes),
      facts: put('facts/14084.json', source.record),
    })
  }
  return {
    files,
    records,
    reads,
    descriptor,
    reader,
    basics,
    entries,
    groundId,
    inventoryId,
    sourceText,
    buyText,
    put,
    rewriteJson,
    rewriteBytes,
    replacePrototype,
    addNewspaper,
    async load() {
      const value = await api.loadOriginalInventoryRecipes(descriptor, reader)
      if (!value) throw new Error('Expected owned recipe content')
      return value
    },
  }
}
module.exports = { originalInventoryRecipesFixture }
export type OwnedOriginalInventoryRecipesFixtures = {
  originalInventoryRecipesFixture: typeof originalInventoryRecipesFixture
}
