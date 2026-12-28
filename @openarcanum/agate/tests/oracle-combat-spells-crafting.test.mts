// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import esbuild from 'esbuild'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import {
  isTwoHandedWeapon,
  resolveTwoHandedShieldConflict,
} from '../../../app/lib/gui-bridge/actions/oracle-equipment-rules.ts'
import {
  computeOraclePerHitXp,
  computeOracleSpellResolution,
  inferSpellDamageChannel,
  inferWeaponDamageChannel,
  oracleSpellFizzleChance,
  resolveTargetChannelResistance,
} from '../../../app/lib/gui-bridge/actions/oracle-combat-math.ts'
import {
  classifyCraftedDevice,
  evaluateThrownDeviceAttack,
} from '../../../app/lib/gui-bridge/actions/oracle-crafted-devices.ts'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const magickEntry = path.resolve(__dirname, '../src/shared/magic/MagickCollegesMatrix.ts')
const techEntry = path.resolve(__dirname, '../src/shared/magic/TechDisciplinesAndCrafting.ts')
const built = esbuild.buildSync({
  entryPoints: [magickEntry],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
})
const techBuilt = esbuild.buildSync({
  entryPoints: [techEntry],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
})
const magickMod = (await import(
  `data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString('base64')}`
)) as {
  default: new () => {
    learnSpell: (actorId: string, spellId: number, wp: number, intel?: number) => void
    castSpell: (req: Record<string, unknown>) => unknown
  }
  ALL_COLLEGE_SPELLS: readonly unknown[]
}
const { ALL_SCHEMATICS, LEARNED_SCHEMATICS, FOUND_SCHEMATICS } = (await import(
  `data:text/javascript;base64,${Buffer.from(techBuilt.outputFiles[0]!.text).toString('base64')}`
)) as {
  ALL_SCHEMATICS: readonly { id: string; name: string; source: string; degree?: number }[]
  LEARNED_SCHEMATICS: readonly { id: string; name: string; source: string; degree?: number }[]
  FOUND_SCHEMATICS: readonly { id: string; name: string; source: string; outputQuantity: number }[]
}

