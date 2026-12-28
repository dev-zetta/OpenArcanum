// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  parseOriginalMobile,
  ORIGINAL_OBJECT_SCHEMAS,
  type OriginalObjectRecord,
  type OriginalFieldValue,
  type OriginalSparseArray,
} from './OriginalObject.cjs'
import { parseOriginalMobileAggregate, type OriginalMobileAggregate } from './OriginalMobileAggregate.cjs'
import type { OriginalMobileState, OriginalMobileAllocation } from './OriginalMobileState.cjs'

export interface OriginalEntitySource {
  readonly sourceEntry: string
  readonly bytes: Uint8Array
}
export interface OriginalEntityRegion {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}
export interface OriginalStaticContext {
  readonly sector: { readonly x: number; readonly y: number }
  readonly ordinal: number
}
export type OriginalEntityDocument = Record<string, Record<string, unknown>>
export type OriginalArtResolver = (
  rawId: number,
  field: string,
  record: OriginalObjectRecord,
) => Readonly<Record<string, unknown>>
export interface OriginalEntityProjection {
  readonly id: string
  readonly relativePath: string
  readonly document: OriginalEntityDocument
  readonly scriptSlots: Readonly<Record<string, OriginalScriptSlot>>
  readonly provenance: Readonly<Record<string, unknown>>
}
export interface OriginalScriptSlot {
  readonly scriptId: string | null
  readonly flags: number
  readonly counters: readonly [number, number, number, number]
}
export interface OriginalMobileCensus {
  readonly records: readonly OriginalObjectRecord[]
  readonly report: {
    readonly inputCount: number
    readonly parsedCount: number
    readonly complete: boolean
    readonly failures: readonly { sourceEntry: string; error: string }[]
  }
}
export class OriginalEntityProjectionError extends Error {
  constructor(
    detail: string,
    readonly report?: unknown,
  ) {
    super(`Original entity projection: ${detail}`)
    this.name = 'OriginalEntityProjectionError'
  }
}
export const ORIGINAL_ENTITY_PROJECTION_LIMITS = Object.freeze({ maxMobileRecords: 100000, maxLoadedSectors: 4096 })
const fail = (detail: string): never => {
  throw new OriginalEntityProjectionError(detail)
}
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const own = (value: object, key: string) => Object.hasOwn(value, key)
const ITEM_TYPES = new Set([
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
])
const RUNTIME_TYPES = new Set([
  'Wall',
  'Portal',
  'Container',
  'Scenery',
  'Projectile',
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
  'Pc',
  'Npc',
  'Trap',
])
type Fields = Readonly<Record<string, OriginalFieldValue>>
const nativeCensuses = new WeakSet<object>()
const mobileStateCensuses = new WeakMap<
  object,
  {
    state: OriginalMobileState
    byRecord: ReadonlyMap<OriginalObjectRecord, OriginalMobileAllocation>
    prototypes: ReadonlyMap<number, OriginalObjectRecord>
  }
>()
// Each native field occupies one physical property slot, including pointer
// fields. 0040A400 resets each subtype's tail to its shared parent end; flattening
// the selected schema sections gives exactly that slot order.
const nativeFieldSlots = Object.freeze(
  ORIGINAL_OBJECT_SCHEMAS.map(schema => Object.freeze(schema.sections.flatMap(section => section.fields))),
)
const RETAINED_REFERENCES = [
  { field: 'CRITTER_ARROWS', component: 'Critter', property: 'arrowsId', targetType: 'Ammo' },
  { field: 'CRITTER_BULLETS', component: 'Critter', property: 'bulletsId', targetType: 'Ammo' },
  { field: 'CRITTER_POWER_CELLS', component: 'Critter', property: 'powerCellsId', targetType: 'Ammo' },
  { field: 'CRITTER_FUEL', component: 'Critter', property: 'fuelId', targetType: 'Ammo' },
  { field: 'NPC_SUBSTITUTE_INVENTORY', component: 'Npc', property: 'substituteInventoryId', targetType: 'Container' },
  // Native24F0 copies context.weaponId even for non-Weapon parents;2870 has
  // an explicit non-Weapon branch. The census resolves identity, not wield.
  { field: 'PROJECTILE_PARENT_WEAPON', component: 'Projectile', property: 'parentWeaponId', targetType: null },
] as const
type RetainedReferenceField = (typeof RETAINED_REFERENCES)[number]['field']
function retainedReferenceApplies(type: string, component: (typeof RETAINED_REFERENCES)[number]['component']): boolean {
  return component === 'Critter' ? type === 'Pc' || type === 'Npc' : type === component
}
const ownerPrefix = (type: string) =>
  type === 'Container' ? 'CONTAINER' : type === 'Npc' || type === 'Pc' ? 'CRITTER' : null
function mapName(name: string): void {
  if (!name || /[/\\\x00-\x1f]/.test(name) || name === '.' || name === '..') fail('invalid original map name')
}
function staticContext(context: OriginalStaticContext): void {
  if (
    ![context.sector.x, context.sector.y].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 0x3ffffff) ||
    !Number.isSafeInteger(context.ordinal) ||
    context.ordinal < 0
  )
    fail('invalid static source context')
}
function number(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail(`invalid integer ${field}`)
  return value as number
}
function sparse(value: OriginalFieldValue | undefined, size: number, field: string): OriginalSparseArray | null {
  if (value === null) return null
  if (!value || typeof value !== 'object' || value.kind !== 'sparse-array' || value.elementSize !== size)
    fail(`invalid sparse array ${field}`)
  return value as OriginalSparseArray
}
function packedLocation(value: OriginalFieldValue | undefined, field: string): readonly [number, number] | null {
  if (value === null) return null
  if (!value || typeof value !== 'object' || value.kind !== 'int64') fail(`invalid packed location ${field}`)
  const packed = value as { low: number; high: number }
  if (![packed.low, packed.high].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 0xffffffff))
    fail(`invalid packed coordinates ${field}`)
  return [packed.high, packed.low]
}
/** Native CRITTER_GOLD is an independent cached handle, not an inventory sum.
 * Load postprocessing resolves its stored identity without filling a null
 * cache. The regional relationship pass resolves GUIDs to retained paths. */
function goldCacheId(fields: Fields): string | null | undefined {
  if (!own(fields, 'CRITTER_GOLD')) return undefined
  const value = fields.CRITTER_GOLD
  if (value === null || (typeof value === 'object' && value?.kind === 'null')) return null
  if (!value || typeof value !== 'object' || value.kind !== 'guid' || typeof value.id !== 'string')
    fail('invalid CRITTER_GOLD cache identity')
  return (value as { id: string }).id
}
/** Non-owning references retain their literal target identity. A copied NPC
 * can keep seed-owned Ammo; a projectile refers to its originating weapon
 * without making that weapon its inventory child. */
function retainedReferenceId(fields: Fields, field: RetainedReferenceField): string | null | undefined {
  if (!own(fields, field)) return undefined
  const value = fields[field]
  if (value === null || (typeof value === 'object' && value?.kind === 'null')) return null
  if (!value || typeof value !== 'object' || value.kind !== 'guid' || typeof value.id !== 'string')
    fail(`invalid ${field} reference identity`)
  return (value as { id: string }).id
}
export function resolveOriginalEntityFields(record: OriginalObjectRecord, prototype: OriginalObjectRecord): Fields {
  if (
    prototype.storage !== 'prototype' ||
    record.prototype !== prototype.prototype ||
    record.typeId !== prototype.typeId ||
    record.type !== prototype.type
  ) {
    fail(
      `instance/prototype identity mismatch in ${record.sourceEntry} at ${record.source.offset} (${record.type} ${record.prototype}, supplied ${prototype.type} ${prototype.prototype} from ${prototype.sourceEntry})`,
    )
  }
  // Own-key spread preserves present zero/null/empty arrays; never use truthiness.
  return structuredClone({ ...prototype.fields, ...record.fields })
}
/** Bounded admission for native serialized instances. Native 00408A20 inherits
 * by 0040CB40's global property-slot index, not by the prototype's field name or
 * type. We support only complete layouts with the same storage kind at every
 * slot; shorter layouts and pointer reinterpretation remain unsupported. */
