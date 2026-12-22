// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-Validated Arcanum Trap Detection, Disarming & Line-of-Sight Fog of War.
 *
 * Implements:
 *  - Passive Spot Trap perception scan (`Perception + Spot Trap ranks + training` vs. trap difficulty & distance)
 *  - Authentic Bresenham isometric tile Line-of-Sight raycast blocked by solid walls and closed doors
 *  - Dungeon / interior sight radius calculation modulated by Perception and time of day
 */

export interface TrapSpotInput {
  readonly perception: number
  readonly spotTrapRanks: number
  readonly spotTrapTraining: 'none' | 'apprentice' | 'expert' | 'master'
  readonly distanceTiles: number
  readonly trapDifficulty: number
}

export interface TrapSpotResult {
  readonly spotted: boolean
  readonly spotRadiusTiles: number
  readonly spotScore: number
}

export interface LosSightInput {
  readonly perception: number
  readonly isInteriorOrDungeon: boolean
  readonly worldHour: number
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

export function tileKey(x: number, y: number): string {
  return `${Math.round(x)},${Math.round(y)}`
}

/**
 * Evaluates Arcanum's passive Spot Trap check as the player approaches a Trap or trapped object.
 */
export function evaluateOracleTrapSpot(input: TrapSpotInput): TrapSpotResult {
  const pe = clamp(Math.trunc(input.perception), 1, 20)
  const ranks = clamp(Math.trunc(input.spotTrapRanks), 0, 20)
  const trainingBonus =
    input.spotTrapTraining === 'master'
      ? 12
      : input.spotTrapTraining === 'expert'
        ? 8
        : input.spotTrapTraining === 'apprentice'
          ? 4
          : 0
  const spotRadiusTiles = Number(clamp(3.5 + pe * 0.35 + ranks * 1.1 + trainingBonus * 0.25, 4, 14).toFixed(2))
  const spotScore = pe + ranks * 4 + trainingBonus
  const spotted = input.distanceTiles <= spotRadiusTiles && spotScore >= input.trapDifficulty
  return { spotted, spotRadiusTiles, spotScore }
}

/**
 * Computes the player's Line-of-Sight radius in tiles based on Perception,
 * dungeon/interior lighting, and time of day.
 */
export function computeOracleSightRadius(input: LosSightInput): number {
  const pe = clamp(Math.trunc(input.perception), 1, 20)
  const hour = ((Math.trunc(input.worldHour) % 24) + 24) % 24
  const isNight = hour >= 20 || hour < 6
  const base = 9 + pe * 0.65
  const envPenalty = input.isInteriorOrDungeon ? -2.0 : isNight ? -2.5 : 0
  return Number(clamp(base + envPenalty, 7, 22).toFixed(2))
}

/**
 * Fast Bresenham tile-grid Line-of-Sight raycast between `fromTile` and `toTile`.
 * Intermediate tiles (excluding start and end tiles) present in `blockingTiles` block sight.
 */
export function hasTileLineOfSight(
  fromTile: readonly [number, number],
  toTile: readonly [number, number],
  blockingTiles: ReadonlySet<string>,
): boolean {
  let x0 = Math.round(fromTile[0])
  let y0 = Math.round(fromTile[1])
  const x1 = Math.round(toTile[0])
  const y1 = Math.round(toTile[1])

  if (x0 === x1 && y0 === y1) return true

  const dx = Math.abs(x1 - x0)
  const dy = Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx - dy

  let steps = 0
  const maxSteps = dx + dy + 2
  while (steps++ < maxSteps) {
    if (x0 === x1 && y0 === y1) return true
    const e2 = 2 * err
    if (e2 > -dy) {
      err -= dy
      x0 += sx
    }
    if (e2 < dx) {
      err += dx
      y0 += sy
    }
    if (x0 === x1 && y0 === y1) return true
    if (blockingTiles.has(tileKey(x0, y0))) {
      return false
    }
  }
  return true
}
