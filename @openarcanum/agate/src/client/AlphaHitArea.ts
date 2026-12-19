import { Texture, type Sprite } from 'pixi.js'
import { sourcePixels, texturePixel } from './TexturePixels'

export function createAlphaHitArea(sprite: Sprite) {
  return {
    contains(x: number, y: number) {
      const { texture, anchor } = sprite
      // A newly attached world sprite has no decoded ART yet.
      if (texture === Texture.EMPTY) return false
      if (texture.rotate) throw new Error('Rotated atlas pixel sampling is unsupported')
      const tx = x + anchor.x * texture.orig.width,
        ty = y + anchor.y * texture.orig.height
      const px = Math.floor(tx - (texture.trim?.x || 0)),
        py = Math.floor(ty - (texture.trim?.y || 0))
      // EventBoundary uses hitArea as an early prune, even for distant sprites.
      // Reject outside the same trimmed frame before copying decoded pixels.
      if (px < 0 || py < 0 || px >= texture.frame.width || py >= texture.frame.height) return false
      const pixel = texturePixel(texture, sourcePixels(texture.source), tx, ty)
      return !!pixel && pixel[3] !== 0
    },
  }
}
