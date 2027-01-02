// SPDX-License-Identifier: GPL-3.0-or-later
import { preloadImageUrl } from './ui-sprite-cache'

let chromeInitialized = false
let chromePromise: Promise<void> | null = null

function sliceToDataUrl(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  outW = sw,
  outH = sh,
): string | null {
  if (typeof document === 'undefined' || img.naturalWidth < sx + sw || img.naturalHeight < sy + sh) {
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH)
  try {
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

/**
 * Builds a seamless 2x2 mirrored torus wood-plank tile from a clean pure-wood region
 * of `mpoptionsbackground.png` (zero medallions or recessed slots) so modal interiors
 * display authentic Arcanum dark carved wood grain with zero hard seams.
 */
function buildSeamlessWoodTile(img: HTMLImageElement): string | null {
  const sx = 36
  const sy = 176
  const sw = 240
  const sh = 64
  if (typeof document === 'undefined' || img.naturalWidth < sx + sw || img.naturalHeight < sy + sh) {
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = sw * 2
  canvas.height = sh * 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingEnabled = false

  // Top-left (original)
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh)
  // Top-right (horizontally mirrored)
  ctx.save()
  ctx.translate(sw * 2, 0)
  ctx.scale(-1, 1)
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh)
  ctx.restore()
  // Bottom-left (vertically mirrored)
  ctx.save()
  ctx.translate(0, sh * 2)
  ctx.scale(1, -1)
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh)
  ctx.restore()
  // Bottom-right (both axes mirrored)
  ctx.save()
  ctx.translate(sw * 2, sh * 2)
  ctx.scale(-1, -1)
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh)
  ctx.restore()

  try {
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

/**
 * Publishes authentic Arcanum bitmap modal chrome slices onto `:root` CSS custom properties
 * using offscreen canvas synthesis (zero extra DOM `<canvas>` elements).
 */
export function ensureArcanumModalChrome(): Promise<void> {
  if (chromeInitialized || typeof document === 'undefined') return Promise.resolve()
  if (chromePromise) return chromePromise

  chromePromise = (async () => {
    const root = document.documentElement
    const [woodSource, createRoom, topBar] = await Promise.all([
      preloadImageUrl('asset://gui/sprites/mpoptionsbackground.png', true),
      preloadImageUrl('asset://gui/sprites/mpcreatechatroombackground.png', true),
      preloadImageUrl('asset://gui/sprites/charcreatetopbar.png', true),
    ])

    if (woodSource) {
      const woodUrl = buildSeamlessWoodTile(woodSource)
      if (woodUrl) {
        root.style.setProperty('--oa-arcanum-wood-tile', `url("${woodUrl}")`)
      }
    }

    if (topBar) {
      // Riveted hammered iron band from the left wing of charcreatetopbar.png (800x41)
      const ironUrl = sliceToDataUrl(topBar, 0, 0, 224, 38)
      if (ironUrl) {
        root.style.setProperty('--oa-arcanum-iron-rail', `url("${ironUrl}")`)
      }
    }

    if (createRoom) {
      // Crisp Art Nouveau brass filigree corners from mpcreatechatroombackground.png (286x394)
      const w = createRoom.naturalWidth
      const h = createRoom.naturalHeight
      const cw = 36
      const ch = 40
      const ul = sliceToDataUrl(createRoom, 2, 10, cw, ch)
      const ur = sliceToDataUrl(createRoom, w - cw - 2, 10, cw, ch)
      const ll = sliceToDataUrl(createRoom, 2, h - ch - 28, cw, ch)
      const lr = sliceToDataUrl(createRoom, w - cw - 2, h - ch - 28, cw, ch)
      if (ul) root.style.setProperty('--oa-arcanum-corner-ul', `url("${ul}")`)
      if (ur) root.style.setProperty('--oa-arcanum-corner-ur', `url("${ur}")`)
      if (ll) root.style.setProperty('--oa-arcanum-corner-ll', `url("${ll}")`)
      if (lr) root.style.setProperty('--oa-arcanum-corner-lr', `url("${lr}")`)
    }

    chromeInitialized = true
  })().catch(() => {
    chromePromise = null
  })

  return chromePromise
}