export function areOriginalNativePrototypeTypesCompatible(instanceTypeId: number, prototypeTypeId: number): boolean {
  if (!Number.isInteger(instanceTypeId) || !Number.isInteger(prototypeTypeId)) return false
  const instance = nativeFieldSlots[instanceTypeId],
    prototype = nativeFieldSlots[prototypeTypeId]
  return (
    !!instance &&
    !!prototype &&
    instance.length === prototype.length &&
    instance.every((field, index) => field.storage === prototype[index].storage)
  )
}
export function resolveOriginalNativeEntityFields(
  record: OriginalObjectRecord,
  prototype: OriginalObjectRecord,
): Fields {
  const instanceSchema = ORIGINAL_OBJECT_SCHEMAS[record.typeId],
    prototypeSchema = ORIGINAL_OBJECT_SCHEMAS[prototype.typeId]
  if (
    prototype.storage !== 'prototype' ||
    record.prototype !== prototype.prototype ||
    !instanceSchema ||
    instanceSchema.name !== record.type ||
    !prototypeSchema ||
    prototypeSchema.name !== prototype.type ||
    prototype.prototypeId.kind !== 'blocked' ||
    prototype.serializedId.kind !== 'prototype' ||
    prototype.serializedId.id !== prototype.prototype ||
    (record.storage === 'prototype'
      ? record.prototypeId.kind !== 'blocked' ||
        record.serializedId.kind !== 'prototype' ||
        record.serializedId.id !== record.prototype
      : record.prototypeId.kind !== 'prototype' || record.prototypeId.id !== record.prototype)
  )
    return fail('native instance/prototype identity mismatch')
  if (!areOriginalNativePrototypeTypesCompatible(record.typeId, prototype.typeId))
    return fail('incompatible native instance/prototype storage layout')
  const requested = nativeFieldSlots[record.typeId],
    defaults = nativeFieldSlots[prototype.typeId],
    fields: Record<string, OriginalFieldValue> = {}
  for (let index = 0; index < requested.length; index++) {
    if (!own(prototype.fields, defaults[index].name))
      return fail(`native prototype lacks physical field ${defaults[index].name}`)
    fields[requested[index].name] = prototype.fields[defaults[index].name]
  }
  const names = new Set(requested.map(field => field.name))
  for (const name of Object.keys(record.fields)) {
    if (!names.has(name)) return fail(`native instance has a field outside its schema: ${name}`)
    fields[name] = record.fields[name]
  }
  // Keep zero/null/empty overrides and detach pointer-backed source values.
  // No foreign prototype component/field names are introduced into the result.
  return structuredClone(fields)
}
export function originalEntityLocation(
  fields: Fields,
  context?: OriginalStaticContext,
): readonly [number, number] | null {
  const location = packedLocation(fields.LOCATION, 'LOCATION')
  if (!location || !context) return location
  const { x, y } = context.sector
  staticContext(context)
  return [y * 64 + (location[0] & 63), x * 64 + (location[1] & 63)]
}
export function originalEntityId(record: OriginalObjectRecord, map: string, context?: OriginalStaticContext): string {
  mapName(map)
  if (record.serializedId.kind === 'guid') return record.serializedId.id
  if (record.storage !== 'static' || record.serializedId.kind !== 'null')
    fail('non-GUID object lacks an exact static identity context')
  if (!context) return fail('non-GUID object lacks an exact static identity context')
  staticContext(context)
  return `static-${hash(JSON.stringify([map, context.sector.x, context.sector.y, context.ordinal]))}`
}
export function decodeOriginalScriptSlots(
  value: OriginalFieldValue | undefined,
  namespace = 'arcanum',
): Readonly<Record<string, OriginalScriptSlot>> {
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(namespace)) fail('invalid script namespace')
  if (value === undefined || value === null) return {}
  const array = sparse(value, 12, 'SCRIPTS_IDX')!,
    result: Record<string, OriginalScriptSlot> = {}
  for (const entry of array.entries) {
    if (
      !Number.isInteger(entry.slot) ||
      entry.slot < 0 ||
      entry.slot >= 36 ||
      own(result, String(entry.slot)) ||
      typeof entry.value !== 'string' ||
      !/^[0-9a-f]{24}$/i.test(entry.value)
    )
      fail('invalid script slot')
    const bytes = Buffer.from(entry.value as string, 'hex'),
      id = bytes.readInt32LE(8)
    if (id < 0) fail('negative script identity')
    result[entry.slot] = {
      scriptId: id === 0 ? null : `${namespace}:${id}`,
      flags: bytes.readUInt32LE(),
      counters: [bytes[4], bytes[5], bytes[6], bytes[7]],
    }
  }
  return result
}

