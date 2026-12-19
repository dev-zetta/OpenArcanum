// SPDX-License-Identifier: GPL-3.0-or-later
/** Numeric native facts/control only. These values are not Source identities,
 * current-field witnesses, equipment permission, an asset result or a draft.
 * Actual owners must authenticate each reached port freshly in one real draft. */
import { types } from 'node:util'
export interface OriginalNpcEquipmentFacts {
  readonly typeId: number
  readonly currentAid: number
  readonly inventoryAid: number
  readonly itemFlags: number
  readonly genericFlags: number
  readonly complexity: number
  readonly worth: number
}
const freeze = Object.freeze,
  integer = Number.isInteger,
  getDescriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  ownKeys = Reflect.ownKeys,
  prototypeOf = Object.getPrototypeOf,
  weakHas = WeakSet.prototype.has,
  weakAdd = WeakSet.prototype.add,
  apply = Reflect.apply
const factsSet = new WeakSet<object>(),
  names = ['typeId', 'currentAid', 'inventoryAid', 'itemFlags', 'genericFlags', 'complexity', 'worth'] as const
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC equipment facts: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_EQUIPMENT_FACTS',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && integer(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'signed32 value required',
  )
  return value
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && integer(value) && value >= -0x80000000 && value <= 0xffffffff,
    'DWORD value required',
  )
  return value >>> 0
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('numeric ports must finish synchronously')
  }
  return value
}
/** Detached immutable scalar snapshot, not a capture of a world or live item. */
export function captureOriginalNpcEquipmentFacts(value: unknown): OriginalNpcEquipmentFacts {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(prototypeOf(value)) &&
      ownKeys(value).length === names.length,
    'exact own DATA numeric facts required',
  )
  const read = (name: (typeof names)[number]) => {
    const d = getDescriptor(value, name)
    check(d && hasOwn(d, 'value'), 'own DATA numeric fact required: ' + name)
    return d.value
  }
  const result = freeze({
    typeId: signed(read('typeId')),
    currentAid: word(read('currentAid')),
    inventoryAid: word(read('inventoryAid')),
    itemFlags: word(read('itemFlags')),
    genericFlags: word(read('genericFlags')),
    complexity: signed(read('complexity')),
    worth: signed(read('worth')),
  })
  apply(weakAdd, factsSet, [result])
  return result
}
function facts(value: OriginalNpcEquipmentFacts): OriginalNpcEquipmentFacts {
  check(
    value && typeof value === 'object' && apply(weakHas, factsSet, [value]),
    'captured immutable numeric facts required',
  )
  return value
}
/**65C30/504570. Null/nonarmor returns -1; type6 inventory AID subtype is bits14..16.
 * For an Armor allocation the native is-item predicate is necessarily true. */
