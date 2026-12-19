// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { originalObjectTypeId } from './OriginalObjectType.cjs'

export interface OriginalSourceSpan {
  readonly offset: number
  readonly length: number
}
interface ObjectIdBytes {
  /** All 24 serialized bytes, including unused union bytes and padding. */ readonly raw: string
}
export type OriginalObjectId = ObjectIdBytes &
  (
    | { readonly kind: 'null' | 'blocked' }
    | { readonly kind: 'handle'; readonly low: number; readonly high: number }
    | { readonly kind: 'prototype'; readonly id: number }
    | { readonly kind: 'guid'; readonly id: string }
    | {
        readonly kind: 'position'
        readonly x: number
        readonly y: number
        readonly temporaryId: number
        readonly map: number
      }
  )
export interface OriginalInt64 {
  readonly kind: 'int64'
  readonly low: number
  readonly high: number
}
export interface OriginalString {
  readonly kind: 'string'
  readonly text: string /** Bytes before the NUL terminator. */
  readonly bytes: string
}
export interface OriginalSparseEntry {
  readonly slot: number
  readonly bytes: string
  readonly value: OriginalObjectId | string
}
export interface OriginalSparseArray {
  readonly kind: 'sparse-array'
  readonly elementSize: number
  /** Historical serialized in-memory index; retained without interpreting it as a live handle. */
  readonly serializedBitsetId: number
  readonly mask: readonly number[]
  readonly entries: readonly OriginalSparseEntry[]
}
export type OriginalFieldValue = number | null | OriginalInt64 | OriginalObjectId | OriginalSparseArray | OriginalString
export type OriginalFieldStorage = 'i' | 'q' | 'h' | 's' | 'a4' | 'a8' | 'a12' | 'a16' | 'ah'
export interface OriginalFieldDefinition {
  readonly id: number
  readonly name: string
  readonly storage: OriginalFieldStorage
}
export interface OriginalObjectSection {
  readonly name: string
  readonly fields: readonly OriginalFieldDefinition[]
}
export interface OriginalObjectSchema {
  readonly typeId: number
  readonly name: string
  readonly sections: readonly OriginalObjectSection[]
}
export interface OriginalObjectOptions {
  readonly storage: 'prototype' | 'mobile' | 'static'
  readonly sourceEntry?: string
}
export interface OriginalObject {
  readonly format: 'openarcanum-original-object'
  readonly storage: OriginalObjectOptions['storage']
  readonly version: 119
  readonly sourceEntry: string
  /** Hash of this object record, not the containing SEC. */
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
  readonly prototype: number
  readonly type: string
  readonly typeId: number
  readonly prototypeId: OriginalObjectId
  readonly serializedId: OriginalObjectId
  /** PRO stores all fields without this count; MOB/SEC stores sparse overrides. */
  readonly fieldCount: number | null
  readonly sections: readonly {
    readonly name: string
    readonly mask: readonly number[]
    readonly source: OriginalSourceSpan
  }[]
  /** An absent own key means inherit; present null means an explicit null pointer. */
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  readonly fieldSpans: Readonly<Record<string, OriginalSourceSpan & { readonly presence?: 0 | 1 }>>
}
export type OriginalObjectRecord = OriginalObject
export const ORIGINAL_OBJECT_LIMITS = Object.freeze({
  maxRecordBytes: 4 * 1024 * 1024,
  maxArrayCount: 65536,
  maxBitsetWords: 4096,
  maxStringBytes: 1024 * 1024,
})
export class OriginalObjectError extends Error {
  constructor(
    readonly sourceEntry: string,
    readonly offset: number,
    message: string,
  ) {
    super(`Original object ${sourceEntry}@${offset}: ${message}`)
    this.name = 'OriginalObjectError'
  }
}
const hash = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex')
const u32 = (value: number): number => {
  if (!Number.isSafeInteger(value) || value < 0 || value > 0xffffffff)
    throw new RangeError('Expected an unsigned 32-bit integer')
  return value
}
const i32 = (value: number): number => {
  if (!Number.isSafeInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    throw new RangeError('Expected a signed 32-bit integer')
  return value
}
const hexBytes = (hex: string, size?: number): Buffer => {
  if (typeof hex !== 'string' || !/^(?:[0-9a-f]{2})*$/.test(hex) || (size !== undefined && hex.length !== size * 2))
    throw new Error('Invalid retained binary bytes')
  return Buffer.from(hex, 'hex')
}
const span = (offset: number, length: number): OriginalSourceSpan => Object.freeze({ offset, length })

/** Bounded shared cursor. Its offsets are always relative to the supplied byte view. */
export class OriginalObjectReader {
  offset: number
  constructor(
    readonly bytes: Buffer,
    readonly sourceEntry: string,
    offset = 0,
    readonly end = bytes.length,
  ) {
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(end) || offset < 0 || end < offset || end > bytes.length)
      throw new OriginalObjectError(sourceEntry, offset, 'Invalid reader range')
    this.offset = offset
  }
  fail(message: string): never {
    throw new OriginalObjectError(this.sourceEntry, this.offset, message)
  }
  take(size: number): Buffer {
    if (!Number.isSafeInteger(size) || size < 0 || size > this.end - this.offset) return this.fail('Truncated record')
    const result = this.bytes.subarray(this.offset, this.offset + size)
    this.offset += size
    return result
  }
  u32(): number {
    return this.take(4).readUInt32LE()
  }
  i32(): number {
    return this.take(4).readInt32LE()
  }
}

