// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const entry = path.resolve(__dirname, '../src/shared/character/ExperienceLevelTable.ts')
const bundled = buildSync({
  entryPoints: [entry],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
})
const modExports: Record<string, unknown> = {}
const fn = new Function('exports', 'module', bundled.outputFiles[0]!.text)
const fakeModule = { exports: modExports }
fn(modExports, fakeModule)
const {
  advanceActorExperience,
  computeArcanumLevelForXp,
  evaluateSkillRankPrerequisite,
  getArcanumLevelXpThreshold,
  getGoverningAttributeForSkill,
  getRequiredAttributeForSkillRank,
} = fakeModule.exports as typeof import('../src/shared/character/ExperienceLevelTable')

describe('Oracle Leveling Curve (xp_level.mes) & Skill Governing Attribute Gates (0x4C5F70)', () => {
  it('matches retail ExperienceLevel.json XP thresholds (Lv2=2100, Lv5=11400, Lv10=38300, Lv50=1300000)', () => {
    assert.equal(getArcanumLevelXpThreshold(1), 0)
    assert.equal(getArcanumLevelXpThreshold(2), 2100)
    assert.equal(getArcanumLevelXpThreshold(3), 4600)
    assert.equal(getArcanumLevelXpThreshold(5), 11400)
    assert.equal(getArcanumLevelXpThreshold(6), 15500)
    assert.equal(getArcanumLevelXpThreshold(10), 38300)
    assert.equal(getArcanumLevelXpThreshold(50), 1300000)

    // 15,000 XP must yield Level 5 (not Level 16 from linear 1000*lv!)
    assert.equal(computeArcanumLevelForXp(15000), 5)
    assert.equal(computeArcanumLevelForXp(15500), 6)
  })

  it('awards 1 CP per level (+2 CP on 5th levels) and scales HP/FT on level-up', () => {
    const actor = {
      level: 1,
      experiencePoints: 0,
      unspentPoints: 5,
      hitPoints: 24,
      maxHitPoints: 24,
      fatiguePoints: 30,
      maxFatigue: 30,
      attributes: { strength: 8, constitution: 8, dexterity: 10, willpower: 8 },
    }
    const res = advanceActorExperience(actor, 15000)
    assert.equal(res.newLevel, 5)
    assert.equal(res.levelsGained, 4)
    assert.equal(res.pointsAwarded, 5) // Lv2(+1), Lv3(+1), Lv4(+1), Lv5(+2)
    assert.equal(actor.unspentPoints, 10)
    assert.ok(actor.maxHitPoints > 24)
  })

  it('enforces 0x4C5F70 governing attribute gates [6, 9, 12, 15, 18] across all 16 skills', () => {
    assert.equal(getRequiredAttributeForSkillRank(1), 6)
    assert.equal(getRequiredAttributeForSkillRank(2), 9)
    assert.equal(getRequiredAttributeForSkillRank(3), 12)
    assert.equal(getRequiredAttributeForSkillRank(4), 15)
    assert.equal(getRequiredAttributeForSkillRank(5), 18)

    assert.equal(getGoverningAttributeForSkill('prowling'), 'perception')
    assert.equal(getGoverningAttributeForSkill('haggle'), 'willpower')
    assert.equal(getGoverningAttributeForSkill('persuasion'), 'charisma')
    assert.equal(getGoverningAttributeForSkill('pick-locks'), 'dexterity')

    const blocked = evaluateSkillRankPrerequisite('melee', 3, { dexterity: 10 })
    assert.equal(blocked.allowed, false)
    assert.equal(blocked.requiredStat, 12)

    const allowed = evaluateSkillRankPrerequisite('melee', 3, { dexterity: 12 })
    assert.equal(allowed.allowed, true)
  })
})