// Numeric masks: supplied Obj.h and supplemental game/obj_flags.h. Names are
// existing runtime/converted vocabulary. Unknown set bits are never discarded.
const FLAGS: Readonly<Record<string, readonly string[]>> = {
  FLAGS:
    'Destroyed Off Flat Text SeeThrough ShootThrough Translucent Shrunk DontDraw Invisible NoBlock ClickThrough Inventory Dynamic ProvidesCover HasOverlays HasUnderlays Wading WaterWalking Stoned DontLight TextFloater Invulnerable Extinct TrapPc TrapSpotted DisallowWading MultiplayerLock Frozen AnimatedDead Teleported'.split(
      ' ',
    ),
  SPELL_FLAGS:
    'Invisible Floating BodyOfAir BodyOfEarth BodyOfFire BodyOfWater DetectingMagic DetectingAlignment DetectingTraps DetectingInvisible Shielded AntiMagicShell BondsOfMagic FullReflection Summoned Illusion Stoned Polymorphed Mirrored Shrunk Passwalled WaterWalking MagneticInversion Charmed Entangled SpokenWithDead TempusFugit MindControlled Drunk Enshrouded Familiar HardenedHands'.split(
      ' ',
    ),
  BLIT_FLAGS:
    'FlipX FlipY PaletteOriginal PaletteOverride BlendAdd BlendSub BlendMul BlendAlphaAverage BlendAlphaConstant BlendAlphaSource BlendAlphaLerpX BlendAlphaLerpY BlendAlphaLerpBoth BlendColorConstant BlendColorArray BlendAlphaStippleS BlendAlphaStippleD BlendColorLerp ScratchValid PaletteMask BlendAlphaMask BlendColorMask'.split(
      ' ',
    ),
  WALL_FLAGS: ['TransDisallow', 'TransLeft', 'TransRight', 'TransAll'],
  PORTAL_FLAGS: 'Locked Jammed MagicallyHeld NeverLocked AlwaysLocked LockedDay LockedNight Busted Sticky'.split(' '),
  CONTAINER_FLAGS:
    'Locked Jammed MagicallyHeld NeverLocked AlwaysLocked LockedDay LockedNight Busted Sticky InvenSpawnOnce InvenSpawnIndependent'.split(
      ' ',
    ),
  // 0x200 is absent from the editor's nine-name list but used by the original
  // flat-object insertion order (EXE 0x4F2143/0x4F214F); it is not collision.
  SCENERY_FLAGS:
    'NoAutoAnimate Busted Nocturnal MarksTownmap IsFire Respawnable SoundSmall SoundMedium SoundExtraLarge UnderAll Respawning'.split(
      ' ',
    ),
  ITEM_FLAGS:
    'Identified WontSell IsMagical TransferLight NoDisplay NoDrop Hexed CanUseBox NeedsTarget LightSmall LightMedium LightLarge LightExtraLarge Persistent MtTriggered Stolen UseIsThrow NoDecay Uber NoNpcPickup NoRangedUse ValidAiAction MpInserted'.split(
      ' ',
    ),
  WEAPON_FLAGS:
    'Loud Silent TwoHanded HandCountFixed Throwable TransProjectile Boomerangs IgnoreResistance DamageArmor DefaultThrows'.split(
      ' ',
    ),
  AMMO_FLAGS: ['None'],
  ARMOR_FLAGS: ['SizeSmall', 'SizeMedium', 'SizeLarge', 'MaleOnly', 'FemaleOnly'],
  GOLD_FLAGS: ['None'],
  KEY_FLAGS: [],
  WRITTEN_FLAGS: ['None'],
  FOOD_FLAGS: ['None'],
  SCROLL_FLAGS: ['None'],
  KEY_RING_FLAGS: ['PrimaryRing'],
  // Bit 5 (0x20): EXE FUN_00554f10 checks GENERIC_FLAGS & 0x20 to display "%d/%d"
  // hit points / durability on Generic items alongside Weapons and Armor.
  GENERIC_FLAGS: ['UsesTorchShieldLocation', 'IsLockpick', 'IsTrapDevice', 'IsHealingItem', 'IsGrenade', 'ShowHitPoints'],
  CRITTER_FLAGS:
    'IsConcealed MovingSilently Undead Animal Fleeing Stunned Paralyzed Blinded CrippledArmsOne CrippledArmsBoth CrippledLegsBoth Unused Sleeping Mute Surrendered Monster SpellFlee Encounter CombatModeActive LightSmall LightMedium LightLarge LightExtraLarge Unrevivifiable Unressurectable Demon FatigueImmune NoFlee NonLethalCombat Mechanical AnimalEnshroud FatigueLimiting'.split(
      ' ',
    ),
  CRITTER_FLAGS2:
    'ItemStolen AutoAnimates UsingBoomerang FatigueDraining SlowParty CombatToggleFx NoDecay NoPickpocket NoBloodSplotches NighInvulnerable Elemental DarkSight NoSlip NoDisintegrate Reaction0 Reaction1 Reaction2 Reaction3 Reaction4 Reaction5 Reaction6 TargetLock PermanentPolymorph SafeOff CheckReactionBad CheckAlignGood CheckAlignBad'.split(
      ' ',
    ),
  NPC_FLAGS:
    'Fighting WaypointsDay WaypointsNight AiWaitHere AiSpreadOut Jilted CheckWield CheckWeapon KillOnSight WaypointsBed ForcedFollower KillOnSightOverride Wanders WandersInDark Fence Familiar CheckLeader Aloof CastHighest Generator Generated GeneratorRate1 GeneratorRate2 GeneratorRate3 DemaintainSpells LookForWeapon LookForArmor LookForAmmo BackingOff NoAttack CheckGrenade'.split(
      ' ',
    ),
  PC_FLAGS: ['Unused1', 'Unused2', 'UseAltData', 'Unused4', 'Unused5', 'FollowerSkillsOn'],
  TRAP_FLAGS: ['Busted'],
}
export function projectOriginalFlags(field: string, value: number): readonly string[] {
  const names = FLAGS[field] || fail(`unsupported flag field ${field}`),
    bits = number(value, field) >>> 0
  const known = names.length === 32 ? 0xffffffff : 2 ** names.length - 1
  if ((bits & ~known) !== 0) fail(`unknown set flag bits in ${field}: 0x${((bits & ~known) >>> 0).toString(16)}`)
  return names.filter((_name, bit) => (bits & (2 ** bit)) !== 0)
}
const SCALARS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  Base: {
    NAME: 'nameIndex',
    DESCRIPTION: 'descIndex',
    AC: 'armorClass',
    MATERIAL: 'material',
    SOUND_EFFECT: 'soundEffect',
    CATEGORY: 'category',
    BLOCKING_MASK: 'blockingMask',
  },
  Portal: { PORTAL_LOCK_DIFFICULTY: 'lockDifficulty', PORTAL_KEY_ID: 'keyID', PORTAL_NOTIFY_NPC: 'notifyNPC' },
  Container: {
    CONTAINER_LOCK_DIFFICULTY: 'lockDifficulty',
    CONTAINER_KEY_ID: 'keyId',
    CONTAINER_NOTIFY_NPC: 'notifyNpc',
    CONTAINER_INVENTORY_NUM: 'inventoryIndex',
    CONTAINER_INVENTORY_SOURCE: 'inventorySource',
  },
  Scenery: { SCENERY_RESPAWN_DELAY: 'respawnDelay' },
  Projectile: {
    PROJECTILE_FLAGS_COMBAT: 'flagsCombat',
    PROJECTILE_FLAGS_COMBAT_DAMAGE: 'flagsCombatDamage',
    PROJECTILE_HIT_LOC: 'hitLoc',
  },
  Item: {
    ITEM_WEIGHT: 'weight',
    ITEM_MAGIC_WEIGHT_ADJ: 'magicWeightAdj',
    ITEM_WORTH: 'worth',
    ITEM_MANA_STORE: 'manaStore',
    ITEM_INV_LOCATION: 'invLocation',
    ITEM_MAGIC_TECH_COMPLEXITY: 'magicTechComplexity',
    ITEM_DISCIPLINE: 'discipline',
    ITEM_DESCRIPTION_UNKNOWN: 'descriptionUnknown',
    ITEM_DESCRIPTION_EFFECTS: 'descriptionEffects',
    ITEM_SPELL_MANA_STORE: 'spellManaStore',
    ITEM_AI_ACTION: 'aiAction',
  },
  Weapon: {
    WEAPON_BONUS_TO_HIT: 'bonusToHit',
    WEAPON_SPEED_FACTOR: 'speedFactor',
    WEAPON_RANGE: 'range',
    WEAPON_MIN_STRENGTH: 'minStrength',
    WEAPON_AMMO_TYPE: 'ammoType',
    WEAPON_AMMO_CONSUMPTION: 'ammoConsumption',
    WEAPON_CRIT_HIT_CHART: 'criticalHitChart',
    WEAPON_CRIT_MISS_CHART: 'criticalMissChart',
  },
  Ammo: { AMMO_QUANTITY: 'quantity', AMMO_TYPE: 'type' },
  Armor: {
    ARMOR_AC_ADJ: 'armorClassAdjustment',
    ARMOR_MAGIC_AC_ADJ: 'magicArmorClassAdjustment',
    ARMOR_SILENT_MOVE_ADJ: 'silentMoveAdjustment',
    ARMOR_MAGIC_SILENT_MOVE_ADJ: 'magicSilentMoveAdjustment',
    ARMOR_UNARMED_BONUS_DAMAGE: 'unarmedBonusDamage',
  },
  Gold: { GOLD_QUANTITY: 'quantity' },
  Key: { KEY_KEY_ID: 'keyId' },
  Written: {
    WRITTEN_SUBTYPE: 'subtype',
    WRITTEN_TEXT_START_LINE: 'textStartLine',
    WRITTEN_TEXT_END_LINE: 'textEndLine',
  },
  Generic: { GENERIC_USAGE_BONUS: 'usageBonus', GENERIC_USAGE_COUNT_REMAINING: 'usageCountRemaining' },
  Critter: {
    CRITTER_CRIT_HIT_CHART: 'hitChart',
    CRITTER_INVENTORY_NUM: 'inventoryIndex',
    CRITTER_INVENTORY_SOURCE: 'inventorySource',
    CRITTER_DESCRIPTION_UNKNOWN: 'descUnknown',
    CRITTER_TELEPORT_MAP: 'teleportMap',
    CRITTER_DEATH_TIME: 'deathTime',
    CRITTER_AUTO_LEVEL_SCHEME: 'levelScheme',
    CRITTER_PORTRAIT: 'portrait',
  },
  Npc: {
    NPC_AI_DATA: 'aiData',
    NPC_EXPERIENCE_WORTH: 'expWorth',
    NPC_EXPERIENCE_POOL: 'expPool',
    NPC_WAYPOINT_CURRENT: 'waypointCurrent',
    NPC_ORIGIN: 'origin',
    NPC_FACTION: 'faction',
    NPC_RETAIL_PRICE_MULTIPLIER: 'priceMul',
    NPC_REACTION_BASE: 'reactionBase',
    NPC_SOCIAL_CLASS: 'socialClass',
    NPC_WAIT: 'wait',
    NPC_GENERATOR_DATA: 'generatorData',
  },
  Pc: {
    PC_BACKGROUND: 'background',
    PC_BACKGROUND_TEXT: 'backgroundText',
    PC_PARTY_ID: 'partyId',
    PC_FOG_MASK: 'fogMask',
    PC_BANK_MONEY: 'bankMoney',
  },
  Trap: { TRAP_DIFFICULTY: 'difficulty' },
}
const STATS =
  'strength dexterity constitution beauty intelligence perception willpower charisma carryWeight damageBonus armorClassAdjustment speed healRate poisonRecovery reactionModifier maxFollowers magicTechAptitude level experiencePoints alignment fatePoints unspentPoints magicPoints techPoints poisonLevel age gender race'.split(
    ' ',
  )
const RACES = ['Human', 'Dwarf', 'Elf', 'HalfElf', 'Gnome', 'Halfling', 'HalfOrc', 'HalfOgre', 'DarkElf', 'Ogre', 'Orc']
function intArray(
  value: OriginalFieldValue | undefined,
  names: readonly string[],
  field: string,
): Record<string, unknown> {
  const rows = sparse(value, 4, field),
    result: Record<string, unknown> = Object.fromEntries(names.map(name => [name, 0]))
  for (const row of rows?.entries || []) {
    if (row.slot >= names.length || typeof row.value !== 'string' || !/^[0-9a-f]{8}$/i.test(row.value))
      fail(`unsupported ${field} slot`)
    const value = Buffer.from(row.value as string, 'hex').readInt32LE()
    result[names[row.slot]] =
      field === 'CRITTER_STAT_BASE_IDX' && row.slot === 26
        ? (['Female', 'Male'][value] ?? fail('unsupported stat gender'))
        : field === 'CRITTER_STAT_BASE_IDX' && row.slot === 27
          ? (RACES[value] ?? fail('unsupported stat race'))
          : value
  }
  if (field === 'CRITTER_STAT_BASE_IDX') {
    if (typeof result.gender === 'number')
      result.gender = ['Female', 'Male'][result.gender] ?? fail('unsupported stat gender')
    if (typeof result.race === 'number') result.race = RACES[result.race] ?? fail('unsupported stat race')
  }
  return result
}
function denseIntArray(value: OriginalFieldValue | undefined, length: number, field: string): number[] {
  const rows = sparse(value, 4, field)
  const result = Array.from({ length }, () => 0)
  for (const row of rows?.entries || []) {
    if (row.slot >= length || typeof row.value !== 'string' || !/^[0-9a-f]{8}$/i.test(row.value))
      fail(`unsupported ${field} slot`)
    result[row.slot] = Buffer.from(row.value as string, 'hex').readInt32LE()
  }
  return result
}
function sparseIntEntries(
  value: OriginalFieldValue | undefined,
  field: string,
  unsigned = false,
): { slot: number; value: number }[] {
  const rows = sparse(value, 4, field)
  return (rows?.entries || []).map(row => {
    if (typeof row.value !== 'string' || !/^[0-9a-f]{8}$/i.test(row.value)) fail(`invalid ${field} entry`)
    const buf = Buffer.from(row.value as string, 'hex')
    return { slot: row.slot, value: unsigned ? buf.readUInt32LE() : buf.readInt32LE() }
  })
}
function component(doc: OriginalEntityDocument, name: string): Record<string, unknown> {
  return (doc[name] ||= {})
}
function fillNested(
  doc: OriginalEntityDocument,
  fields: Fields,
  name: string,
  key: string,
  mappings: Readonly<Record<string, string>>,
): void {
  const value: Record<string, unknown> = {}
  for (const [field, property] of Object.entries(mappings))
    if (own(fields, field)) value[property] = number(fields[field], field)
  if (Object.keys(value).length) component(doc, name)[key] = value
}
/** Fully resolved documents avoid mutable prototype-array sharing. Raw values,
 * including fields not modeled by runtime components, remain in provenance. */
