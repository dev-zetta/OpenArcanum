// SPDX-License-Identifier: GPL-3.0-or-later
/** Original4B6410 and4B5F40 context transformation only. These kernels stage no
 * damage, item, animation or status writes and grant no object authority. */
import { types } from 'node:util'
import type { OriginalCombatContext, OriginalCombatLocation, OriginalCombatObjectId } from './OriginalCombatContext'

export interface OriginalCriticalEffectsHost {
  guard<T>(body: () => T): T
  multiplayerFlags(): number
  intField(id: OriginalCombatObjectId, field: 0x14f | 0x81 | 0x83 | 0x84 | 0x86 | 0xe3 | 0xda): number
  adjustedMagicValue(weapon: OriginalCombatObjectId, attacker: OriginalCombatObjectId, value: number): number
  foldSpecial(actor: OriginalCombatObjectId, special: 4 | 6, value: number): number
  location(actor: OriginalCombatObjectId): OriginalCombatLocation
  random(minimum: 1, maximum: 100): number
  weaponVisualEffectId(item: OriginalCombatObjectId): number
  worn(actor: OriginalCombatObjectId, slot: 1000 | 1004 | 1006 | 1007 | 1008): OriginalCombatObjectId
  savingThrow(actor: OriginalCombatObjectId, stat: 2, modifier: -5 | 0): boolean
  effectCount(actor: OriginalCombatObjectId, effect: 50): number
}
export interface OriginalConstitutionSaveHost {
  guard<T>(body: () => T): T
  currentConstitution(): number
  maximumConstitution(): number
  minimumConstitution(): number
  random(minimum: number, maximum: number): number
}
function fail(message: string): never {
  throw Object.assign(new Error('Original critical effects: ' + message), {
    code: 'UNSUPPORTED_ORIGINAL_CRITICAL_EFFECTS',
  })
}
function signed(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 result required')
  return value
}
function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('DWORD required')
  return value >>> 0
}
function id(value: unknown): asserts value is OriginalCombatObjectId {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('actual retained object ID required')
}
function objectField(
  host: OriginalCriticalEffectsHost,
  value: OriginalCombatObjectId,
  field: Parameters<OriginalCriticalEffectsHost['intField']>[1],
): number {
  id(value)
  return signed(host.intField(value, field))
}
function worn(
  host: OriginalCriticalEffectsHost,
  actor: OriginalCombatObjectId,
  slot: Parameters<OriginalCriticalEffectsHost['worn']>[1],
): OriginalCombatObjectId {
  id(actor)
  const value = host.worn(actor, slot)
  id(value)
  return value
}
function random(host: OriginalCriticalEffectsHost): number {
  const value = signed(host.random(1, 100))
  if (value < 1 || value > 100) fail('original1..100 roll required')
  return value
}
function save(host: OriginalCriticalEffectsHost, actor: OriginalCombatObjectId, modifier: -5 | 0): boolean {
  id(actor)
  const value = host.savingThrow(actor, 2, modifier)
  if (typeof value !== 'boolean') fail('synchronous saving-throw boolean required')
  return value
}
function special(host: OriginalCriticalEffectsHost, actor: OriginalCombatObjectId, key: 4 | 6, value: number): number {
  id(actor)
  return signed(host.foldSpecial(actor, key, value))
}
function orDamage(context: OriginalCombatContext, flags: number): void {
  context.damageFlags = (word(context.damageFlags) | flags) >>> 0
}
function targetWear(
  host: OriginalCriticalEffectsHost,
  actor: OriginalCombatObjectId,
  hitLocation: number,
): OriginalCombatObjectId {
  return worn(host, actor, hitLocation === 1 ? 1000 : hitLocation === 2 ? 1007 : hitLocation === 3 ? 1008 : 1006)
}
/**45F060, stat2. Preserve current/max/min/random order and signed32 addition. */
export function originalConstitutionSavingThrow(host: OriginalConstitutionSaveHost, modifier: number): boolean {
  return host.guard(() => {
    signed(modifier)
    const current = signed(host.currentConstitution()),
      maximum = signed(host.maximumConstitution()),
      minimum = signed(host.minimumConstitution()),
      roll = signed(host.random(minimum, maximum))
    if (minimum > maximum || roll < minimum || roll > maximum) fail('original saving-throw range required')
    return roll <= ((current + modifier) | 0)
  })
}

/**4B5F40. Native effect rolls and saves are lazy and independently ordered.
 * A normal early return preserves earlier context writes. The actual caller's
 * guard owns rollback if a reached host operation faults. */
