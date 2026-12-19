// SPDX-License-Identifier: GPL-3.0-or-later
// Shared independently authored original-format fixtures; no retail files or payloads.
import type { OriginalSocialWorldEntry } from '../../dist-types/server/dialogue/OriginalSocialCatalog'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const hash = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex')
interface Frame {
  width: number
  height: number
  stored?: number
}
function artwork(frames: readonly Frame[], options: { rotations?: 1 | 8; palettes?: readonly number[] } = {}): Buffer {
  const rotations = options.rotations ?? 1,
    palettes = options.palettes ?? [0]
  assert.equal(frames.length % rotations, 0)
  const header = Buffer.alloc(132)
  header.writeUInt32LE(rotations === 1 ? 1 : 0, 0)
  header.writeUInt32LE(6, 4)
  header.writeUInt32LE(8, 8)
  header.writeInt32LE(frames.length / rotations, 32)
  for (const slot of palettes) header.writeUInt32LE(0x1000 + slot, 12 + slot * 4)
  const table = frames.map(row => {
    const frame = Buffer.alloc(28)
    frame.writeUInt32LE(row.width, 0)
    frame.writeUInt32LE(row.height, 4)
    frame.writeUInt32LE(row.stored ?? row.width * row.height, 8)
    return frame
  })
  return Buffer.concat([
    header,
    ...palettes.map(() => Buffer.alloc(1024)),
    ...table,
    ...frames.map(row => Buffer.alloc(row.stored ?? row.width * row.height, 17)),
  ])
}
function sparse(values: readonly number[]) {
  const mask: number[] = []
  const entries = values.map((value, slot) => {
    while (mask.length <= slot >>> 5) mask.push(0)
    mask[slot >>> 5] = (mask[slot >>> 5] | (2 ** (slot & 31))) >>> 0
    const b = Buffer.alloc(4)
    b.writeInt32LE(value)
    return { slot, bytes: b.toString('hex'), value: b.toString('hex') }
  })
  return { kind: 'sparse-array', elementSize: 4, serializedBitsetId: 0, mask, entries }
}
function sourceCatalog(api: any) {
  const objects = api.objects,
    schema = objects.ORIGINAL_OBJECT_SCHEMAS[15],
    fields: Record<string, unknown> = {}
  for (const section of schema.sections)
    for (const field of section.fields) fields[field.name] = field.storage === 'i' ? 0 : null
  const stats = Array(28).fill(0)
  for (let index = 0; index < 8; index++) stats[index] = 8
  stats[17] = 1
  stats[26] = 1
  Object.assign(fields, {
    CURRENT_AID: 0x28002000,
    FLAGS: 16432,
    CRITTER_STAT_BASE_IDX: sparse(stats),
    CRITTER_BASIC_SKILL_IDX: sparse(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: sparse([0, 0, 0, 0]),
    CRITTER_EFFECTS_IDX: sparse([64]),
    CRITTER_EFFECT_CAUSE_IDX: sparse([0]),
  })
  const oid = (type: number, number = 0) => {
    const bytes = Buffer.alloc(24)
    bytes.writeInt16LE(type)
    bytes.writeUInt32LE(number, 8)
    return objects.decodeOriginalObjectId(bytes)
  }
  const source = {
    format: 'openarcanum-original-object',
    storage: 'prototype',
    version: 119,
    sourceEntry: 'owned/pc.pro',
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype: 16086,
    type: 'Pc',
    typeId: 15,
    prototypeId: oid(-1),
    serializedId: oid(1, 16086),
    fieldCount: null,
    fields,
    fieldSpans: {},
    sections: schema.sections.map((section: { name: string; fields: readonly unknown[] }) => ({
      name: section.name,
      mask: Array.from({ length: Math.ceil(section.fields.length / 32) }, (_, index) => {
        const count = Math.min(32, section.fields.length - index * 32)
        return count === 32 ? 0xffffffff : 2 ** count - 1
      }),
      source: { offset: 0, length: 0 },
    })),
  }
  const player = objects.parseOriginalObject(objects.encodeOriginalObject(source), {
    storage: 'prototype',
    sourceEntry: source.sourceEntry,
  })
  const registry = [
    {
      sourcePath: '16086.json',
      mapId: 'Owned',
      type: 'Pc',
      prototype: 16086,
      role: 'controlled-prototype',
      originalId: player.serializedId,
    },
  ]
  const prepared = api.social.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-starter-catalog',
    registry,
    actors: [{ sourcePath: '16086.json', mapId: 'Owned', record: player, prototype: player }],
    aiPackets: { sourceEntry: 'owned/ai.mes', bytes: Buffer.from('{0}{0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0}') },
    effectRules: { sourceEntry: 'owned/effects.mes', bytes: Buffer.from('{64}{}') },
  })
  return { prepared, world: registry.map(({ originalId, ...row }) => row) as OriginalSocialWorldEntry[] }
}
function item(prototype: number) {
  const gold = prototype === 9076,
    basic = prototype - 20,
    current = gold ? 0x60000003 : prototype === 8069 ? 0x60000202 : 0x600c0042
  const fields: any = {
    FLAGS: 0x434,
    SPELL_FLAGS: 0,
    ITEM_FLAGS: 0,
    OFFSET_X: 0,
    OFFSET_Y: 0,
    CURRENT_AID: current,
    ITEM_INV_AID: current + 0x1000,
    ITEM_USE_AID_FRAGMENT: gold ? -1 : current + 0x2000,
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
    ITEM_WEIGHT: gold ? 1 : prototype === 8069 ? 40 : 10,
    ITEM_MAGIC_WEIGHT_ADJ: 0,
    ITEM_WORTH: gold ? 1 : 50,
    ITEM_MANA_STORE: 0,
    ITEM_MAGIC_TECH_COMPLEXITY: 0,
    ITEM_DISCIPLINE: 0,
    ITEM_DESCRIPTION_UNKNOWN: basic,
    ITEM_DESCRIPTION_EFFECTS: basic,
    ITEM_SPELL_MANA_STORE: 0,
    ITEM_AI_ACTION: 0,
    ITEM_SPELL_1: 10000,
    ITEM_SPELL_2: 10000,
    ITEM_SPELL_3: 10000,
    ITEM_SPELL_4: 10000,
    ITEM_SPELL_5: 10000,
  }
  if (gold) Object.assign(fields, { GOLD_FLAGS: 0, GOLD_QUANTITY: 1 })
  else
    Object.assign(fields, {
      ARMOR_FLAGS: prototype === 8069 ? 10 : 2,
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
      prototype,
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
      parent: null,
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
      render: { flags: [], alpha: 255, scale: 100, color: 16777215 },
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: current,
          resourcePath: `Original/item/owned_${prototype}`,
          frame: 0,
          stage: 'North',
        },
      },
    },
  }
  raw[gold ? 'Gold' : 'Armor'] = gold
    ? { flags: [], quantity: 1 }
    : {
        flags: prototype === 8069 ? ['SizeMedium', 'MaleOnly'] : ['SizeMedium'],
        armorClassAdjustment: 2,
        magicArmorClassAdjustment: 0,
        silentMoveAdjustment: 0,
        magicSilentMoveAdjustment: 0,
        unarmedBonusDamage: 0,
      }
  const facts = {
    format: gold ? 'openarcanum-original-starting-gold' : 'openarcanum-original-starting-clothing',
    version: 1,
    prototypeId: prototype,
    basicPrototypeId: basic,
    sourceSha256: hash(`owned-source-${prototype}`),
    fields,
  }
  return { facts, raw }
}
function originalStartupFixture(api: any) {
  const f = sourceCatalog(api),
    files = new Map<string, Buffer>(),
    jsonReads: string[] = [],
    byteReads: string[] = []
  const put = (path: string, input: unknown) => {
    const bytes = Buffer.isBuffer(input) ? Buffer.from(input) : Buffer.from(JSON.stringify(input))
    files.set(path, bytes)
    return { path, sha256: hash(bytes) }
  }
  const module = put('rules/social-module.json', { ...f.prepared.descriptor, catalog: 'rules/social.json' })
  files.set('rules/social.json', Buffer.from(f.prepared.bytes))
  const templates: any = {}
  for (const [name, id] of [
    ['gold', 9076],
    ['clothing', 8069],
    ['fallbackClothing', 8130],
  ] as const) {
    const value = item(id),
      width = id === 9076 ? 49 : id === 8069 ? 63 : 62,
      height = id === 9076 ? 32 : id === 8069 ? 52 : 51
    templates[name] = {
      prototypeId: id,
      basicPrototypeId: id - 20,
      sourceFacts: put(`source/${id}.json`, value.facts),
      runtime: put(`templates/${id}.json`, value.raw),
      inventoryArt: {
        rawId: value.facts.fields.ITEM_INV_AID,
        ...put(`art/${id}.ART`, artwork([{ width, height }])),
        rotation: 0,
        frame: 0,
        width,
        height,
      },
    }
  }
  const background = put('source/background.mes', Buffer.from('{3}{400}\n{4}{}'))
  const starterValue = {
    format: 'openarcanum-original-starting-inventory',
    version: 1,
    phase: 'fresh-game-before-starting-shop',
    sourceProfile: 'owned-starter-sequence',
    actorId: '16086.json',
    background,
    clothing: templates.clothing.sourceFacts,
    fallbackClothing: templates.fallbackClothing.sourceFacts,
  }
  const descriptor: any = {
    format: 'openarcanum-original-startup',
    version: 1,
    actorId: '16086.json',
    sourceProfile: starterValue.sourceProfile,
    socialModule: module,
    starter: put('rules/starter.json', starterValue),
    templates,
    permissionArt: {
      rawId: 0x28802000,
      ...put(
        'art/body.ART',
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
  }
  const reader = {
    world: f.world,
    async readBytes(path: string) {
      byteReads.push(path)
      return files.get(path)
    },
    async readJson(path: string) {
      jsonReads.push(path)
      const bytes = files.get(path)
      return bytes ? JSON.parse(bytes.toString('utf8')) : undefined
    },
  }
  const rewrite = (reference: { path: string; sha256: string }, change: (value: any) => void) => {
    const value = JSON.parse(files.get(reference.path)!.toString('utf8'))
    change(value)
    const replacement = put(reference.path, value)
    reference.sha256 = replacement.sha256
  }
  return {
    files,
    descriptor,
    reader,
    jsonReads,
    byteReads,
    rewrite,
    load: () => api.loadOriginalStartup(descriptor, reader),
  }
}

export type OwnedOriginalStartupFixtures = {
  artwork: typeof artwork
  sourceCatalog: typeof sourceCatalog
  item: typeof item
  originalStartupFixture: typeof originalStartupFixture
  hash: typeof hash
}
module.exports = { artwork, sourceCatalog, item, originalStartupFixture, hash }