export function projectOriginalEntity(
  record: OriginalObjectRecord,
  prototype: OriginalObjectRecord,
  options: {
    mapName: string
    resolveArt: OriginalArtResolver
    staticContext?: OriginalStaticContext
    prototype?: boolean
  },
): OriginalEntityProjection {
  return projectEntity(record, prototype, options, resolveOriginalEntityFields)
}
/** Native mobile/prototype projection using slot-compatible inheritance
 * (00408A20), e.g. Food instances backed by layout-compatible Generic protos. */
export function projectOriginalNativeEntity(
  record: OriginalObjectRecord,
  prototype: OriginalObjectRecord,
  options: {
    mapName: string
    resolveArt: OriginalArtResolver
    staticContext?: OriginalStaticContext
    prototype?: boolean
  },
): OriginalEntityProjection {
  return projectEntity(record, prototype, options, resolveOriginalNativeEntityFields)
}
function projectEntity(
  record: OriginalObjectRecord,
  prototype: OriginalObjectRecord,
  options: Parameters<typeof projectOriginalEntity>[2],
  resolveFields: typeof resolveOriginalEntityFields,
): OriginalEntityProjection {
  mapName(options.mapName)
  if (!RUNTIME_TYPES.has(record.type)) fail(`runtime component is unsupported for ${record.type}`)
  const isPrototype = options.prototype === true
  if (isPrototype && record.storage !== 'prototype') fail('prototype projection requires an original prototype')
  if (record.storage === 'static' ? !options.staticContext : options.staticContext !== undefined)
    fail('static source context does not match object storage')
  if (options.staticContext) {
    staticContext(options.staticContext)
    const match = record.sourceEntry.match(/(?:^|\/)(\d+)\.sec$/i)
    if (
      match &&
      BigInt(match[1]) !== BigInt(options.staticContext.sector.x) + (BigInt(options.staticContext.sector.y) << 26n)
    )
      fail('static sector context differs from source SEC identity')
  }
  const fields = resolveFields(record, prototype),
    location = originalEntityLocation(fields, options.staticContext)
  const id = isPrototype ? String(record.prototype) : originalEntityId(record, options.mapName, options.staticContext)
  if (!isPrototype && !location) fail(`selected object ${id} has no source location`)
  const document: OriginalEntityDocument = { Base: { type: record.type, prototype: record.prototype } }
  if (location) document.Base.location = [...location]
  if (own(fields, 'OFFSET_X') && own(fields, 'OFFSET_Y'))
    document.Base.offset = [number(fields.OFFSET_X, 'OFFSET_X'), number(fields.OFFSET_Y, 'OFFSET_Y')]
  for (const [name, mappings] of Object.entries(SCALARS))
    for (const [field, property] of Object.entries(mappings))
      if (own(fields, field)) component(document, name)[property] = number(fields[field], field)
  for (const field of Object.keys(FLAGS))
    if (own(fields, field)) {
      const flags = projectOriginalFlags(field, number(fields[field], field)),
        name =
          field === 'FLAGS'
            ? 'Base'
            : field === 'SPELL_FLAGS'
              ? 'Spell'
              : field === 'BLIT_FLAGS'
                ? 'Visual'
                : field === 'KEY_RING_FLAGS'
                  ? 'KeyRing'
                  : field.split('_')[0] === 'CRITTER'
                    ? 'Critter'
                    : field.split('_')[0][0] + field.split('_')[0].slice(1).toLowerCase()
      if (field === 'BLIT_FLAGS') component(document, name).render = { flags: [...flags] }
      else
        component(document, name).flags = [
          ...((component(document, name).flags as string[] | undefined) || []),
          ...flags,
        ]
    }
  fillNested(document, fields, 'Base', 'health', { HP_PTS: 'points', HP_ADJ: 'adjustment', HP_DAMAGE: 'damage' })
  fillNested(document, fields, 'Critter', 'fatigue', {
    CRITTER_FATIGUE_PTS: 'points',
    CRITTER_FATIGUE_ADJ: 'adjustment',
    CRITTER_FATIGUE_DAMAGE: 'damage',
  })
  // Preserve an explicit native null parent on canonical items too. A GUID
  // still needs the complete region ownership join; never invent its path here.
  if (
    ITEM_TYPES.has(record.type) &&
    own(fields, 'ITEM_PARENT') &&
    (fields.ITEM_PARENT === null || (typeof fields.ITEM_PARENT === 'object' && fields.ITEM_PARENT?.kind === 'null'))
  )
    component(document, 'Item').parent = null
  // Null is a reviewed source state. A nonnull cache needs the complete census,
  // just as inventory/parent relationships do; its raw ID stays in provenance.
  if ((record.type === 'Pc' || record.type === 'Npc') && goldCacheId(fields) === null)
    component(document, 'Critter').goldId = null
  for (const reference of RETAINED_REFERENCES)
    if (
      retainedReferenceApplies(record.type, reference.component) &&
      retainedReferenceId(fields, reference.field) === null
    )
      component(document, reference.component)[reference.property] = null
  fillNested(document, fields, 'Weapon', 'magic', {
    WEAPON_MAGIC_HIT_ADJ: 'hitAdjustment',
    WEAPON_MAGIC_SPEED_ADJ: 'speedAdjustment',
    WEAPON_MAGIC_RANGE_ADJ: 'rangeAdjustment',
    WEAPON_MAGIC_MIN_STRENGTH_ADJ: 'minStrengthAdjustment',
    WEAPON_MAGIC_CRIT_HIT_CHANCE: 'criticalHitChance',
    WEAPON_MAGIC_CRIT_HIT_EFFECT: 'criticalHitEffect',
    WEAPON_MAGIC_CRIT_MISS_CHANCE: 'criticalMissChance',
    WEAPON_MAGIC_CRIT_MISS_EFFECT: 'criticalMissEffect',
  })
  for (const [field, name, key, names] of [
    ['RESISTANCE_IDX', 'Base', 'resistance', ['damage', 'fire', 'electrical', 'poison', 'magic']],
    ['CRITTER_STAT_BASE_IDX', 'Critter', 'stats', STATS],
    ['ARMOR_RESISTANCE_ADJ_IDX', 'Armor', 'resistanceAdjustment', ['damage', 'fire', 'electrical', 'poison', 'magic']],
    [
      'ARMOR_MAGIC_RESISTANCE_ADJ_IDX',
      'Armor',
      'magicResistanceAdjustment',
      ['damage', 'fire', 'electrical', 'poison', 'magic'],
    ],
  ] as const)
    if (own(fields, field)) component(document, name)[key] = intArray(fields[field], names, field)
  for (const [field, name, key, length] of [
    ['WEAPON_DAMAGE_LOWER_IDX', 'Weapon', 'damageLower', 5],
    ['WEAPON_DAMAGE_UPPER_IDX', 'Weapon', 'damageUpper', 5],
    ['WEAPON_MAGIC_DAMAGE_ADJ_IDX', 'Weapon', 'magicDamageAdjustment', 5],
    ['NPC_DAMAGE_IDX', 'Npc', 'damage', 10],
    ['CRITTER_BASIC_SKILL_IDX', 'Critter', 'basicSkills', 12],
    ['CRITTER_TECH_SKILL_IDX', 'Critter', 'techSkills', 4],
    ['CRITTER_SPELL_TECH_IDX', 'Critter', 'spellTech', 25],
  ] as const)
    if (own(fields, field)) component(document, name)[key] = denseIntArray(fields[field], length, field)
  if (own(fields, 'CRITTER_EFFECTS_IDX'))
    component(document, 'Critter').effects = sparseIntEntries(fields.CRITTER_EFFECTS_IDX, 'CRITTER_EFFECTS_IDX').map(
      row => ({ slot: row.slot, effectId: row.value }),
    )
  if (own(fields, 'CRITTER_EFFECT_CAUSE_IDX'))
    component(document, 'Critter').effectCauses = sparseIntEntries(
      fields.CRITTER_EFFECT_CAUSE_IDX,
      'CRITTER_EFFECT_CAUSE_IDX',
    ).map(row => ({ slot: row.slot, causeId: row.value }))
  if (
    own(fields, 'ITEM_SPELL_1') ||
    own(fields, 'ITEM_SPELL_2') ||
    own(fields, 'ITEM_SPELL_3') ||
    own(fields, 'ITEM_SPELL_4') ||
    own(fields, 'ITEM_SPELL_5')
  ) {
    component(document, 'Item').spells = [
      own(fields, 'ITEM_SPELL_1') ? number(fields.ITEM_SPELL_1, 'ITEM_SPELL_1') : 10000,
      own(fields, 'ITEM_SPELL_2') ? number(fields.ITEM_SPELL_2, 'ITEM_SPELL_2') : 10000,
      own(fields, 'ITEM_SPELL_3') ? number(fields.ITEM_SPELL_3, 'ITEM_SPELL_3') : 10000,
      own(fields, 'ITEM_SPELL_4') ? number(fields.ITEM_SPELL_4, 'ITEM_SPELL_4') : 10000,
      own(fields, 'ITEM_SPELL_5') ? number(fields.ITEM_SPELL_5, 'ITEM_SPELL_5') : 10000,
    ]
  }
  for (const [field, name, key] of [
    ['ITEM_INV_AID', 'Item', 'invAid'],
    ['ITEM_USE_AID_FRAGMENT', 'Item', 'useAidFragment'],
    ['WEAPON_PAPER_DOLL_AID', 'Weapon', 'paperDollAid'],
    ['WEAPON_MISSILE_AID', 'Weapon', 'missileAid'],
    ['WEAPON_VISUAL_EFFECT_AID', 'Weapon', 'visualEffectAid'],
    ['ARMOR_PAPER_DOLL_AID', 'Armor', 'paperDollAid'],
  ] as const)
    if (own(fields, field)) component(document, name)[key] = number(fields[field], field) >>> 0
  // The original int64 accessor returns zero for a null pointer. Runtime Vec2
  // setters need that zero value; retained effectiveFields still distinguish
  // the explicit null from an inherited packed coordinate.
  for (const [field, name, key] of [
    ['NPC_STANDPOINT_DAY', 'Npc', 'standpointDay'],
    ['NPC_STANDPOINT_NIGHT', 'Npc', 'standpointNight'],
    ['CRITTER_TELEPORT_DEST', 'Critter', 'teleportDest'],
  ] as const)
    if (own(fields, field)) component(document, name)[key] = packedLocation(fields[field], field) || [0, 0]
  if (own(fields, 'KEY_RING_LIST_IDX'))
    component(document, 'KeyRing').keys = (sparse(fields.KEY_RING_LIST_IDX, 4, 'KEY_RING_LIST_IDX')?.entries || []).map(
      row => {
        if (typeof row.value !== 'string' || !/^[0-9a-f]{8}$/i.test(row.value)) fail('invalid key ring entry')
        return { slot: row.slot, keyId: Buffer.from(row.value as string, 'hex').readInt32LE() }
      },
    )
  if (own(fields, 'PC_PLAYER_NAME')) {
    const value = fields.PC_PLAYER_NAME
    if (value !== null && (!value || typeof value !== 'object' || value.kind !== 'string'))
      fail('invalid PC player name')
    component(document, 'Pc').playerName = value === null ? '' : (value as { text: string }).text
  }
  if (own(fields, 'NPC_WAYPOINTS_IDX'))
    component(document, 'Npc').waypoints = (
      sparse(fields.NPC_WAYPOINTS_IDX, 8, 'NPC_WAYPOINTS_IDX')?.entries || []
    ).map((row, index) => {
      if (row.slot !== index) fail('runtime waypoint list cannot represent sparse source slots')
      if (typeof row.value !== 'string' || !/^[0-9a-f]{16}$/i.test(row.value)) fail('invalid waypoint bytes')
      const value = Buffer.from(row.value as string, 'hex')
      return [value.readUInt32LE(4), value.readUInt32LE()]
    })
  const classes: Record<string, unknown> = {},
    artFields: Record<string, number> = {}
  for (const [field, key] of [
    ['CURRENT_AID', 'current'],
    ['AID', 'normal'],
    ['DESTROYED_AID', 'destroyed'],
    ['SHADOW', 'shadow'],
    ['LIGHT_AID', 'light'],
  ] as const)
    if (own(fields, field)) {
      const raw = number(fields[field], field) >>> 0
      artFields[field] = raw
      // Current is the runtime-rendered class. Other source AIDs stay explicit in
      // provenance until their independent sprite roles are supported.
      if (key === 'current' && raw !== 0xffffffff) {
        const resolved = options.resolveArt(raw, field, record)
        if (
          !resolved ||
          typeof resolved !== 'object' ||
          Array.isArray(resolved) ||
          typeof resolved.type !== 'string' ||
          !resolved.type
        )
          fail(`source ART resolver returned an invalid ${field} descriptor`)
        // Dynamic render selectors may normalize or omit raw identity. Keep the
        // exact source CURRENT_AID independently of their resource/animation path.
        classes[key] = { ...structuredClone(resolved), rawId: raw }
      }
    }
  if (!isPrototype && !own(classes, 'current')) fail(`selected object ${id} has no resolved current ART`)
  component(document, 'Visual').classes = classes
  const render = (component(document, 'Visual').render ||= {}) as Record<string, unknown>
  for (const [field, key] of [
    ['BLIT_ALPHA', 'alpha'],
    ['BLIT_SCALE', 'scale'],
    ['BLIT_COLOR', 'color'],
  ] as const)
    if (own(fields, field)) render[key] = number(fields[field], field)
  const artIds: Record<string, number> = {}
  for (const [field, key] of [
    ['AID', 'normal'],
    ['DESTROYED_AID', 'destroyed'],
    ['SHADOW', 'shadow'],
  ] as const)
    if (own(fields, field)) artIds[key] = number(fields[field], field) >>> 0
  if (Object.keys(artIds).length) component(document, 'Visual').artIds = artIds
  const light: Record<string, number> = {}
  if (own(fields, 'LIGHT_FLAGS')) light.flags = number(fields.LIGHT_FLAGS, 'LIGHT_FLAGS') >>> 0
  if (own(fields, 'LIGHT_AID')) light.aid = number(fields.LIGHT_AID, 'LIGHT_AID') >>> 0
  if (own(fields, 'LIGHT_COLOR')) light.color = number(fields.LIGHT_COLOR, 'LIGHT_COLOR') >>> 0
  if (Object.keys(light).length) component(document, 'Visual').light = light
  const overlays: Record<string, { slot: number; value: number }[]> = {}
  for (const [field, key] of [
    ['OVERLAY_FORE', 'fore'],
    ['OVERLAY_BACK', 'back'],
    ['UNDERLAY', 'underlay'],
    ['OVERLAY_LIGHT_FLAGS', 'lightFlags'],
    ['OVERLAY_LIGHT_AID', 'lightAid'],
    ['OVERLAY_LIGHT_COLOR', 'lightColor'],
  ] as const)
    if (own(fields, field)) {
      const entries = sparseIntEntries(fields[field], field, true)
      if (entries.length) overlays[key] = entries
    }
  if (Object.keys(overlays).length) component(document, 'Visual').overlays = overlays
  const scriptSlots = decodeOriginalScriptSlots(fields.SCRIPTS_IDX)
  const relativePath = isPrototype
    ? `Prototypes/${record.type}/${id}.json`
    : `${options.mapName}/Sector/${Math.floor(location![0] / 64)}/${Math.floor(location![1] / 64)}/${record.type}/${id}.json`
  return {
    id,
    relativePath,
    document,
    scriptSlots,
    provenance: {
      storage: record.storage,
      sourceEntry: record.sourceEntry,
      sourceSha256: record.sourceSha256,
      source: record.source,
      serializedId: record.serializedId,
      derivedIdentity:
        record.serializedId.kind === 'null' ? { mapName: options.mapName, ...options.staticContext } : null,
      prototypeSource: { sourceEntry: prototype.sourceEntry, sourceSha256: prototype.sourceSha256 },
      presentFields: Object.keys(record.fields),
      effectiveFields: fields,
      artFields,
    },
  }
}