describe('Oracle Arcanum 1.0.7.4 Combat, 80 Spells & 59 Schematics / Crafted Devices Parity', () => {
  it('enforces Two-Handed Weapon and Shield mutual exclusion while permitting 1H + Shield', () => {
    assert.equal(isTwoHandedWeapon('Compound Bow'), true)
    assert.equal(isTwoHandedWeapon('Looking Glass Rifle'), true)
    assert.equal(isTwoHandedWeapon("Droch's Warbringer"), true)
    assert.equal(isTwoHandedWeapon('Shocking Staff'), true)
    assert.equal(isTwoHandedWeapon('Great Sword'), true)
    assert.equal(isTwoHandedWeapon('Balanced Sword'), false)
    assert.equal(isTwoHandedWeapon('Fine Revolver'), false)

    const equip2HOverShield = resolveTwoHandedShieldConflict({
      equippingSlot: 'weapon',
      equippingLabel: 'Repeater Rifle',
      currentWeaponLabel: 'Balanced Sword',
      hasShieldEquipped: true,
    })
    assert.equal(equip2HOverShield.unequipShield, true)
    assert.equal(equip2HOverShield.unequipWeapon, false)

    const equipShieldOver2H = resolveTwoHandedShieldConflict({
      equippingSlot: 'shield',
      equippingLabel: 'Wooden Shield',
      currentWeaponLabel: 'Long Bow',
      hasShieldEquipped: false,
    })
    assert.equal(equipShieldOver2H.unequipWeapon, true)
    assert.equal(equipShieldOver2H.unequipShield, false)

    const equip1HWithShield = resolveTwoHandedShieldConflict({
      equippingSlot: 'weapon',
      equippingLabel: 'Balanced Sword',
      currentWeaponLabel: null,
      hasShieldEquipped: true,
    })
    assert.equal(equip1HWithShield.unequipShield, false)
  })

  it('routes 5-channel elemental damage against matching capped resistances and awards per-hit combat XP', () => {
    assert.equal(inferWeaponDamageChannel('Pyrotechnic Axe'), 'fire')
    assert.equal(inferWeaponDamageChannel('Shocking Staff'), 'electrical')
    assert.equal(inferWeaponDamageChannel('Envenomed Sword'), 'poison')
    assert.equal(inferWeaponDamageChannel('Balanced Sword'), 'normal')

    assert.equal(inferSpellDamageChannel('fire', 'Fireflash'), 'fire')
    assert.equal(inferSpellDamageChannel('force', 'Bolt of Lightning'), 'electrical')
    assert.equal(inferSpellDamageChannel('air', 'Poison Vapours'), 'poison')
    assert.equal(inferSpellDamageChannel('earth', 'Stone Throw'), 'normal')
    assert.equal(inferSpellDamageChannel('necromantic-black', 'Harm'), 'magick')

    const cappedFireRes = resolveTargetChannelResistance('fire', { fire: 140, normal: 10 })
    assert.equal(cappedFireRes, 95)

    const fireSpellVsFireImmune = computeOracleSpellResolution({
      baseDamage: 40,
      casterAptitude: 60,
      targetMagicResistance: 0,
      targetChannelResistance: cappedFireRes,
      spellTier: 3,
      roll0to99: 50,
    })
    assert.equal(fireSpellVsFireImmune.fizzled, false)
    assert.ok(fireSpellVsFireImmune.finalDamage <= 3)

    assert.ok(computeOraclePerHitXp(16, 4) > computeOraclePerHitXp(16, 1))
  })

  it('verifies all 80 spells across 16 colleges, IN >= 5 learning gate, IN <= 3 zero maintained slots, and tier fizzle scaling', () => {
    assert.equal(magickMod.ALL_COLLEGE_SPELLS.length, 80)
    const engine = new magickMod.default()

    // Manual p. 35: Intelligence < 5 cannot learn ANY spell
    assert.throws(
      () => engine.learnSpell('ogre', 0, 12, 4),
      (err: { code?: string }) => err.code === 'INSUFFICIENT_INTELLIGENCE',
    )

    // Learn Tier 1 Shield of Protection (spellId 30, Force Tier 1, maintained) at IN 5, then cast at IN 3 -> 0 maintained slots!
    engine.learnSpell('low-int', 30, 8, 5)
    assert.throws(
      () =>
        engine.castSpell({
          casterActorId: 'low-int',
          spellId: 30,
          casterWillpower: 8,
          casterIntelligence: 3,
          casterFatigue: 40,
          casterAptitude: 10,
          targetId: 'low-int',
          targetIsHumanPlayer: false,
          roll0to99: 50,
        }),
      (err: { code?: string }) => err.code === 'MAINTAINED_LIMIT_REACHED',
    )

    // Manual p. 35: Technological Aptitude spell failure scales with spell tier (1..5)
    assert.ok(oracleSpellFizzleChance(-50, 5) > oracleSpellFizzleChance(-50, 1))
  })

  it('verifies all 56 learned + 3 found schematics and classifies crafted grenades, traps & tools with Throwing mastery perks', () => {
    assert.equal(LEARNED_SCHEMATICS.length, 56)
    assert.equal(FOUND_SCHEMATICS.length, 3)
    assert.equal(ALL_SCHEMATICS.length, 59)

    const molotov = classifyCraftedDevice('Molotov Cocktail')
    assert.equal(molotov?.kind, 'thrown-grenade')
    assert.equal(molotov?.channel, 'fire')
    assert.ok((molotov?.groundFireDurationMs ?? 0) > 0)

    const stun = classifyCraftedDevice('Stun Grenade')
    assert.equal(stun?.kind, 'thrown-grenade')
    assert.ok((stun?.stunDurationMs ?? 0) >= 4500)

    const dynamite = classifyCraftedDevice('Dynamite')
    assert.equal(dynamite?.demolishesDoors, true)

    const spikeTrap = classifyCraftedDevice('Spike Trap')
    assert.equal(spikeTrap?.kind, 'mechanical-trap')
    assert.equal(spikeTrap?.baseHpDamage, 30)

    const bearTrap = classifyCraftedDevice('Bear Trap')
    assert.equal(bearTrap?.kind, 'mechanical-trap')
    assert.ok((bearTrap?.trapImmobilizeMs ?? 0) >= 5000)

    assert.equal(classifyCraftedDevice('Trap Springer')?.toolEffect, 'trap-springer')
    assert.equal(classifyCraftedDevice('Auto Skeleton Key')?.toolEffect, 'skeleton-key')
    assert.equal(classifyCraftedDevice('Flow Spektrometer')?.toolEffect, 'flow-spektrometer')
    assert.equal(classifyCraftedDevice('Animal Scent')?.toolEffect, 'animal-scent')

    const untrainedThrow = evaluateThrownDeviceAttack(molotov!, {
      distanceTiles: 16,
      strength: 10,
      dexterity: 10,
      throwingRanks: 1,
      throwingTraining: 'none',
      throwerAptitude: -30,
      roll0to99: 20,
    })
    assert.equal(untrainedThrow.inRange, false)

    const masterThrow = evaluateThrownDeviceAttack(molotov!, {
      distanceTiles: 16,
      strength: 10,
      dexterity: 10,
      throwingRanks: 5,
      throwingTraining: 'master',
      throwerAptitude: -60,
      roll0to99: 20,
    })
    assert.equal(masterThrow.inRange, true)
    assert.equal(masterThrow.hit, true)
    assert.equal(masterThrow.hitChancePct, 95)
    assert.ok(masterThrow.finalHpDamage >= 20)
  })
})