/** ObjectID has a signed type tag, six padding bytes, and a sixteen-byte union. */
export function decodeOriginalObjectId(input: Uint8Array): OriginalObjectId {
  const bytes = Buffer.from(input)
  if (bytes.length !== 24) throw new Error('Original ObjectID requires 24 bytes')
  const raw = bytes.toString('hex'),
    type = bytes.readInt16LE()
  if (type === 0 || type === -1) return Object.freeze({ kind: type === 0 ? 'null' : 'blocked', raw })
  if (type === -2)
    return Object.freeze({ kind: 'handle', low: bytes.readUInt32LE(8), high: bytes.readUInt32LE(12), raw })
  if (type === 1) return Object.freeze({ kind: 'prototype', id: bytes.readUInt32LE(8), raw })
  if (type === 2) {
    const hex = bytes.subarray(8).toString('hex')
    const id =
      `${bytes.readUInt32LE(8).toString(16).padStart(8, '0')}-${bytes.readUInt16LE(12).toString(16).padStart(4, '0')}-${bytes.readUInt16LE(14).toString(16).padStart(4, '0')}-${hex.slice(16, 20)}-${hex.slice(20)}`.toUpperCase()
    if (id === '00000000-0000-0000-0000-000000000000') throw new Error('Original ObjectID has a zero GUID')
    return Object.freeze({ kind: 'guid', id, raw })
  }
  if (type === 3)
    return Object.freeze({
      kind: 'position',
      x: bytes.readUInt32LE(8),
      y: bytes.readUInt32LE(12),
      temporaryId: bytes.readInt32LE(16),
      map: bytes.readInt32LE(20),
      raw,
    })
  throw new Error(`Unsupported original ObjectID type ${type}`)
}
export function encodeOriginalObjectId(id: OriginalObjectId): Buffer {
  const bytes = hexBytes(id.raw, 24)
  if (id.kind === 'null' || id.kind === 'blocked') bytes.writeInt16LE(id.kind === 'null' ? 0 : -1)
  else if (id.kind === 'prototype') {
    bytes.writeInt16LE(1)
    bytes.writeUInt32LE(u32(id.id), 8)
  } else if (id.kind === 'handle') {
    bytes.writeInt16LE(-2)
    bytes.writeUInt32LE(u32(id.low), 8)
    bytes.writeUInt32LE(u32(id.high), 12)
  } else if (id.kind === 'position') {
    bytes.writeInt16LE(3)
    bytes.writeUInt32LE(u32(id.x), 8)
    bytes.writeUInt32LE(u32(id.y), 12)
    bytes.writeInt32LE(i32(id.temporaryId), 16)
    bytes.writeInt32LE(i32(id.map), 20)
  } else if (id.kind === 'guid') {
    if (!/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/.test(id.id))
      throw new Error('Invalid normalized original GUID')
    const [a, b, c, d, e] = id.id.split('-')
    bytes.writeInt16LE(2)
    bytes.writeUInt32LE(parseInt(a!, 16), 8)
    bytes.writeUInt16LE(parseInt(b!, 16), 12)
    bytes.writeUInt16LE(parseInt(c!, 16), 14)
    Buffer.from(d! + e!, 'hex').copy(bytes, 16)
  } else throw new Error('Invalid original ObjectID kind')
  // Reuse the decoder to reject nonsensical GUIDs and unknown representations.
  decodeOriginalObjectId(bytes)
  return bytes
}

// Schema declarations are ordered by supplied original Obj.h. Storage widths
// correspond to field_map_type_init / obj_data_read_file and PcQuestState (16).
// They describe wire layout only, without claiming gameplay support for a type.
const section = (name: string, firstId: number, fields: string): OriginalObjectSection =>
  Object.freeze({
    name,
    fields: Object.freeze(
      fields.split(/\s+/).map((field, index) => {
        const [fieldName, storage] = field.split(':')
        return Object.freeze({ id: firstId + index, name: fieldName!, storage: storage as OriginalFieldStorage })
      }),
    ),
  })