/** Finish every bounded record before any spatial selection. Parse errors are
 * accumulated for an honest census; a partial census cannot produce files. */
export function parseOriginalMobileCensus(
  sources: readonly OriginalEntitySource[],
  expectedEntries?: readonly string[],
): OriginalMobileCensus {
  if (sources.length > ORIGINAL_ENTITY_PROJECTION_LIMITS.maxMobileRecords) fail('mobile census exceeds record limit')
  const records: OriginalObjectRecord[] = [],
    failures: { sourceEntry: string; error: string }[] = [],
    seen = new Set<string>()
  const sorted = [...sources].sort((a, b) => compare(a.sourceEntry, b.sourceEntry))
  for (const source of sorted) {
    try {
      if (!source.sourceEntry || seen.has(source.sourceEntry)) fail('duplicate/empty mobile source entry')
      seen.add(source.sourceEntry)
      records.push(parseOriginalMobile(source.bytes, source.sourceEntry))
    } catch (error) {
      failures.push({ sourceEntry: source.sourceEntry, error: error instanceof Error ? error.message : String(error) })
    }
  }
  if (
    expectedEntries &&
    (new Set(expectedEntries).size !== expectedEntries.length ||
      expectedEntries.length !== seen.size ||
      expectedEntries.some(entry => !seen.has(entry)))
  )
    failures.push({ sourceEntry: '(census)', error: 'mobile source list does not match complete archive inventory' })
  return {
    records,
    report: { inputCount: sources.length, parsedCount: records.length, complete: failures.length === 0, failures },
  }
}

