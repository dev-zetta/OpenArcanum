// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { buildSync } from 'esbuild'
import {
  computeOracleBuffStatBonus,
  computeOracleSpellDamage,
  computeOracleSpellHeal,
  extractSpellQueryFromScrollLabel,
} from '../../../app/lib/gui-bridge/actions/oracle-magick-rules.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)

function loadMagickMatrix() {
  const out = buildSync({
    entryPoints: [path.resolve(__dirname, '../src/shared/magic/MagickCollegesMatrix.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const mod = { exports: {} as Record<string, unknown> }
  const fn = new Function('require', 'module', 'exports', out.outputFiles[0]!.text)
  fn(require, mod, mod.exports)
  return mod.exports as {
    default: new () => {
      learnSpell: (actorId: string, spellId: number, wp: number) => void
      isCollegeMastered: (actorId: string, college: string) => boolean
      maintainedSpells: (actorId: string) => readonly { upkeepPerTick: number }[]
      castSpell: (req: Record<string, unknown>) => {
        succeeded: boolean
        fatigueSpent: number
        scrollConsumed: boolean
      }
    }
    ALL_COLLEGE_SPELLS: readonly { spellId: number; name: string; college: string }[]
  }
}

describe('Oracle Magic & Spells Parity (Arcanum 1.0.7.4)', () => {
  it('halves fatigue cost and upkeep when all 5 spells in a college are mastered', () => {
    const { default: MagickCastingEngine, ALL_COLLEGE_SPELLS } = loadMagickMatrix()
    const engine = new MagickCastingEngine()
    const fireSpells = ALL_COLLEGE_SPELLS.filter(s => s.college === 'fire')
    assert.equal(fireSpells.length, 5)

    for (let i = 0; i < 4; i++) {
      engine.learnSpell('hero', fireSpells[i]!.spellId, 18)
    }
    assert.equal(engine.isCollegeMastered('hero', 'fire'), false)

    const preMaster = engine.castSpell({
      casterActorId: 'hero',
      spellId: fireSpells[2]!.spellId, // Fireflash (25 fatigue)
      targetId: 'wolf',
      casterFatigue: 50,
      casterIntelligence: 12,
      casterAptitude: 50,
      roll0to99: 50,
    })
    assert.equal(preMaster.fatigueSpent, 25)

    // Learn tier 5 -> Fire College Mastered!
    engine.learnSpell('hero', fireSpells[4]!.spellId, 18)
    assert.equal(engine.isCollegeMastered('hero', 'fire'), true)

    const postMaster = engine.castSpell({
      casterActorId: 'hero',
      spellId: fireSpells[2]!.spellId, // Fireflash -> 12 fatigue
      targetId: 'wolf',
      casterFatigue: 50,
      casterIntelligence: 12,
      casterAptitude: 50,
      roll0to99: 50,
    })
    assert.equal(postMaster.fatigueSpent, 12)

    // Maintained spell upkeep also halved (Body of Fire: 25 -> 12 cast, 3 -> 1 upkeep)
    const bodyCast = engine.castSpell({
      casterActorId: 'hero',
      spellId: fireSpells[3]!.spellId,
      targetId: 'hero',
      casterFatigue: 50,
      casterIntelligence: 12,
      casterAptitude: 50,
      roll0to99: 50,
    })
    assert.equal(bodyCast.fatigueSpent, 12)
    assert.equal(engine.maintainedSpells('hero')[0]?.upkeepPerTick, 1)
  })

  it('supports 0-fatigue Scroll casting without knowing the spell', () => {
    const { default: MagickCastingEngine, ALL_COLLEGE_SPELLS } = loadMagickMatrix()
    const engine = new MagickCastingEngine()
    const harm = ALL_COLLEGE_SPELLS.find(s => s.name === 'Harm')!
    const res = engine.castSpell({
      casterActorId: 'novice',
      spellId: harm.spellId,
      targetId: 'wolf',
      casterFatigue: 20,
      casterIntelligence: 8,
      casterAptitude: 0,
      roll0to99: 50,
      viaScroll: true,
    })
    assert.equal(res.succeeded, true)
    assert.equal(res.fatigueSpent, 0)
    assert.equal(res.scrollConsumed, true)
    assert.equal(extractSpellQueryFromScrollLabel('Scroll of Harm'), 'Harm')
    assert.equal(extractSpellQueryFromScrollLabel('Resurrect Scroll'), 'Resurrect')
    assert.equal(extractSpellQueryFromScrollLabel('Blank Scroll'), null)
  })

  it('scales spell damage, healing, tech healing resistance, and stat buffs with Magickal Aptitude', () => {
    assert.equal(computeOracleSpellDamage({ baseDamage: 12, casterAptitude: 0 }), 12)
    assert.equal(computeOracleSpellDamage({ baseDamage: 12, casterAptitude: 100 }), 30)
    assert.equal(computeOracleSpellDamage({ baseDamage: 12, casterAptitude: 100, targetMagickResistance: 50 }), 15)

    assert.equal(computeOracleSpellHeal({ baseHeal: 12, casterAptitude: 0, targetAptitude: 0 }), 12)
    assert.equal(computeOracleSpellHeal({ baseHeal: 12, casterAptitude: 100, targetAptitude: 0 }), 30)
    assert.equal(computeOracleSpellHeal({ baseHeal: 12, casterAptitude: 100, targetAptitude: -100 }), 3)

    assert.equal(computeOracleBuffStatBonus(0), 4)
    assert.equal(computeOracleBuffStatBonus(50), 6)
    assert.equal(computeOracleBuffStatBonus(100), 8)
  })
})
