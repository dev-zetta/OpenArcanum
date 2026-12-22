// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  computeOracleSightRadius,
  evaluateOracleTrapSpot,
  hasTileLineOfSight,
  tileKey,
} from '../../../app/lib/gui-bridge/actions/oracle-trap-los.ts'

describe('Oracle Trap Detection, Disarming & Line-of-Sight Fog of War', () => {
  it('evaluates passive Spot Trap detection from Perception, ranks, training, and distance', () => {
    const unskilled = evaluateOracleTrapSpot({
      perception: 8,
      spotTrapRanks: 0,
      spotTrapTraining: 'none',
      distanceTiles: 4,
      trapDifficulty: 12,
    })
    assert.equal(unskilled.spotted, false)

    const skilled = evaluateOracleTrapSpot({
      perception: 10,
      spotTrapRanks: 2,
      spotTrapTraining: 'apprentice',
      distanceTiles: 6,
      trapDifficulty: 15,
    })
    assert.equal(skilled.spotted, true)
    assert.ok(skilled.spotRadiusTiles >= 7)
  })

  it('computes shorter sight radius in dungeons and at night than overland daylight', () => {
    const dayOverland = computeOracleSightRadius({ perception: 10, isInteriorOrDungeon: false, worldHour: 12 })
    const nightOverland = computeOracleSightRadius({ perception: 10, isInteriorOrDungeon: false, worldHour: 23 })
    const dungeon = computeOracleSightRadius({ perception: 10, isInteriorOrDungeon: true, worldHour: 12 })
    assert.ok(dayOverland > dungeon)
    assert.ok(dayOverland > nightOverland)
  })

  it('blocks Line-of-Sight through walls/closed doors and restores LoS when cleared', () => {
    const walls = new Set<string>([tileKey(5, 0), tileKey(5, 1), tileKey(5, -1)])
    assert.equal(hasTileLineOfSight([0, 0], [10, 0], walls), false)
    assert.equal(hasTileLineOfSight([0, 0], [4, 0], walls), true)

    // Opening the door at (5,0) restores Line of Sight
    walls.delete(tileKey(5, 0))
    assert.equal(hasTileLineOfSight([0, 0], [10, 0], walls), true)
  })
})