export function originalNpcEquipmentArmorSubtype(value: OriginalNpcEquipmentFacts | null): number {
  if (value === null) return -1
  const f = facts(value)
  if (f.typeId !== 7) return -1
  return f.inventoryAid >>> 28 === 6 ? (f.inventoryAid >>> 14) & 7 : 0
}
/**655D0. Generic14 uses GENERIC_FLAGS0xD3, not ITEM_FLAGS0x57. */
export function originalNpcEquipmentSlot(value: OriginalNpcEquipmentFacts): number {
  const f = facts(value)
  if (f.typeId === 7) {
    switch (originalNpcEquipmentArmorSubtype(f)) {
      case 2:
        return 1000
      case 5:
        return 1001
      case 6:
        return 1003
      case 1:
        return 1005
      case 0:
        return 1006
      case 3:
        return 1007
      case 4:
        return 1008
      default:
        return -1
    }
  }
  if (f.typeId === 5) return 1004
  return f.typeId === 14 && (f.genericFlags & 1) !== 0 ? 1005 : -1
}
/**464370 identification predicate. This is scalar math, not item enrollment. */
export function originalNpcEquipmentIdentified(value: OriginalNpcEquipmentFacts | null): boolean {
  if (value === null) return false
  const f = facts(value)
  return f.typeId >= 5 && f.typeId <= 14 && (f.complexity <= 0 || (f.itemFlags & 1) !== 0)
}
/**461F20 signed value: unidentified=>300, identified=>max(actual worth,2). */
export function originalNpcEquipmentNonweaponScore(value: OriginalNpcEquipmentFacts | null): number {
  if (!originalNpcEquipmentIdentified(value)) return 300
  const worth = facts(value!).worth
  return worth < 2 ? 2 : worth
}
/**5045A0 reads CURRENT_AID1, independently of inventory/use/paper-doll ART. */
export function originalNpcCurrentAidEquipPredicate(value: number): number {
  const aid = word(value)
  return aid >>> 28 === 6 ? aid & 0x400 : 0
}
const raceSizes = freeze([2, 1, 2, 2, 1, 1, 2, 4, 2, 4, 2])
/**65C90's exact44-byte table. Native unchecked indexing is bounded explicitly. */
export function originalNpcEquipmentRaceSize(value: number): number {
  const race = signed(value)
  check(race >= 0 && race < raceSizes.length, 'stat race outside native eleven-entry table')
  return raceSizes[race]!
}
/**65AE0 candidate arithmetic. Null item uses actor base AID18 for palette;
 * nonnull item uses ITEM_USE_AID_FRAGMENT5F. No current word is installed and
 * no asset existence is inferred. Numeric NULL signals native graphic failure. */
