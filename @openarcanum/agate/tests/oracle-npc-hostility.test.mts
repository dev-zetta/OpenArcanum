// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const entry = path.resolve(__dirname, '../../../app/lib/gui-bridge/actions/oracle-npc-hostility.ts')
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
const { computePursuitStepTile, evaluateOracleNpcHostility } = fakeModule.exports as typeof import('../../../app/lib/gui-bridge/actions/oracle-npc-hostility')

describe('Oracle NPC Hostility, Attitude, Faction & Reputation (Arcanum 1.0.7.4)', () => {
  it('marks innately hostile predators like Ailing Wolf as hostile on sight while keeping peaceful animals calm', () => {
    const wolf = evaluateOracleNpcHostility({
      name: 'Ailing Wolf',
      reactionBase: 50,
    })
    assert.equal(wolf.hostile, true)
    assert.equal(wolf.reason, 'innate-monster')

    const sheep = evaluateOracleNpcHostility({
      name: 'Sheep',
      reactionBase: 50,
    })
    assert.equal(sheep.hostile, false)

    const dog = evaluateOracleNpcHostility({
      name: 'Worthless Mutt',
      reactionBase: 60,
    })
    assert.equal(dog.hostile, false)
  })

  it('turns neutral NPCs hostile when Beauty, Race, Alignment, and Reputation push reaction into Hate (< 20)', () => {
    const hatedVillager = evaluateOracleNpcHostility({
      name: 'Shrouded Hills Villager',
      reactionBase: 40,
      npcAlignment: 30,
      pcBeauty: 5,
      pcAlignment: -40,
      pcRace: 'half-orc',
      pcReputationDelta: -10,
    })
    assert.equal(hatedVillager.hostile, true)
    assert.equal(hatedVillager.reason, 'hate-reaction')
    assert.ok(hatedVillager.effectiveReaction < 20)

    const likedVillager = evaluateOracleNpcHostility({
      name: 'Shrouded Hills Villager',
      reactionBase: 50,
      npcAlignment: 30,
      pcBeauty: 10,
      pcWearingFormalAttire: true,
      pcAlignment: 25,
    })
    assert.equal(likedVillager.hostile, false)
    assert.ok(likedVillager.effectiveReaction >= 80)
  })

  it('alerts town guards (socialClass 5) and same-faction witnesses on assault, while respecting followers/charmed', () => {
    const guard = evaluateOracleNpcHostility({
      name: 'Tarant Guard',
      npcSocialClass: 5,
      npcOrigin: 1,
      npcFaction: 50,
      alertedOrigins: new Set(['1']),
    })
    assert.equal(guard.hostile, true)
    assert.equal(guard.reason, 'guard-witness')

    const follower = evaluateOracleNpcHostility({
      name: 'Ailing Wolf',
      isFollower: true,
      killOnSight: true,
    })
    assert.equal(follower.hostile, false)
  })

  it('computes pursuit step tiles closing distance toward the hero', () => {
    const next = computePursuitStepTile([100, 100], [106, 100], 2)
    assert.deepEqual(next, [102, 100])
    const adjacent = computePursuitStepTile([105, 100], [106, 100], 2)
    assert.deepEqual(adjacent, [105, 100])
  })
})