const BASE = section(
  'base',
  1,
  'CURRENT_AID:i LOCATION:q OFFSET_X:i OFFSET_Y:i SHADOW:i OVERLAY_FORE:a4 OVERLAY_BACK:a4 UNDERLAY:a4 BLIT_FLAGS:i BLIT_COLOR:i BLIT_ALPHA:i BLIT_SCALE:i LIGHT_FLAGS:i LIGHT_AID:i LIGHT_COLOR:i OVERLAY_LIGHT_FLAGS:a4 OVERLAY_LIGHT_AID:a4 OVERLAY_LIGHT_COLOR:a4 FLAGS:i SPELL_FLAGS:i BLOCKING_MASK:i NAME:i DESCRIPTION:i AID:i DESTROYED_AID:i AC:i HP_PTS:i HP_ADJ:i HP_DAMAGE:i MATERIAL:i RESISTANCE_IDX:a4 SCRIPTS_IDX:a12 SOUND_EFFECT:i CATEGORY:i PAD_IAS_1:a4 PAD_I64AS_1:a8',
)
const WALL = section('wall', 39, 'WALL_FLAGS:i WALL_PAD_I_1:i WALL_PAD_I_2:i WALL_PAD_IAS_1:a4 WALL_PAD_I64AS_1:a8')
const PORTAL = section(
  'portal',
  46,
  'PORTAL_FLAGS:i PORTAL_LOCK_DIFFICULTY:i PORTAL_KEY_ID:i PORTAL_NOTIFY_NPC:i PORTAL_PAD_I_1:i PORTAL_PAD_I_2:i PORTAL_PAD_IAS_1:a4 PORTAL_PAD_I64AS_1:a8',
)
const CONTAINER = section(
  'container',
  56,
  'CONTAINER_FLAGS:i CONTAINER_LOCK_DIFFICULTY:i CONTAINER_KEY_ID:i CONTAINER_INVENTORY_NUM:i CONTAINER_INVENTORY_LIST_IDX:ah CONTAINER_INVENTORY_SOURCE:i CONTAINER_NOTIFY_NPC:i CONTAINER_PAD_I_1:i CONTAINER_PAD_I_2:i CONTAINER_PAD_IAS_1:a4 CONTAINER_PAD_I64AS_1:a8',
)
const SCENERY = section(
  'scenery',
  69,
  'SCENERY_FLAGS:i SCENERY_WHOS_IN_ME:h SCENERY_RESPAWN_DELAY:i SCENERY_PAD_I_2:i SCENERY_PAD_IAS_1:a4 SCENERY_PAD_I64AS_1:a8',
)
const PROJECTILE = section(
  'projectile',
  77,
  'PROJECTILE_FLAGS_COMBAT:i PROJECTILE_FLAGS_COMBAT_DAMAGE:i PROJECTILE_HIT_LOC:i PROJECTILE_PARENT_WEAPON:h PROJECTILE_PAD_I_1:i PROJECTILE_PAD_I_2:i PROJECTILE_PAD_IAS_1:a4 PROJECTILE_PAD_I64AS_1:a8',
)
const ITEM = section(
  'item',
  87,
  'ITEM_FLAGS:i ITEM_PARENT:h ITEM_WEIGHT:i ITEM_MAGIC_WEIGHT_ADJ:i ITEM_WORTH:i ITEM_MANA_STORE:i ITEM_INV_AID:i ITEM_INV_LOCATION:i ITEM_USE_AID_FRAGMENT:i ITEM_MAGIC_TECH_COMPLEXITY:i ITEM_DISCIPLINE:i ITEM_DESCRIPTION_UNKNOWN:i ITEM_DESCRIPTION_EFFECTS:i ITEM_SPELL_1:i ITEM_SPELL_2:i ITEM_SPELL_3:i ITEM_SPELL_4:i ITEM_SPELL_5:i ITEM_SPELL_MANA_STORE:i ITEM_AI_ACTION:i ITEM_PAD_I_1:i ITEM_PAD_IAS_1:a4 ITEM_PAD_I64AS_1:a8',
)
const WEAPON = section(
  'weapon',
  112,
  'WEAPON_FLAGS:i WEAPON_PAPER_DOLL_AID:i WEAPON_BONUS_TO_HIT:i WEAPON_MAGIC_HIT_ADJ:i WEAPON_DAMAGE_LOWER_IDX:a4 WEAPON_DAMAGE_UPPER_IDX:a4 WEAPON_MAGIC_DAMAGE_ADJ_IDX:a4 WEAPON_SPEED_FACTOR:i WEAPON_MAGIC_SPEED_ADJ:i WEAPON_RANGE:i WEAPON_MAGIC_RANGE_ADJ:i WEAPON_MIN_STRENGTH:i WEAPON_MAGIC_MIN_STRENGTH_ADJ:i WEAPON_AMMO_TYPE:i WEAPON_AMMO_CONSUMPTION:i WEAPON_MISSILE_AID:i WEAPON_VISUAL_EFFECT_AID:i WEAPON_CRIT_HIT_CHART:i WEAPON_MAGIC_CRIT_HIT_CHANCE:i WEAPON_MAGIC_CRIT_HIT_EFFECT:i WEAPON_CRIT_MISS_CHART:i WEAPON_MAGIC_CRIT_MISS_CHANCE:i WEAPON_MAGIC_CRIT_MISS_EFFECT:i WEAPON_PAD_I_1:i WEAPON_PAD_I_2:i WEAPON_PAD_IAS_1:a4 WEAPON_PAD_I64AS_1:a8',
)
const AMMO = section(
  'ammo',
  141,
  'AMMO_FLAGS:i AMMO_QUANTITY:i AMMO_TYPE:i AMMO_PAD_I_1:i AMMO_PAD_I_2:i AMMO_PAD_IAS_1:a4 AMMO_PAD_I64AS_1:a8',
)
const ARMOR = section(
  'armor',
  150,
  'ARMOR_FLAGS:i ARMOR_PAPER_DOLL_AID:i ARMOR_AC_ADJ:i ARMOR_MAGIC_AC_ADJ:i ARMOR_RESISTANCE_ADJ_IDX:a4 ARMOR_MAGIC_RESISTANCE_ADJ_IDX:a4 ARMOR_SILENT_MOVE_ADJ:i ARMOR_MAGIC_SILENT_MOVE_ADJ:i ARMOR_UNARMED_BONUS_DAMAGE:i ARMOR_PAD_I_2:i ARMOR_PAD_IAS_1:a4 ARMOR_PAD_I64AS_1:a8',
)
const GOLD = section(
  'gold',
  164,
  'GOLD_FLAGS:i GOLD_QUANTITY:i GOLD_PAD_I_1:i GOLD_PAD_I_2:i GOLD_PAD_IAS_1:a4 GOLD_PAD_I64AS_1:a8',
)
const FOOD = section('food', 172, 'FOOD_FLAGS:i FOOD_PAD_I_1:i FOOD_PAD_I_2:i FOOD_PAD_IAS_1:a4 FOOD_PAD_I64AS_1:a8')
const SCROLL = section(
  'scroll',
  179,
  'SCROLL_FLAGS:i SCROLL_PAD_I_1:i SCROLL_PAD_I_2:i SCROLL_PAD_IAS_1:a4 SCROLL_PAD_I64AS_1:a8',
)
const KEY = section('key', 186, 'KEY_KEY_ID:i KEY_PAD_I_1:i KEY_PAD_I_2:i KEY_PAD_IAS_1:a4 KEY_PAD_I64AS_1:a8')
const KEY_RING = section(
  'key_ring',
  193,
  'KEY_RING_FLAGS:i KEY_RING_LIST_IDX:a4 KEY_RING_PAD_I_1:i KEY_RING_PAD_I_2:i KEY_RING_PAD_IAS_1:a4 KEY_RING_PAD_I64AS_1:a8',
)
const WRITTEN = section(
  'written',
  201,
  'WRITTEN_FLAGS:i WRITTEN_SUBTYPE:i WRITTEN_TEXT_START_LINE:i WRITTEN_TEXT_END_LINE:i WRITTEN_PAD_I_1:i WRITTEN_PAD_I_2:i WRITTEN_PAD_IAS_1:a4 WRITTEN_PAD_I64AS_1:a8',
)
const GENERIC = section(
  'generic',
  211,
  'GENERIC_FLAGS:i GENERIC_USAGE_BONUS:i GENERIC_USAGE_COUNT_REMAINING:i GENERIC_PAD_IAS_1:a4 GENERIC_PAD_I64AS_1:a8',
)
const CRITTER = section(
  'critter',
  218,
  'CRITTER_FLAGS:i CRITTER_FLAGS2:i CRITTER_STAT_BASE_IDX:a4 CRITTER_BASIC_SKILL_IDX:a4 CRITTER_TECH_SKILL_IDX:a4 CRITTER_SPELL_TECH_IDX:a4 CRITTER_FATIGUE_PTS:i CRITTER_FATIGUE_ADJ:i CRITTER_FATIGUE_DAMAGE:i CRITTER_CRIT_HIT_CHART:i CRITTER_EFFECTS_IDX:a4 CRITTER_EFFECT_CAUSE_IDX:a4 CRITTER_FLEEING_FROM:h CRITTER_PORTRAIT:i CRITTER_GOLD:h CRITTER_ARROWS:h CRITTER_BULLETS:h CRITTER_POWER_CELLS:h CRITTER_FUEL:h CRITTER_INVENTORY_NUM:i CRITTER_INVENTORY_LIST_IDX:ah CRITTER_INVENTORY_SOURCE:i CRITTER_DESCRIPTION_UNKNOWN:i CRITTER_FOLLOWER_IDX:ah CRITTER_TELEPORT_DEST:q CRITTER_TELEPORT_MAP:i CRITTER_DEATH_TIME:i CRITTER_AUTO_LEVEL_SCHEME:i CRITTER_PAD_I_1:i CRITTER_PAD_I_2:i CRITTER_PAD_I_3:i CRITTER_PAD_IAS_1:a4 CRITTER_PAD_I64AS_1:a8',
)
const PC = section(
  'pc',
  253,
  'PC_FLAGS:i PC_FLAGS_FATE:i PC_REPUTATION_IDX:a4 PC_REPUTATION_TS_IDX:a8 PC_BACKGROUND:i PC_BACKGROUND_TEXT:i PC_QUEST_IDX:a16 PC_BLESSING_IDX:a4 PC_BLESSING_TS_IDX:a8 PC_CURSE_IDX:a4 PC_CURSE_TS_IDX:a8 PC_PARTY_ID:i PC_RUMOR_IDX:a8 PC_PAD_IAS_2:a4 PC_SCHEMATICS_FOUND_IDX:a4 PC_LOGBOOK_EGO_IDX:a4 PC_FOG_MASK:i PC_PLAYER_NAME:s PC_BANK_MONEY:i PC_GLOBAL_FLAGS:a4 PC_GLOBAL_VARIABLES:a4 PC_PAD_I_1:i PC_PAD_I_2:i PC_PAD_IAS_1:a4 PC_PAD_I64AS_1:a8',
)
const NPC = section(
  'npc',
  280,
  'NPC_FLAGS:i NPC_LEADER:h NPC_AI_DATA:i NPC_COMBAT_FOCUS:h NPC_WHO_HIT_ME_LAST:h NPC_EXPERIENCE_WORTH:i NPC_EXPERIENCE_POOL:i NPC_WAYPOINTS_IDX:a8 NPC_WAYPOINT_CURRENT:i NPC_STANDPOINT_DAY:q NPC_STANDPOINT_NIGHT:q NPC_ORIGIN:i NPC_FACTION:i NPC_RETAIL_PRICE_MULTIPLIER:i NPC_SUBSTITUTE_INVENTORY:h NPC_REACTION_BASE:i NPC_SOCIAL_CLASS:i NPC_REACTION_PC_IDX:ah NPC_REACTION_LEVEL_IDX:a4 NPC_REACTION_TIME_IDX:a4 NPC_WAIT:i NPC_GENERATOR_DATA:i NPC_PAD_I_1:i NPC_DAMAGE_IDX:a4 NPC_SHIT_LIST_IDX:ah',
)
const TRAP = section('trap', 307, 'TRAP_FLAGS:i TRAP_DIFFICULTY:i TRAP_PAD_I_2:i TRAP_PAD_IAS_1:a4 TRAP_PAD_I64AS_1:a8')
export const ORIGINAL_OBJECT_SCHEMAS: readonly OriginalObjectSchema[] = Object.freeze([
  Object.freeze({ typeId: originalObjectTypeId('Wall')!, name: 'Wall', sections: Object.freeze([BASE, WALL]) }),
  Object.freeze({ typeId: originalObjectTypeId('Portal')!, name: 'Portal', sections: Object.freeze([BASE, PORTAL]) }),
  Object.freeze({
    typeId: originalObjectTypeId('Container')!,
    name: 'Container',
    sections: Object.freeze([BASE, CONTAINER]),
  }),
  Object.freeze({
    typeId: originalObjectTypeId('Scenery')!,
    name: 'Scenery',
    sections: Object.freeze([BASE, SCENERY]),
  }),
  Object.freeze({
    typeId: originalObjectTypeId('Projectile')!,
    name: 'Projectile',
    sections: Object.freeze([BASE, PROJECTILE]),
  }),
  Object.freeze({
    typeId: originalObjectTypeId('Weapon')!,
    name: 'Weapon',
    sections: Object.freeze([BASE, ITEM, WEAPON]),
  }),
  Object.freeze({ typeId: originalObjectTypeId('Ammo')!, name: 'Ammo', sections: Object.freeze([BASE, ITEM, AMMO]) }),
  Object.freeze({
    typeId: originalObjectTypeId('Armor')!,
    name: 'Armor',
    sections: Object.freeze([BASE, ITEM, ARMOR]),
  }),
  Object.freeze({ typeId: originalObjectTypeId('Gold')!, name: 'Gold', sections: Object.freeze([BASE, ITEM, GOLD]) }),
  Object.freeze({ typeId: originalObjectTypeId('Food')!, name: 'Food', sections: Object.freeze([BASE, ITEM, FOOD]) }),
  Object.freeze({
    typeId: originalObjectTypeId('Scroll')!,
    name: 'Scroll',
    sections: Object.freeze([BASE, ITEM, SCROLL]),
  }),
  Object.freeze({ typeId: originalObjectTypeId('Key')!, name: 'Key', sections: Object.freeze([BASE, ITEM, KEY]) }),
  Object.freeze({
    typeId: originalObjectTypeId('KeyRing')!,
    name: 'KeyRing',
    sections: Object.freeze([BASE, ITEM, KEY_RING]),
  }),
  Object.freeze({
    typeId: originalObjectTypeId('Written')!,
    name: 'Written',
    sections: Object.freeze([BASE, ITEM, WRITTEN]),
  }),
  Object.freeze({
    typeId: originalObjectTypeId('Generic')!,
    name: 'Generic',
    sections: Object.freeze([BASE, ITEM, GENERIC]),
  }),
  Object.freeze({ typeId: originalObjectTypeId('Pc')!, name: 'Pc', sections: Object.freeze([BASE, CRITTER, PC]) }),
  Object.freeze({ typeId: originalObjectTypeId('Npc')!, name: 'Npc', sections: Object.freeze([BASE, CRITTER, NPC]) }),
  Object.freeze({ typeId: originalObjectTypeId('Trap')!, name: 'Trap', sections: Object.freeze([BASE, TRAP]) }),
])

