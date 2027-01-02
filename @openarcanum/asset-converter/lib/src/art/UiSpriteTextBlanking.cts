// SPDX-License-Identifier: GPL-3.0-or-later

export const UI_SPRITE_TEXT_BLANKING_VERSION = 1

export interface UiSpriteBlankRect {
  readonly label: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  /** Clean background swatch on the same frame used to clone-stamp over the text. */
  readonly srcX: number
  readonly srcY: number
  readonly srcWidth: number
  readonly srcHeight: number
}

export interface UiSpriteBlankingRecipe {
  readonly spriteKey: string
  /** Empty / omitted applies to all frames of the sprite. */
  readonly frames?: readonly number[]
  readonly rects: readonly UiSpriteBlankRect[]
}

/**
 * Declarative pixel-blanking recipes for retail UI sprites that have English
 * text baked into their artwork. Applied once during asset conversion so the
 * runtime loads clean, textless textures with zero runtime patching overhead.
 *
 * Visual audit of all 188 active OpenArcanum GUI sprites confirmed that
 * `charmaint` (800x400) is the only required panel with baked English labels
 * (the 8 carved attribute abbreviations ST/CN/DX/BE/IN/WP/PE/CH and the E&G
 * alignment dial inscription).
 */
export const UI_SPRITE_TEXT_BLANKING_RECIPES: Readonly<Record<string, UiSpriteBlankingRecipe>> = {
  charmaint: {
    spriteKey: 'charmaint',
    frames: [0],
    rects: [
      // Left attribute column (ST, CN, DX, BE) on horizontal wood grain
      { label: 'ST', x: 124, y: 112, width: 42, height: 26, srcX: 124, srcY: 139, srcWidth: 42, srcHeight: 12 },
      { label: 'CN', x: 124, y: 152, width: 42, height: 30, srcX: 124, srcY: 139, srcWidth: 42, srcHeight: 12 },
      { label: 'DX', x: 124, y: 193, width: 42, height: 26, srcX: 124, srcY: 220, srcWidth: 42, srcHeight: 12 },
      { label: 'BE', x: 124, y: 233, width: 42, height: 26, srcX: 124, srcY: 220, srcWidth: 42, srcHeight: 12 },
      // Right attribute column (IN, WP, PE, CH) on horizontal wood grain
      { label: 'IN', x: 261, y: 112, width: 46, height: 28, srcX: 261, srcY: 141, srcWidth: 46, srcHeight: 10 },
      { label: 'WP', x: 261, y: 152, width: 46, height: 28, srcX: 261, srcY: 141, srcWidth: 46, srcHeight: 10 },
      { label: 'PE', x: 261, y: 193, width: 46, height: 26, srcX: 261, srcY: 220, srcWidth: 46, srcHeight: 12 },
      { label: 'CH', x: 261, y: 233, width: 46, height: 26, srcX: 261, srcY: 220, srcWidth: 46, srcHeight: 12 },
      // Brass alignment dial inscription ("E&G") between filigree flourishes
      { label: 'E&G', x: 44, y: 151, width: 26, height: 12, srcX: 54, srcY: 163, srcWidth: 12, srcHeight: 4 },
    ],
  },
}

function mirrorIndex(offset: number, span: number): number {
  if (span <= 1) return 0
  const period = span * 2 - 2
  const mod = ((offset % period) + period) % period
  return mod < span ? mod : period - mod
}

/**
 * Applies a blanking recipe in-place to an 8-bit palette-indexed frame buffer
 * using mirrored clone-stamping from clean background swatches on the same
 * sprite. Returns true if the buffer was modified.
 */
export function applyUiSpriteTextBlanking(
  spriteKey: string,
  frameIndex: number,
  pixels: Uint8Array,
  width: number,
  height: number,
): boolean {
  const recipe = UI_SPRITE_TEXT_BLANKING_RECIPES[spriteKey.trim().toLowerCase()]
  if (!recipe) return false
  if (recipe.frames && recipe.frames.length > 0 && !recipe.frames.includes(frameIndex)) {
    return false
  }
  if (width <= 0 || height <= 0 || pixels.length < width * height) return false

  // Snapshot source pixels first so overlapping swatches/targets remain deterministic.
  const source = Uint8Array.from(pixels)
  let modified = false

  for (const rect of recipe.rects) {
    if (rect.srcWidth <= 0 || rect.srcHeight <= 0) continue
    const x0 = Math.max(0, rect.x)
    const y0 = Math.max(0, rect.y)
    const x1 = Math.min(width, rect.x + rect.width)
    const y1 = Math.min(height, rect.y + rect.height)
    const sx0 = Math.max(0, Math.min(width - 1, rect.srcX))
    const sy0 = Math.max(0, Math.min(height - 1, rect.srcY))
    const sw = Math.max(1, Math.min(rect.srcWidth, width - sx0))
    const sh = Math.max(1, Math.min(rect.srcHeight, height - sy0))

    for (let dy = y0; dy < y1; dy++) {
      const sy = sy0 + mirrorIndex(dy - y0, sh)
      const dstRow = dy * width
      const srcRow = sy * width
      for (let dx = x0; dx < x1; dx++) {
        const sx = sx0 + mirrorIndex(dx - x0, sw)
        pixels[dstRow + dx] = source[srcRow + sx]!
      }
    }
    modified = true
  }

  return modified
}