/** One complete native aggregate is one supplier containing N records. Retain
 * the decoder's actual immutable record references, stream ordinals and byte
 * spans; never manufacture standalone MOB files or re-encode their headers.
 * This parsed census is projection input, not an authoritative source proof. */
export function parseOriginalAggregateMobileCensus(source: OriginalEntitySource): {
  aggregate: OriginalMobileAggregate
  census: OriginalMobileCensus
} {
  if (
    !source ||
    typeof source !== 'object' ||
    types.isProxy(source) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(source)) ||
    Reflect.ownKeys(source).length !== 2
  )
    fail('aggregate source requires plain sourceEntry/bytes data')
  const name = Object.getOwnPropertyDescriptor(source, 'sourceEntry'),
    payload = Object.getOwnPropertyDescriptor(source, 'bytes')
  if (
    !name ||
    !Object.hasOwn(name, 'value') ||
    typeof name.value !== 'string' ||
    !payload ||
    !Object.hasOwn(payload, 'value')
  )
    return fail('aggregate source requires plain sourceEntry/bytes data')
  const aggregate = parseOriginalMobileAggregate(payload.value, name.value)
  return Object.freeze({ aggregate, census: originalAggregateMobileCensus(aggregate) })
}
/** Explicit native projection policy over a complete parsed aggregate. This is
 * a candidate API, not an authority proof: intake independently reparses bytes.
 * Its private identity tag cannot be selected by a caller's source-profile text. */
export function originalAggregateMobileCensus(aggregate: OriginalMobileAggregate): OriginalMobileCensus {
  if (
    !aggregate ||
    aggregate.format !== 'openarcanum-original-mobile-aggregate' ||
    aggregate.version !== 1 ||
    !Array.isArray(aggregate.objects) ||
    aggregate.objects.length > ORIGINAL_ENTITY_PROJECTION_LIMITS.maxMobileRecords
  )
    return fail('invalid native aggregate census')
  const census: OriginalMobileCensus = Object.freeze({
    records: aggregate.objects,
    report: Object.freeze({
      inputCount: 1,
      parsedCount: aggregate.objects.length,
      complete: true,
      failures: Object.freeze([]),
    }),
  })
  nativeCensuses.add(census)
  return census
}

/** Projection candidate over separately prepared source-layer views. Original
 * full records keep their byte identity; effective fields never masquerade as
 * another parsed MOB. This factory grants no authority proof: source intake
 * must independently reparse every supplier and rebuild the state. */
export function originalMobileStateCensus(state: OriginalMobileState): OriginalMobileCensus {
  if (
    !state ||
    state.format !== 'openarcanum-original-mobile-state' ||
    state.version !== 1 ||
    !/^[0-9a-f]{64}$/.test(state.identity) ||
    !Object.isFrozen(state) ||
    !Array.isArray(state.active) ||
    state.active.length > ORIGINAL_ENTITY_PROJECTION_LIMITS.maxMobileRecords
  )
    return fail('invalid mobile state projection candidate')
  const byRecord = new Map<OriginalObjectRecord, OriginalMobileAllocation>()
  for (const allocation of state.active) {
    if (allocation.terminal !== null || allocation.record.storage !== 'mobile' || byRecord.has(allocation.record))
      return fail('invalid active mobile allocation')
    byRecord.set(allocation.record, allocation)
  }
  const inputCount =
    1 +
    [state.stages.mobileDifferences, state.stages.mobileDeletions, state.stages.dynamicMobiles].filter(
      value => value !== null,
    ).length
  const census: OriginalMobileCensus = Object.freeze({
    records: Object.freeze(state.active.map(row => row.record)),
    report: Object.freeze({
      inputCount,
      parsedCount: state.active.length,
      complete: true,
      failures: Object.freeze([]),
    }),
  })
  nativeCensuses.add(census)
  mobileStateCensuses.set(census, {
    state,
    byRecord,
    prototypes: new Map(state.prototypes.map(row => [row.prototype, row])),
  })
  return census
}
function censusFieldResolver(census: OriginalMobileCensus): typeof resolveOriginalEntityFields {
  const overlay = mobileStateCensuses.get(census)
  if (!overlay) return nativeCensuses.has(census) ? resolveOriginalNativeEntityFields : resolveOriginalEntityFields
  return (record, prototype) => {
    const allocation = overlay.byRecord.get(record)
    if (!allocation) return resolveOriginalNativeEntityFields(record, prototype)
    const expected = overlay.prototypes.get(allocation.prototype)
    if (
      !expected ||
      prototype.prototype !== expected.prototype ||
      prototype.typeId !== expected.typeId ||
      prototype.sourceEntry !== expected.sourceEntry ||
      prototype.sourceSha256 !== expected.sourceSha256
    )
      return fail('mobile state prototype supplier differs')
    // These fields are already private, deeply frozen state output. Planning
    // and projection only read them; cloning a second complete world here
    // would duplicate the source-layer graph under the diagnostic data cap.
    return allocation.effectiveFields
  }
}
function withMobileStateProvenance(
  census: OriginalMobileCensus,
  record: OriginalObjectRecord,
  projected: OriginalEntityProjection,
): OriginalEntityProjection {
  const overlay = mobileStateCensuses.get(census),
    allocation = overlay?.byRecord.get(record)
  if (!overlay || !allocation) return projected
  return {
    ...projected,
    provenance: {
      ...projected.provenance,
      mobileState: {
        identity: overlay.state.identity,
        allocationIndex: allocation.index,
        epoch: allocation.epoch,
        origin: allocation.origin,
        presentOwnFields: Object.keys(allocation.ownFields),
        differences: allocation.differences.map(row => ({
          ordinal: row.ordinal,
          source: row.source,
          sourceSha256: row.sourceSha256,
          sourceEntry: row.difference.sourceEntry,
          frameSource: row.difference.source,
          frameSha256: row.difference.sourceSha256,
        })),
        // The complete table stays on the immutable state. Expanding inherited
        // prototype origins into every report row would serialize the same table
        // thousands of times when writing a real region.
        latestDifferenceMasks: allocation.latestDifferenceMasks,
        fieldOriginsSha256: createHash('sha256').update(JSON.stringify(allocation.fieldOrigins)).digest('hex'),
      },
    },
  }
}

interface PlannedMobile {
  record: OriginalObjectRecord
  prototype: OriginalObjectRecord
  fields: Fields
  id: string
  location: readonly [number, number] | null
  relativePath: string | null
  parentId: string | null
  inventory: { id: string; slot: number }[]
  goldCacheId?: string | null
  references?: Partial<Record<RetainedReferenceField, string | null>>
}
export interface ReviewedUnlistedOriginalItem {
  readonly itemId: string
  readonly ownerId: string
  readonly sourceSha256: string
}
export interface OriginalEntityRegionPlan {
  readonly mobiles: readonly PlannedMobile[]
  readonly selected: readonly PlannedMobile[]
  readonly nonSpatialEntities: readonly string[]
  readonly reviewedUnlistedItems: readonly ReviewedUnlistedOriginalItem[]
  readonly report: Readonly<Record<string, unknown>>
}
/** Validate the complete original ownership graph before taking its regional
 * closure. No stored coordinate is repaired or borrowed from an owner. */