// Only immutable schema facts are indexed. Current object values, inherited
// prototype values and runtime owners must still come from their own services.
const fieldsByType: readonly Readonly<Record<number, OriginalFieldDefinition>>[] = Object.freeze(
  ORIGINAL_OBJECT_SCHEMAS.map(schema => {
    const fields: Record<number, OriginalFieldDefinition> = Object.create(null)
    for (const section of schema.sections)
      for (const field of section.fields) {
        if (Object.hasOwn(fields, field.id)) throw new Error(`Duplicate original field ${field.id} in ${schema.name}`)
        fields[field.id] = field
      }
    return Object.freeze(fields)
  }),
)

/** Resolve a serialized numeric field in the selected original object type.
 * Section sentinels, fields belonging to other types and computed fields
 * (including TYPE/0x14f) return null. No absent value is synthesized as zero. */
export function originalObjectFieldDefinition(typeId: number, fieldId: number): OriginalFieldDefinition | null {
  if (
    !Number.isInteger(typeId) ||
    typeId < 0 ||
    typeId >= fieldsByType.length ||
    !Number.isInteger(fieldId) ||
    fieldId < 1 ||
    fieldId >= 0x14f
  )
    return null
  return fieldsByType[typeId]![fieldId] ?? null
}

/** Shared serialized field codec for complete records and native difference
 * records. Pointer presence, explicit nulls and sparse slots keep the same
 * wire representation in both formats; applying a difference is separate. */
