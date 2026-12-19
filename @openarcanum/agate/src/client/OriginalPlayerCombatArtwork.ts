// SPDX-License-Identifier: GPL-3.0-or-later
import Sprite from './Sprite'
import { snapshotVisual } from './SpriteVisual'

const directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'] as const

/** Materialize ordinary assets before starting the renderer. This does not
 * change the shown sprite, invent a future pose or grant a combat capability.
 * Only the declared unarmed Source player profile calls this warm-up. */
export async function warmOriginalPlayerCombatClips(
  sprite: Sprite,
  visual: Record<string, unknown>,
  stillCurrent: () => boolean,
): Promise<boolean> {
  const source = snapshotVisual(visual),
    identity = JSON.stringify(source),
    scene = sprite.scene,
    loader = sprite.assetLoader
  if (source.type !== 'Critter' || source.resourcePath !== undefined)
    throw new Error('Source player combat requires dynamic Critter artwork')
  const current = (): boolean =>
    stillCurrent() &&
    !sprite.iso.destroyed &&
    sprite.scene === scene &&
    sprite.assetLoader === loader &&
    JSON.stringify(snapshotVisual(visual)) === identity
  if (!current()) return false
  const warm = new Sprite(scene)
  try {
    // One clip at a time; this adds no map-wide or per-atlas concurrency.
    for (const animation of ['Stand', 'Attack', 'AttackLow']) {
      if (!current()) return false
      await warm.load({ ...source, weapon: 'Default', animation, frame: 0 }, 0, current)
      if (!current() || !warm.artworkReady) return false
      if (
        Object.keys(warm.stages).length !== 8 ||
        directions.some(direction => warm.stages[direction]?.spritesheet?.totalFrames !== warm.totalFrames)
      )
        throw new Error('Source player combat requires complete eight-direction clips')
    }
    return current()
  } finally {
    if (!warm.iso.destroyed) warm.iso.destroy({ children: true })
  }
}