export function planOriginalEntityRegion(options: {
  mapName: string
  loadedSectorRegion: OriginalEntityRegion
  census: OriginalMobileCensus
  prototypes: ReadonlyMap<number, OriginalObjectRecord>
  includeNonSpatialInventory?: boolean
  reviewedUnlistedItems?: readonly ReviewedUnlistedOriginalItem[]
}): OriginalEntityRegionPlan {
  mapName(options.mapName)
  const region = options.loadedSectorRegion
  if (
    ![region.x, region.y, region.width, region.height, region.x + region.width, region.y + region.height].every(
      Number.isSafeInteger,
    ) ||
    region.x < 0 ||
    region.y < 0 ||
    region.width < 1 ||
    region.height < 1 ||
    region.width * region.height > ORIGINAL_ENTITY_PROJECTION_LIMITS.maxLoadedSectors
  )
    fail('invalid loaded sector rectangle')
  if (!options.census.report.complete)
    throw new OriginalEntityProjectionError('incomplete mobile census', options.census.report)
  const resolveFields = censusFieldResolver(options.census)
  const byId = new Map<string, PlannedMobile>(),
    membership = new Map<string, string>()
  const ownershipIssues: { id: string; relatedId?: string; error: string }[] = []
  const issue = (id: string, error: string, relatedId?: string) => {
    ownershipIssues.push({ id, ...(relatedId ? { relatedId } : {}), error })
  }
  const inRegion = (location: readonly [number, number] | null) =>
    !!location &&
    location[0] >= region.x * 64 &&
    location[1] >= region.y * 64 &&
    location[0] < (region.x + region.width) * 64 &&
    location[1] < (region.y + region.height) * 64
  for (const record of options.census.records) {
    const prototype =
        options.prototypes.get(record.prototype) || fail(`missing original prototype ${record.prototype}`),
      fields = resolveFields(record, prototype),
      location = originalEntityLocation(fields),
      id = originalEntityId(record, options.mapName)
    if (byId.has(id)) fail(`duplicate original mobile GUID ${id}`)
    const relativePath = location
      ? `${options.mapName}/Sector/${Math.floor(location[0] / 64)}/${Math.floor(location[1] / 64)}/${record.type}/${id}.json`
      : null
    byId.set(id, { record, prototype, fields, id, location, relativePath, parentId: null, inventory: [] })
  }
  for (const mobile of byId.values()) {
    const prefix = ownerPrefix(mobile.record.type)
    if (!prefix) continue
    const count = number(mobile.fields[`${prefix}_INVENTORY_NUM`], `${prefix}_INVENTORY_NUM`),
      rows = sparse(mobile.fields[`${prefix}_INVENTORY_LIST_IDX`], 24, `${prefix}_INVENTORY_LIST_IDX`)?.entries || []
    if (count < 0 || count !== rows.length) issue(mobile.id, 'inventory count mismatch')
    const slots = new Set<number>()
    for (const row of rows) {
      if (
        !Number.isSafeInteger(row.slot) ||
        row.slot < 0 ||
        slots.has(row.slot) ||
        typeof row.value === 'string' ||
        row.value.kind !== 'guid'
      ) {
        issue(mobile.id, 'invalid inventory row')
        continue
      }
      slots.add(row.slot)
      const id = (row.value as { id: string }).id,
        item = byId.get(id)
      if (!item || !ITEM_TYPES.has(item.record.type)) {
        issue(mobile.id, 'missing/non-item inventory member', id)
        continue
      }
      if (membership.has(id)) {
        issue(mobile.id, 'duplicate inventory membership', id)
        issue(membership.get(id)!, 'duplicate inventory membership', id)
      }
      membership.set(id, mobile.id)
      mobile.inventory.push({ id, slot: row.slot })
    }
  }
  const unlisted = new Map<string, ReviewedUnlistedOriginalItem>()
  if (
    options.reviewedUnlistedItems !== undefined &&
    (!Array.isArray(options.reviewedUnlistedItems) || options.reviewedUnlistedItems.length > 4096)
  )
    fail('invalid reviewed unlisted inventory declarations')
  for (const input of options.reviewedUnlistedItems ?? []) {
    if (
      !input ||
      Object.keys(input).length !== 3 ||
      !own(input, 'itemId') ||
      !own(input, 'ownerId') ||
      !own(input, 'sourceSha256') ||
      typeof input.itemId !== 'string' ||
      typeof input.ownerId !== 'string' ||
      typeof input.sourceSha256 !== 'string' ||
      !/^[a-f0-9]{64}$/.test(input.sourceSha256) ||
      unlisted.has(input.itemId)
    )
      fail('invalid reviewed unlisted inventory declaration')
    const declaration = { ...input },
      item = byId.get(declaration.itemId),
      owner = byId.get(declaration.ownerId),
      parent = item?.fields.ITEM_PARENT
    const patched = item && mobileStateCensuses.get(options.census)?.byRecord.get(item.record)
    if (patched && patched.differences.length !== 0)
      fail('patched unlisted inventory requires a separate lineage-bound review')
    if (
      !item ||
      !ITEM_TYPES.has(item.record.type) ||
      !owner ||
      !ownerPrefix(owner.record.type) ||
      item.record.sourceSha256 !== declaration.sourceSha256 ||
      !parent ||
      typeof parent !== 'object' ||
      parent.kind !== 'guid' ||
      parent.id !== declaration.ownerId ||
      !(number(item.fields.FLAGS, 'FLAGS') & 0x1000) ||
      membership.has(item.id) ||
      owner.inventory.some(row => row.id === item.id)
    )
      fail('reviewed unlisted inventory source mismatch')
    unlisted.set(declaration.itemId, declaration)
  }
  for (const mobile of byId.values())
    if (ITEM_TYPES.has(mobile.record.type)) {
      const parent = mobile.fields.ITEM_PARENT,
        inventoryFlag = (number(mobile.fields.FLAGS, 'FLAGS') & 0x1000) !== 0
      if (parent === null || (typeof parent === 'object' && parent.kind === 'null')) {
        if (membership.has(mobile.id) || inventoryFlag)
          issue(mobile.id, 'missing item parent', membership.get(mobile.id))
      } else {
        if (!parent || typeof parent !== 'object' || parent.kind !== 'guid') {
          issue(mobile.id, 'unsupported item parent')
          continue
        }
        const parentId = (parent as { id: string }).id,
          owner = byId.get(parentId)
        if (
          !owner ||
          !ownerPrefix(owner.record.type) ||
          (membership.get(mobile.id) !== parentId && !unlisted.has(mobile.id)) ||
          !inventoryFlag
        )
          issue(mobile.id, 'nonreciprocal item ownership', parentId)
        mobile.parentId = parentId
      }
    }
  for (const mobile of byId.values())
    if (mobile.record.type === 'Pc' || mobile.record.type === 'Npc') {
      try {
        const cachedId = goldCacheId(mobile.fields)
        if (cachedId === undefined) continue
        mobile.goldCacheId = cachedId
        if (cachedId === null) continue // Never infer a cache from held Gold.
        const gold = byId.get(cachedId)
        // Native unresolved IDs become null on load. This converter instead
        // rejects an invalid selected cache, preserving honest import coverage.
        if (!gold || gold.record.type !== 'Gold') issue(mobile.id, 'missing/non-Gold CRITTER_GOLD cache', cachedId)
        else if ((number(gold.fields.FLAGS, 'FLAGS') & 1) !== 0)
          issue(mobile.id, 'destroyed CRITTER_GOLD cache', cachedId)
        else if (
          gold.parentId !== mobile.id ||
          membership.get(cachedId) !== mobile.id ||
          !mobile.inventory.some(row => row.id === cachedId)
        )
          issue(mobile.id, 'nonreciprocal CRITTER_GOLD cache', cachedId)
      } catch (error) {
        issue(mobile.id, error instanceof Error ? error.message : String(error))
      }
    }
  for (const mobile of byId.values())
    for (const reference of RETAINED_REFERENCES) {
      if (!retainedReferenceApplies(mobile.record.type, reference.component)) continue
      try {
        const targetId = retainedReferenceId(mobile.fields, reference.field)
        if (targetId === undefined) continue
        const references = (mobile.references ??= {})
        references[reference.field] = targetId
        if (targetId === null) continue
        const target = byId.get(targetId)
        if (!target || (reference.targetType !== null && target.record.type !== reference.targetType))
          issue(
            mobile.id,
            `${reference.targetType === null ? 'missing' : `missing/non-${reference.targetType}`} ${reference.field} reference`,
            targetId,
          )
        // Do not require immediate ownership or infer a replacement from the
        // inventory: native generator copying preserves external cache targets.
      } catch (error) {
        issue(mobile.id, error instanceof Error ? error.message : String(error))
      }
    }
  const selected = new Set([...byId.values()].filter(mobile => inRegion(mobile.location)).map(mobile => mobile.id)),
    spatialCount = selected.size,
    queue = [...selected]
  for (let index = 0; index < queue.length; index++) {
    const mobile = byId.get(queue[index])!
    for (const id of [
      ...mobile.inventory.map(row => row.id),
      ...(mobile.parentId ? [mobile.parentId] : []),
      ...Object.values(mobile.references ?? {}).filter((id): id is string => typeof id === 'string'),
    ])
      if (byId.has(id) && !selected.has(id)) {
        selected.add(id)
        queue.push(id)
      }
  }
  const rows = [...selected].sort(compare).map(id => byId.get(id)!),
    outside = rows.filter(mobile => !inRegion(mobile.location))
  const nonSpatialInventory =
    options.includeNonSpatialInventory === true
      ? outside.filter(
          mobile =>
            mobile.location !== null &&
            ITEM_TYPES.has(mobile.record.type) &&
            mobile.parentId !== null &&
            membership.get(mobile.id) === mobile.parentId &&
            inRegion(byId.get(mobile.parentId)?.location || null),
        )
      : []
  const nonSpatialIds = new Set(nonSpatialInventory.map(mobile => mobile.id)),
    nonSpatialEntities = nonSpatialInventory.map(mobile => mobile.relativePath!).sort(compare)
  const blockers = outside
    .filter(mobile => !nonSpatialIds.has(mobile.id))
    .map(mobile => ({
      id: mobile.id,
      sourceEntry: mobile.record.sourceEntry,
      location: mobile.location,
      parentId: mobile.parentId,
      reason: mobile.location
        ? 'inventory closure requires unloaded stored geometry'
        : 'inventory closure requires a nonspatial loading design',
    }))
  const selectedOwnershipIssues = ownershipIssues.filter(
    row => selected.has(row.id) || (row.relatedId !== undefined && selected.has(row.relatedId)),
  )
  const report = {
    mapName: options.mapName,
    census: options.census.report,
    loadedSectorRegion: { ...region },
    spatialCount,
    closureCount: rows.length,
    nonspatialCount: [...byId.values()].filter(row => !row.location).length,
    ownershipIssues,
    selectedOwnershipIssues,
    blockers,
    nonSpatialEntities,
    reviewedUnlistedItems: [...unlisted.values()].sort((a, b) => compare(a.itemId, b.itemId)),
    selected: rows.map(row => ({
      id: row.id,
      type: row.record.type,
      prototype: row.record.prototype,
      sourceEntry: row.record.sourceEntry,
      location: row.location,
      relativePath: row.relativePath,
      parentId: row.parentId,
      inventory: row.inventory,
      ...(own(row, 'goldCacheId') ? { goldCacheId: row.goldCacheId } : {}),
      nonSpatialInventory: nonSpatialIds.has(row.id),
      ...(unlisted.has(row.id) ? { unlistedInventory: true } : {}),
    })),
  }
  if (selectedOwnershipIssues.length)
    throw new OriginalEntityProjectionError(
      `selected ownership invalid: ${selectedOwnershipIssues.map(row => row.error).join('; ')}`,
      report,
    )
  if (blockers.length)
    throw new OriginalEntityProjectionError('selected inventory closure requires unsupported geometry/loading', report)
  return {
    mobiles: [...byId.values()],
    selected: rows,
    nonSpatialEntities,
    reviewedUnlistedItems: Object.freeze([...unlisted.values()].map(row => Object.freeze(row))),
    report,
  }
}
export interface OriginalEntityRegionCommonOptions {
  readonly mapName: string
  readonly loadedSectorRegion: OriginalEntityRegion
  readonly prototypes: ReadonlyMap<number, OriginalObjectRecord>
  readonly statics?: readonly { record: OriginalObjectRecord; context: OriginalStaticContext }[]
  readonly resolveArt: OriginalArtResolver
  readonly includeNonSpatialInventory?: boolean
  readonly reviewedUnlistedItems?: readonly ReviewedUnlistedOriginalItem[]
}
export interface OriginalEntityRegionOutput {
  files: readonly { relativePath: string; contents: string }[]
  entities: readonly OriginalEntityProjection[]
  prototypes: readonly OriginalEntityProjection[]
  nonSpatialEntities: readonly string[]
  bindings: {
    format: 'openarcanum-script-bindings'
    version: 1
    objects: Record<string, Readonly<Record<string, OriginalScriptSlot>>>
  }
  report: Readonly<Record<string, unknown>>
}
/** Existing editor-MOB entry point retains its complete sorted source parse. */
export function prepareOriginalEntityRegion(
  options: OriginalEntityRegionCommonOptions & {
    mobileSources: readonly OriginalEntitySource[]
    expectedMobileEntries?: readonly string[]
  },
): OriginalEntityRegionOutput {
  const census = parseOriginalMobileCensus(options.mobileSources, options.expectedMobileEntries)
  return prepareOriginalEntityRegionFromCensus({ ...options, census })
}
/** Shared relationship/region projection over a complete already parsed census.
 * The caller chooses its source parser; authority proofs independently reparse
 * original suppliers rather than trusting this editable metadata input. */