export function readOriginalFieldValue(
  reader: OriginalObjectReader,
  storage: OriginalFieldStorage,
): { value: OriginalFieldValue; presence?: 0 | 1 } {
  if (storage === 'i') return { value: reader.i32() }
  const presence = reader.take(1)[0]
  if (presence !== 0 && presence !== 1) return reader.fail('Invalid field presence marker')
  if (presence === 0) return { value: null, presence }
  if (storage === 'q')
    return { value: Object.freeze({ kind: 'int64', low: reader.u32(), high: reader.u32() }), presence }
  if (storage === 'h') return { value: decodeOriginalObjectId(reader.take(24)), presence }
  if (storage === 's') {
    const length = reader.u32()
    if (length > ORIGINAL_OBJECT_LIMITS.maxStringBytes) return reader.fail('String exceeds byte limit')
    const bytes = reader.take(length + 1)
    if (bytes[length] !== 0 || bytes.subarray(0, length).includes(0))
      return reader.fail('Invalid serialized string terminator')
    return {
      value: Object.freeze({
        kind: 'string',
        text: new TextDecoder('windows-1252').decode(bytes.subarray(0, length)),
        bytes: bytes.subarray(0, length).toString('hex'),
      }),
      presence,
    }
  }
  const elementSize = reader.u32(),
    count = reader.u32(),
    serializedBitsetId = reader.u32()
  if (
    elementSize !== (storage === 'ah' ? 24 : Number(storage.slice(1))) ||
    count > ORIGINAL_OBJECT_LIMITS.maxArrayCount
  )
    return reader.fail('Invalid sparse-array dimensions')
  const payload = reader.take(elementSize * count),
    wordCount = reader.u32()
  if (wordCount > ORIGINAL_OBJECT_LIMITS.maxBitsetWords) return reader.fail('Sparse-array mask exceeds word limit')
  const mask = Object.freeze(Array.from({ length: wordCount }, () => reader.u32())),
    entries: OriginalSparseEntry[] = []
  for (let word = 0; word < mask.length; word++)
    for (let bit = 0; bit < 32; bit++) {
      if (!(mask[word]! & (1 << bit))) continue
      if (entries.length >= count) return reader.fail('Sparse-array count differs from mask')
      const bytes = payload.subarray(entries.length * elementSize, (entries.length + 1) * elementSize),
        raw = bytes.toString('hex')
      entries.push(
        Object.freeze({
          slot: word * 32 + bit,
          bytes: raw,
          value: storage === 'ah' ? decodeOriginalObjectId(bytes) : raw,
        }),
      )
    }
  if (entries.length !== count) return reader.fail('Sparse-array count differs from mask')
  return {
    value: Object.freeze({
      kind: 'sparse-array',
      elementSize,
      serializedBitsetId,
      mask,
      entries: Object.freeze(entries),
    }),
    presence,
  }
}

