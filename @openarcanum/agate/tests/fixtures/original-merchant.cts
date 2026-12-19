// SPDX-License-Identifier: GPL-3.0-or-later
// Owned version119 source-schema fixtures; no retail objects or dialogue text.
import type * as Objects from '../../../asset-converter/lib/src/maps/OriginalObject.cjs'
import type * as Converter from '../../../asset-converter/lib/src/maps/OriginalSocialCatalog.cjs'
import type * as Runtime from '../../dist-types/server/dialogue/OriginalSocialCatalog'
const crypto = require('node:crypto') as typeof import('node:crypto')
function originalMerchantFixture(api: {
  objects: typeof Objects
  converter: typeof Converter
  runtime: typeof Runtime
}) {
  const { objects, converter, runtime } = api
  const NPC = '11111111-2222-4333-8444-555555555555',
    PC = '66666666-7777-4888-8999-AAAAAAAAAAAA',
    OUTSIDE = 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF'
  const childIds = [
    '8FE23E52-A582-4716-9C6D-434145336DF5',
    '682E3D0E-6735-4928-B74C-BAF3C745961C',
    '41637B00-C67E-4907-A0BD-FDF498C931CA',
    '66884969-57A0-4896-B591-DD6C406999D7',
    '9B562A7C-D649-40A1-AD9D-AD410989EF66',
    '46EB886B-4FF6-4881-AEC8-4D0D63536D68',
    'EA7A7968-B92E-4485-B437-8CFA854AB735',
  ]
  const childPath = (index: number) => `Owned/Sector/0/0/${index === 6 ? 'Ammo' : 'Generic'}/${childIds[index]}.json`
  const npcPath = `Owned/Sector/0/0/Npc/${NPC}.json`,
    sourcePcPath = `Owned/Sector/0/0/Pc/${PC}.json`
  const hash = (value: Uint8Array) => crypto.createHash('sha256').update(value).digest('hex')
  function id(kind: 'prototype' | 'blocked' | 'null' | 'guid', value?: number | string): Objects.OriginalObjectId {
    const bytes = Buffer.alloc(24)
    bytes.writeInt16LE(kind === 'prototype' ? 1 : kind === 'blocked' ? -1 : kind === 'guid' ? 2 : 0)
    if (kind === 'prototype') bytes.writeUInt32LE(value as number, 8)
    if (kind === 'guid') {
      const [a, b, c, d, e] = (value as string).split('-')
      bytes.writeUInt32LE(parseInt(a, 16), 8)
      bytes.writeUInt16LE(parseInt(b, 16), 12)
      bytes.writeUInt16LE(parseInt(c, 16), 14)
      Buffer.from(d + e, 'hex').copy(bytes, 16)
    }
    return objects.decodeOriginalObjectId(bytes)
  }
  function sparse(
    size: number,
    values: readonly { slot: number; value: number | Objects.OriginalObjectId }[],
  ): Objects.OriginalSparseArray {
    const mask: number[] = [],
      entries = [...values]
        .sort((a, b) => a.slot - b.slot)
        .map(row => {
          while (mask.length <= row.slot >>> 5) mask.push(0)
          mask[row.slot >>> 5] = (mask[row.slot >>> 5] | (2 ** (row.slot & 31))) >>> 0
          const bytes = typeof row.value === 'number' ? Buffer.alloc(size) : objects.encodeOriginalObjectId(row.value)
          if (typeof row.value === 'number') bytes.writeInt32LE(row.value)
          return {
            slot: row.slot,
            bytes: bytes.toString('hex'),
            value: typeof row.value === 'number' ? bytes.toString('hex') : row.value,
          }
        })
    return { kind: 'sparse-array', elementSize: size, serializedBitsetId: 17, mask, entries }
  }
  function integers(values: readonly number[]): Objects.OriginalSparseArray {
    return sparse(
      4,
      values.map((value, slot) => ({ slot, value })),
    )
  }
  function object(
    typeId: 15 | 16,
    storage: 'prototype' | 'mobile',
    fields: Record<string, Objects.OriginalFieldValue>,
    guid = NPC,
  ): Objects.OriginalObjectRecord {
    const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
      all: Record<string, Objects.OriginalFieldValue> = {}
    if (storage === 'prototype')
      for (const section of schema.sections)
        for (const field of section.fields) all[field.name] = field.storage === 'i' ? 0 : null
    Object.assign(all, fields)
    const prototype = typeId === 15 ? 16086 : 17139,
      sourceEntry = `owned/${storage === 'prototype' ? prototype + '.pro' : guid + '.mob'}`
    const sections = schema.sections.map(section => {
      const mask = Array.from({ length: Math.ceil(section.fields.length / 32) }, () => 0)
      section.fields.forEach((field, index) => {
        if (Object.hasOwn(all, field.name)) mask[index >>> 5] = (mask[index >>> 5] | (2 ** (index & 31))) >>> 0
      })
      return { name: section.name, mask, source: { offset: 0, length: 0 } }
    })
    const original: Objects.OriginalObjectRecord = {
      format: 'openarcanum-original-object',
      storage,
      version: 119,
      sourceEntry,
      sourceSha256: '',
      source: { offset: 0, length: 0 },
      prototype,
      type: schema.name,
      typeId,
      prototypeId: storage === 'prototype' ? id('blocked') : id('prototype', prototype),
      serializedId: storage === 'prototype' ? id('prototype', prototype) : id('guid', guid),
      fieldCount: storage === 'prototype' ? null : Object.keys(all).length,
      sections,
      fields: all,
      fieldSpans: {},
    }
    return objects.parseOriginalObject(objects.encodeOriginalObject(original), { storage, sourceEntry })
  }
  function fixture() {
    const name = 'Owned player',
      pcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0]
    const npcStats = [10, 8, 8, 8, 12, 14, 9, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 24, 216300, 250, 0, 0, 3, 3, 0, 60, 0, 2]
    const common = {
      CURRENT_AID: 0x28002000,
      CRITTER_BASIC_SKILL_IDX: integers(Array(12).fill(0)),
      CRITTER_TECH_SKILL_IDX: integers(Array(4).fill(0)),
    }
    const player = object(15, 'prototype', {
      ...common,
      FLAGS: 16432,
      PC_PLAYER_NAME: { kind: 'string', text: name, bytes: Buffer.from(name).toString('hex') },
      CRITTER_STAT_BASE_IDX: integers(pcStats),
      CRITTER_EFFECTS_IDX: integers([64]),
      CRITTER_EFFECT_CAUSE_IDX: integers([0]),
    })
    const prototype = object(16, 'prototype', {
      ...common,
      NAME: 6623,
      FLAGS: 0x404032,
      CRITTER_STAT_BASE_IDX: integers(npcStats),
      NPC_FLAGS: 0x680042,
      NPC_AI_DATA: 4,
      NPC_RETAIL_PRICE_MULTIPLIER: 90,
      NPC_REACTION_BASE: 50,
      NPC_SOCIAL_CLASS: 4,
      NPC_GENERATOR_DATA: -1200603008,
      NPC_WAIT: 2,
      CRITTER_FATIGUE_DAMAGE: 2,
      CRITTER_EFFECTS_IDX: integers([79, 330, 66]),
      CRITTER_EFFECT_CAUSE_IDX: integers([2, 9, 0]),
    })
    const mobile = object(16, 'mobile', {
      LOCATION: { kind: 'int64', low: 1, high: 2 },
      NPC_SUBSTITUTE_INVENTORY: id('guid', OUTSIDE),
      CRITTER_INVENTORY_NUM: 7,
      CRITTER_INVENTORY_LIST_IDX: sparse(
        24,
        childIds.map((value, slot) => ({ slot, value: id('guid', value) })),
      ),
      CRITTER_ARROWS: id('guid', childIds[6]!),
    })
    const boxPath = `Owned/Sector/0/0/Container/${OUTSIDE}.json`
    const registry: Converter.OriginalSocialRegistryEntry[] = [
      {
        sourcePath: '16086.json',
        mapId: 'Owned',
        type: 'Pc',
        prototype: 16086,
        role: 'controlled-prototype',
        originalId: player.serializedId,
      },
      {
        sourcePath: npcPath,
        mapId: 'Owned',
        type: 'Npc',
        prototype: 17139,
        role: 'source',
        originalId: mobile.serializedId,
      },
      {
        sourcePath: boxPath,
        mapId: 'Owned',
        type: 'Container',
        prototype: 3045,
        role: 'source',
        originalId: id('guid', OUTSIDE),
      },
      ...childIds.map((value, index) => ({
        sourcePath: childPath(index),
        mapId: 'Owned',
        type: index === 6 ? 'Ammo' : 'Generic',
        prototype: index === 6 ? 7058 : 900000,
        role: 'source' as const,
        originalId: id('guid', value),
      })),
    ]
    const actors: Converter.OriginalSocialActorInput[] = [
      { sourcePath: '16086.json', mapId: 'Owned', record: player, prototype: player },
      { sourcePath: npcPath, mapId: 'Owned', record: mobile, prototype },
    ]
    const effectRules = {
      sourceEntry: 'owned/effect.mes',
      bytes: Buffer.from(
        '{64}{}\n{79}{in +1, pe +2, wp +2, ch +2}\n{330}{st -1, cn +1}\n{66}{wp +1, dx +1, be +1, cn -2, st -1, repair -2, firearms -2, picklock -2, armtrap -2, magicpts +3, age +180}\n',
      ),
    }
    const aiPackets = {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.from('{4}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
    }
    const input = { sourceProfile: 'owned-merchant-v1', registry, actors, aiPackets, effectRules }
    return { input, player, mobile, prototype, world: registry.map(({ originalId, ...row }) => row) }
  }
  function prepared() {
    const f = fixture(),
      output = converter.prepareOriginalSocialCatalog(f.input),
      catalog = runtime.readOriginalSocialCatalog(output.bytes, output.descriptor, f.world)
    return { ...f, output, catalog }
  }

  return { NPC, PC, OUTSIDE, childIds, childPath, npcPath, hash, id, sparse, integers, object, fixture, prepared }
}
export type OwnedOriginalMerchantFixture = typeof originalMerchantFixture
module.exports = { originalMerchantFixture }