export function prepareOriginalEntityRegionFromCensus(
  options: OriginalEntityRegionCommonOptions & { census: OriginalMobileCensus },
): OriginalEntityRegionOutput {
  const plan = planOriginalEntityRegion(options),
    entities: OriginalEntityProjection[] = []
  const resolveFields = censusFieldResolver(options.census)
  for (const mobile of plan.selected) {
    const projected = withMobileStateProvenance(
        options.census,
        mobile.record,
        projectEntity(mobile.record, mobile.prototype, options, resolveFields),
      ),
      prefix = ownerPrefix(mobile.record.type)
    if (prefix)
      component(projected.document, prefix === 'CRITTER' ? 'Critter' : 'Container').inventory = mobile.inventory.map(
        row => ({ id: plan.mobiles.find(item => item.id === row.id)!.relativePath!, slot: row.slot }),
      )
    if (own(mobile, 'goldCacheId'))
      component(projected.document, 'Critter').goldId =
        mobile.goldCacheId === null ? null : plan.mobiles.find(row => row.id === mobile.goldCacheId)!.relativePath!
    for (const reference of RETAINED_REFERENCES)
      if (mobile.references && own(mobile.references, reference.field)) {
        const id = mobile.references[reference.field]
        component(projected.document, reference.component)[reference.property] =
          id === null ? null : plan.mobiles.find(row => row.id === id)!.relativePath!
      }
    if (ITEM_TYPES.has(mobile.record.type))
      component(projected.document, 'Item').parent = mobile.parentId
        ? plan.mobiles.find(row => row.id === mobile.parentId)!.relativePath
        : null
    const quarantine = plan.reviewedUnlistedItems.find(row => row.itemId === mobile.id)
    const retained = quarantine
      ? {
          ...projected,
          provenance: {
            ...projected.provenance,
            unlistedInventory: {
              ownerPath: component(projected.document, 'Item').parent,
              sourceSha256: quarantine.sourceSha256,
              preservesStoredState: true,
            },
          },
        }
      : projected
    entities.push(
      plan.nonSpatialEntities.includes(projected.relativePath)
        ? {
            ...retained,
            provenance: {
              ...retained.provenance,
              nonSpatialInventory: {
                ownerPath: component(projected.document, 'Item').parent,
                preservesStoredLocation: true,
              },
            },
          }
        : retained,
    )
  }
  for (const item of options.statics || []) {
    const prototype =
      options.prototypes.get(item.record.prototype) || fail(`missing static prototype ${item.record.prototype}`)
    const projected = projectEntity(item.record, prototype, { ...options, staticContext: item.context }, resolveFields),
      location = projected.document.Base.location as number[]
    const r = options.loadedSectorRegion
    if (
      location[0] < r.x * 64 ||
      location[1] < r.y * 64 ||
      location[0] >= (r.x + r.width) * 64 ||
      location[1] >= (r.y + r.height) * 64
    )
      fail('selected static is outside declared region')
    entities.push(projected)
  }
  const seen = new Set<string>(),
    usedPrototypes = new Set(entities.map(row => number(row.document.Base.prototype, 'prototype')))
  const prototypes = [...usedPrototypes]
    .sort((a, b) => a - b)
    .map(id => {
      const record = options.prototypes.get(id)!
      return projectEntity(record, record, { ...options, prototype: true }, resolveFields)
    })
  const files = [...entities, ...prototypes]
    .sort((a, b) => compare(a.relativePath, b.relativePath))
    .map(row => {
      if (seen.has(row.id) || seen.has(row.relativePath)) fail(`duplicate projected identity/path ${row.relativePath}`)
      seen.add(row.id)
      seen.add(row.relativePath)
      return { relativePath: row.relativePath, contents: JSON.stringify(row.document, null, 2) + '\n' }
    })
  const objects: Record<string, Readonly<Record<string, OriginalScriptSlot>>> = {}
  for (const row of entities) objects[row.relativePath] = row.scriptSlots
  return {
    files,
    entities,
    prototypes,
    nonSpatialEntities: plan.nonSpatialEntities,
    bindings: { format: 'openarcanum-script-bindings', version: 1, objects },
    report: {
      ...plan.report,
      projectedEntityCount: entities.length,
      projectedPrototypeCount: prototypes.length,
      provenance: entities.map(row => row.provenance),
    },
  }
}