/** Shared record decoder for solitary MOB/PRO files and sequential SEC records.
 * The cursor may contain subsequent records; standalone wrappers require EOF. */
export function readOriginalObject(
  reader: OriginalObjectReader,
  storage: OriginalObjectOptions['storage'],
): OriginalObject {
  const start = reader.offset
  try {
    if (reader.u32() !== 119) return reader.fail('Unsupported object version')
    const prototypeId = decodeOriginalObjectId(reader.take(24)),
      serializedId = decodeOriginalObjectId(reader.take(24)),
      typeId = reader.u32()
    const definition = ORIGINAL_OBJECT_SCHEMAS[typeId]
    if (!definition) return reader.fail(`Unsupported object type ${typeId}`)
    const isPrototype = storage === 'prototype'
    if (
      isPrototype
        ? prototypeId.kind !== 'blocked' || serializedId.kind !== 'prototype' || !serializedId.id
        : prototypeId.kind !== 'prototype' ||
          !prototypeId.id ||
          (storage === 'mobile'
            ? serializedId.kind !== 'guid'
            : !['null', 'guid', 'position'].includes(serializedId.kind))
    ) {
      return reader.fail('Invalid object header identities')
    }
    const prototype = isPrototype ? (serializedId as { id: number }).id : (prototypeId as { id: number }).id
    const fieldCount = isPrototype ? null : reader.take(2).readUInt16LE()
    const sections = definition.sections.map(section => {
      const offset = reader.offset,
        mask = Object.freeze(Array.from({ length: Math.ceil(section.fields.length / 32) }, () => reader.u32()))
      const used = section.fields.length % 32
      if (!isPrototype && used && mask.at(-1)! >>> used) return reader.fail('Unknown object override bits')
      return Object.freeze({ name: section.name, mask, source: span(offset, reader.offset - offset) })
    })
    const fields: Record<string, OriginalFieldValue> = {},
      fieldSpans: Record<string, OriginalSourceSpan & { presence?: 0 | 1 }> = {}
    for (const [index, section] of definition.sections.entries())
      for (const [bit, field] of section.fields.entries()) {
        if (!isPrototype && !(sections[index]!.mask[bit >>> 5]! & (1 << (bit & 31)))) continue
        const offset = reader.offset,
          result = readOriginalFieldValue(reader, field.storage)
        fields[field.name] = result.value
        fieldSpans[field.name] = Object.freeze({
          offset,
          length: reader.offset - offset,
          ...(result.presence === undefined ? {} : { presence: result.presence }),
        })
      }
    if (!isPrototype && Object.keys(fields).length !== fieldCount)
      return reader.fail('Overridden field count differs from mask')
    if (reader.offset - start > ORIGINAL_OBJECT_LIMITS.maxRecordBytes)
      return reader.fail('Object exceeds record byte limit')
    return Object.freeze({
      format: 'openarcanum-original-object',
      storage,
      version: 119,
      sourceEntry: reader.sourceEntry,
      sourceSha256: hash(reader.bytes.subarray(start, reader.offset)),
      source: span(start, reader.offset - start),
      prototype,
      type: definition.name,
      typeId,
      prototypeId,
      serializedId,
      fieldCount,
      sections: Object.freeze(sections),
      fields: Object.freeze(fields),
      fieldSpans: Object.freeze(fieldSpans),
    })
  } catch (error) {
    if (error instanceof OriginalObjectError) throw error
    return reader.fail(error instanceof Error ? error.message : String(error))
  }
}
export function parseOriginalObject(input: Uint8Array, options: OriginalObjectOptions): OriginalObject {
  if (!(input instanceof Uint8Array) || !options || !['prototype', 'mobile', 'static'].includes(options.storage))
    throw new Error('Original object requires bytes and explicit storage')
  const bytes = Buffer.from(input),
    sourceEntry = options.sourceEntry ?? '<memory>'
  if (bytes.length > ORIGINAL_OBJECT_LIMITS.maxRecordBytes)
    throw new OriginalObjectError(sourceEntry, 0, 'Object exceeds record byte limit')
  const reader = new OriginalObjectReader(bytes, sourceEntry),
    record = readOriginalObject(reader, options.storage)
  if (reader.offset !== bytes.length) reader.fail('Trailing bytes after object fields')
  return record
}
export const parseOriginalMobile = (input: Uint8Array, sourceEntry?: string): OriginalObject =>
  parseOriginalObject(input, { storage: 'mobile', sourceEntry })