export function resolveOriginalCriticalHitEffects(
  host: OriginalCriticalEffectsHost,
  context: OriginalCombatContext,
): void {
  host.guard(() => {
    const network = word(host.multiplayerFlags())
    if ((network & 1) !== 0 && (network & 2) === 0) return
    id(context.targetId)
    if (context.targetId === null) return
    id(context.attackerId)
    if (context.attackerId === null) return
    const targetType = objectField(host, context.targetId, 0x14f),
      attackerType = objectField(host, context.attackerId, 0x14f)
    if (targetType !== 16 && targetType !== 15) return
    if (attackerType !== 16 && attackerType !== 15) return
    const npcAttackingPc = targetType === 15 && attackerType === 16,
      targetChart = objectField(host, context.targetId, 0xe3)
    let weaponChart = 1,
      adjustment = 0
    id(context.weaponId)
    if (context.weaponId !== null && objectField(host, context.weaponId, 0x14f) === 5) {
      weaponChart = objectField(host, context.weaponId, 0x81)
      if ((word(context.flags) & 0x20000) === 0) {
        const raw = objectField(host, context.weaponId, 0x83)
        adjustment = signed(host.adjustedMagicValue(context.weaponId, context.attackerId, raw))
      }
    }
    let effect = special(host, context.attackerId, 4, adjustment)
    if ((word(context.flags) & 1) !== 0) effect = (effect + 10) | 0
    const hitLocation = word(context.hitLocation)
    if (!npcAttackingPc) {
      if (random(host) <= ((effect + 10) | 0)) orDamage(context, 0x20)
      else if (random(host) <= ((effect + 30) | 0)) orDamage(context, 0x10)
      else if (random(host) <= ((effect + 60) | 0)) orDamage(context, 8)
    }
    if (targetChart !== 2) {
      const flags = word(objectField(host, context.targetId, 0xda))
      if ((flags & 4) === 0) {
        const helmet = worn(host, context.targetId, 1000)
        let threshold = (effect + (weaponChart === 1 || weaponChart === 3 ? 15 : 5)) | 0
        if (hitLocation === 1 && helmet === null) threshold = (threshold + 10) | 0
        if (random(host) <= threshold && !save(host, context.targetId, -5)) {
          orDamage(context, 0x40)
          if (
            targetType !== 15 &&
            (flags & 0x4000000) === 0 &&
            random(host) <= threshold &&
            !save(host, context.targetId, -5)
          )
            orDamage(context, 0x100)
        }
        // Chart4 skips arms and legs; chart5 skips only arms.
        if (targetChart !== 4 && targetChart !== 5 && hitLocation === 2) {
          if (random(host) <= ((effect + 1) | 0) && !save(host, context.targetId, -5)) orDamage(context, 0x400)
        } else if (targetChart !== 4 && hitLocation === 3) {
          if (random(host) <= ((effect + 1) | 0) && !save(host, context.targetId, -5)) orDamage(context, 0x800)
        } else if (hitLocation === 1) {
          if (weaponChart === 1) {
            if (helmet !== null && random(host) <= ((effect + 5) | 0)) orDamage(context, 0x80000)
          } else if (
            !npcAttackingPc &&
            random(host) <= ((effect + (helmet === null ? 1 : 0)) | 0) &&
            !save(host, context.targetId, 0)
          )
            orDamage(context, 0x200)
        }
        if (targetType === 15) {
          let hasEffect = false
          if ((word(context.flags) & 8) !== 0) {
            const count = signed(host.effectCount(context.targetId, 50))
            if (count < 0) fail('nonnegative original effect count required')
            hasEffect = count > 0
          }
          if (!hasEffect && random(host) <= ((effect + 5) | 0)) orDamage(context, 0x1000)
        }
      }
      if (targetChart === 0) {
        let threshold = (effect + (weaponChart === 1 ? 10 : 5)) | 0
        if (hitLocation === 3) threshold = (threshold + 10) | 0
        if (random(host) <= threshold) orDamage(context, 0x80)
      }
    }
    if (worn(host, context.targetId, 1004) !== null) {
      if (random(host) <= ((effect + 10) | 0)) orDamage(context, 0x4000)
      if (!npcAttackingPc && random(host) <= ((effect + 10) | 0)) orDamage(context, 0x2000)
    }
    if (targetWear(host, context.targetId, hitLocation) !== null && random(host) <= ((effect + 10) | 0))
      orDamage(context, 0x100000)
    if (word(context.damageFlags) === 0) context.damageFlags = 8
  })
}

/**4B6410. Original target and field30 stay untouched. Retargeting precedes
 * the first draw, and the0x40000 branch skips the later0x20000 draw. */
export function resolveOriginalCriticalMiss(host: OriginalCriticalEffectsHost, context: OriginalCombatContext): void {
  host.guard(() => {
    id(context.weaponId)
    id(context.attackerId)
    let chart = 5,
      adjustment = 0
    if (context.weaponId !== null) {
      if (objectField(host, context.weaponId, 0x14f) === 5) {
        chart = objectField(host, context.weaponId, 0x84)
        if ((word(context.flags) & 0x20000) === 0) {
          const raw = objectField(host, context.weaponId, 0x86)
          adjustment = signed(host.adjustedMagicValue(context.weaponId, context.attackerId, raw))
        }
      } else chart = 1
    }
    const effect = special(host, context.attackerId, 6, adjustment)
    context.flags = ((word(context.flags) & 0xfffffffa) | 10) >>> 0
    context.targetId = context.attackerId
    const at = host.location(context.targetId)
    if (!at || typeof at !== 'object' || types.isProxy(at)) fail('original target LOCATION required')
    context.targetLocation = { low: word(at.low), high: word(at.high) }
    if (random(host) > 50) return
    context.flags = (word(context.flags) | 4) >>> 0
    if (chart !== 5 && random(host) <= ((effect + 1) | 0)) orDamage(context, 0x8000)
    if ((chart === 6 || chart === 7 || chart === 8) && random(host) <= ((effect + 1) | 0)) orDamage(context, 0x10000)
    if (signed(host.weaponVisualEffectId(context.weaponId)) !== 10000) {
      if (random(host) <= ((effect + 1) | 0)) {
        orDamage(context, 0x40000)
        resolveOriginalCriticalHitEffects(host, context)
        return
      }
      if (random(host) <= ((effect + 11) | 0)) orDamage(context, 0x20000)
    }
    resolveOriginalCriticalHitEffects(host, context)
  })
}