export function composeOriginalNpcEquipmentBodyAid(
  currentAid: number,
  useAidFragment: number | null,
  baseAid?: number,
): number | null {
  const current = word(currentAid),
    fragment = useAidFragment === null ? null : word(useAidFragment)
  const type = current >>> 28,
    graphic = fragment === null ? 0 : fragment >>> 28 === 6 ? (fragment >>> 6) & 15 : 0
  let candidate = current
  if (type === 2) candidate = ((current & 0xff0fffff) | ((graphic > 8 ? 0 : graphic) << 20)) >>> 0
  else if (type === 12) candidate = ((current & 0xff8fffff) | ((graphic > 7 ? 0 : graphic) << 20)) >>> 0
  if (fragment !== null) {
    const actual = type === 2 ? (candidate >>> 20) & 15 : type === 12 ? (candidate >>> 20) & 7 : 0
    if (actual !== graphic) return null
  }
  const paletteSource = fragment === null ? word(baseAid) : fragment,
    paletteType = paletteSource >>> 28,
    palette = paletteType === 9 || paletteType === 11 ? 0 : (paletteSource >>> 4) & 3
  return type === 9 || type === 11 ? candidate : ((candidate & 0xffffffcf) | (palette << 4)) >>> 0
}
export interface OriginalNpcEquipmentEligibilityHost {
  /** Actor SPELL_FLAGS0x14 (FLAGS is0x13). */ actorSpellFlags(): number
  itemComplexity(): number
  /**4C2690 returns PC background101, zero for NPCs. Reached only for positive
   * item complexity; background45 is the magic-item refusal. */ actorComplexityCode(): number
  itemCurrentAid(): number
  /** Actual655D0 classification; no slot permission is implied. */ itemSlot(): number
  /** Fresh native item type0x14F after successful slot comparison. */ itemType(): number
  itemArmorFlags(): number
  actorRace(): number
  actorGender(): number
  actorCurrentAid(): number
  /** Actual item USE_AID_FRAGMENT5F read inside65AE0, after its fresh actor
   * CURRENT_AID read. The pure helper below performs all candidate arithmetic. */
  itemUseAidFragment(): number
  /** Weapon/shield branches use the actual current worn list and4650D0
   * combat AID. Optional only for older adapters which never reach them. */
  itemWeaponFlags?(): number
  actorCritterFlags?(): number
  wornWeaponFlags?(): number | null
  hasWornShield?(): boolean
  actorCombatAid?(): number
  /** Native502220 over the SAME composed candidate: 0 valid, nonzero invalid.
   * The real adapter must prove actual asset existence, not return a boolean. */
  artValidity(aid: number): number
}
/**464D20 common, weapon1004, shield1005 and body1006 branches. */
export function originalNpcEquipmentEligibility(
  host: OriginalNpcEquipmentEligibilityHost,
  requestedSlot: number,
): number {
  let slot = signed(requestedSlot)
  if ((word(sync(host.actorSpellFlags())) & 0x2003c) !== 0) return 9
  if (slot === 1002) slot = 1001
  if (signed(sync(host.itemComplexity())) > 0 && signed(sync(host.actorComplexityCode())) === 0x45) return 18
  if (originalNpcCurrentAidEquipPredicate(sync(host.itemCurrentAid())) !== 0) return 7
  if (signed(sync(host.itemSlot())) !== slot) return 3
  const type = signed(sync(host.itemType())) // Reached even for ring/generic.
  const required = <T>(port: (() => T) | undefined, name: string): T => {
    check(typeof port === 'function', 'weapon/shield eligibility requires ' + name)
    return sync(port.call(host))
  }
  if (slot === 1004) {
    const flags = word(required(host.itemWeaponFlags, 'item weapon flags')),
      twoHanded = (flags & 12) === 12
    if (twoHanded) {
      const shield = required(host.hasWornShield, 'current shield')
      check(typeof shield === 'boolean', 'current shield must be boolean')
      if (shield) return 4
    }
    if ((word(required(host.actorCritterFlags, 'actor Critter flags')) & (twoHanded ? 0x300 : 0x200)) !== 0) return 5
    const fragment = word(sync(host.itemUseAidFragment())),
      weapon = fragment >>> 28 === 6 ? (fragment >>> 6) & 15 : 0,
      current = word(required(host.actorCombatAid, '4650D0 combat AID')),
      kind = current >>> 28,
      candidate =
        kind === 2 || kind === 12 || kind === 13
          ? ((current & 0xfffffff0) | (weapon > 14 ? 0 : weapon)) >>> 0
          : current,
      selected = kind === 2 || kind === 12 || kind === 13 ? candidate & 15 : 0
    if (selected !== weapon) return 9
    return signed(sync(host.artValidity(candidate))) === 0 ? 0 : 9
  }
  if (slot === 1005) {
    const weapon = required(host.wornWeaponFlags, 'current weapon flags')
    if (weapon !== null && (word(weapon) & 12) === 12) return 4
    if ((word(required(host.actorCritterFlags, 'actor Critter flags')) & 0x300) !== 0) return 5
    if (type !== 7) return 0
    const current = word(required(host.actorCombatAid, '4650D0 combat AID')),
      kind = current >>> 28,
      candidate = kind === 2 || kind === 12 || kind === 13 ? ((current & 0xfff7ffff) | 0x80000) >>> 0 : current
    return signed(sync(host.artValidity(candidate))) === 0 ? 0 : 9
  }
  if (slot !== 1006) return 0
  const armor = word(sync(host.itemArmorFlags())),
    size = originalNpcEquipmentRaceSize(sync(host.actorRace()))
  if ((armor & size) === 0) return 8
  if ((armor & 8) !== 0) {
    if (signed(sync(host.actorGender())) !== 1) return 10
  } else if ((armor & 0x10) !== 0 && signed(sync(host.actorGender())) !== 0) return 10
  const aid = word(sync(host.actorCurrentAid()))
  if (aid >>> 28 === 13) return 9
  const candidate = composeOriginalNpcEquipmentBodyAid(sync(host.actorCurrentAid()), sync(host.itemUseAidFragment()))
  if (candidate === null) return 9
  return signed(sync(host.artValidity(word(candidate)))) === 0 ? 0 : 9
}