export const parseOriginalPrototype = (input: Uint8Array, sourceEntry?: string): OriginalObject =>
  parseOriginalObject(input, { storage: 'prototype', sourceEntry })

function encodeValue(value: OriginalFieldValue, storage: OriginalFieldStorage): Buffer {
  if (storage === 'i') {
    if (typeof value !== 'number') throw new Error('Expected original INT32')
    const bytes = Buffer.alloc(4)
    bytes.writeInt32LE(i32(value))
    return bytes
  }
  if (value === null) return Buffer.from([0])
  if (typeof value !== 'object') throw new Error('Expected pointer-backed original field')
  const prefix = Buffer.from([1])
  if (storage === 'q') {
    if (value.kind !== 'int64') throw new Error('Expected original INT64')
    const bytes = Buffer.alloc(8)
    bytes.writeUInt32LE(u32(value.low))
    bytes.writeUInt32LE(u32(value.high), 4)
    return Buffer.concat([prefix, bytes])
  }
  if (storage === 'h') {
    if (value.kind === 'int64' || value.kind === 'string' || value.kind === 'sparse-array')
      throw new Error('Expected original ObjectID')
    return Buffer.concat([prefix, encodeOriginalObjectId(value)])
  }
  if (storage === 's') {
    if (value.kind !== 'string') throw new Error('Expected original string')
    const bytes = hexBytes(value.bytes)
    if (
      bytes.length > ORIGINAL_OBJECT_LIMITS.maxStringBytes ||
      bytes.includes(0) ||
      new TextDecoder('windows-1252').decode(bytes) !== value.text
    )
      throw new Error('Original string bytes and text differ')
    const length = Buffer.alloc(4)
    length.writeUInt32LE(bytes.length)
    return Buffer.concat([prefix, length, bytes, Buffer.from([0])])
  }
  if (
    value.kind !== 'sparse-array' ||
    value.elementSize !== (storage === 'ah' ? 24 : Number(storage.slice(1))) ||
    value.entries.length > ORIGINAL_OBJECT_LIMITS.maxArrayCount ||
    value.mask.length > ORIGINAL_OBJECT_LIMITS.maxBitsetWords
  )
    throw new Error('Invalid original sparse-array dimensions')
  const slots: number[] = []
  for (const [word, bits] of value.mask.entries()) {
    u32(bits)
    for (let bit = 0; bit < 32; bit++) if (bits & (1 << bit)) slots.push(word * 32 + bit)
  }
  if (slots.length !== value.entries.length || slots.some((slot, index) => slot !== value.entries[index]!.slot))
    throw new Error('Original sparse-array slots differ from retained mask')
  const header = Buffer.alloc(12)
  header.writeUInt32LE(value.elementSize)
  header.writeUInt32LE(value.entries.length, 4)
  header.writeUInt32LE(u32(value.serializedBitsetId), 8)
  const payloads = value.entries.map(entry => {
    if (storage === 'ah') {
      if (typeof entry.value === 'string') throw new Error('Expected original ObjectID array')
      return encodeOriginalObjectId(entry.value)
    }
    if (typeof entry.value !== 'string' || entry.value !== entry.bytes)
      throw new Error('Original sparse-array bytes and value differ')
    return hexBytes(entry.bytes, value.elementSize)
  })
  const mask = Buffer.alloc(4 + value.mask.length * 4)
  mask.writeUInt32LE(value.mask.length)
  value.mask.forEach((word, index) => mask.writeUInt32LE(word, 4 + index * 4))
  return Buffer.concat([prefix, header, ...payloads, mask])
}
/** Reconstructs headers, preserved masks, primitive values and sparse payloads.
 * No cached full-record buffer is used. Padding comes only from retained IDs. */
export function encodeOriginalObject(record: OriginalObject): Buffer {
  const definition = ORIGINAL_OBJECT_SCHEMAS[record.typeId]
  if (
    !definition ||
    definition.name !== record.type ||
    record.version !== 119 ||
    !['mobile', 'prototype', 'static'].includes(record.storage)
  )
    throw new Error('Invalid original object schema/header')
  const isPrototype = record.storage === 'prototype',
    header = Buffer.alloc(isPrototype ? 56 : 58)
  header.writeUInt32LE(119)
  encodeOriginalObjectId(record.prototypeId).copy(header, 4)
  encodeOriginalObjectId(record.serializedId).copy(header, 28)
  header.writeUInt32LE(record.typeId, 52)
  const selected: OriginalFieldDefinition[] = [],
    masks: Buffer[] = []
  if (record.sections.length !== definition.sections.length) throw new Error('Original object section count differs')
  for (const [index, section] of definition.sections.entries()) {
    const retained = record.sections[index]!
    if (retained.name !== section.name || retained.mask.length !== Math.ceil(section.fields.length / 32))
      throw new Error('Invalid original object section mask')
    const mask = Buffer.alloc(retained.mask.length * 4)
    retained.mask.forEach((bits, index) => mask.writeUInt32LE(u32(bits), index * 4))
    const used = section.fields.length % 32
    if (!isPrototype && used && retained.mask.at(-1)! >>> used) throw new Error('Unknown original object override bits')
    masks.push(mask)
    section.fields.forEach((field, bit) => {
      if (isPrototype || retained.mask[bit >>> 5]! & (1 << (bit & 31))) selected.push(field)
    })
  }
  if (
    Object.keys(record.fields).length !== selected.length ||
    selected.some(field => !Object.hasOwn(record.fields, field.name))
  )
    throw new Error('Original object fields differ from its masks')
  if (!isPrototype) {
    if (record.fieldCount !== selected.length) throw new Error('Original object overridden field count differs')
    header.writeUInt16LE(selected.length, 56)
  } else if (record.fieldCount !== null) throw new Error('Original prototype cannot have an override count')
  const result = Buffer.concat([
    header,
    ...masks,
    ...selected.map(field => encodeValue(record.fields[field.name]!, field.storage)),
  ])
  const checked = parseOriginalObject(result, { storage: record.storage, sourceEntry: record.sourceEntry })
  if (checked.prototype !== record.prototype) throw new Error('Original object prototype differs from header identity')
  return result
}
