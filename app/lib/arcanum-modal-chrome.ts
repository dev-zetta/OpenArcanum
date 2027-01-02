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

function sliceBrassFiligreeToDataUrl(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  mirrorX = false,
): string | null {
  if (typeof document === 'undefined' || img.naturalWidth < sx + sw || img.naturalHeight < sy + sh) {
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = sw
  canvas.height = sh
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingEnabled = false
  if (mirrorX) {
    ctx.save()
    ctx.translate(sw, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh)
    ctx.restore()
  } else {
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh)
  }

  try {
    const imgData = ctx.getImageData(0, 0, sw, sh)
    const d = imgData.data
    const isBrass = new Uint8Array(sw * sh)

    // Pass 1: classify warm golden-brass filigree pixels vs dark wood grain background.
    // Brass in MPCreateChatRoomBackground has strong yellow chroma (R-B >= 42, G-B >= 22)
    // or bright specular brass highlights (R >= 135, G >= 105, R-B >= 30).
    for (let i = 0; i < sw * sh; i++) {
      const o = i * 4
      const r = d[o] ?? 0
      const g = d[o + 1] ?? 0
      const b = d[o + 2] ?? 0
      const rb = r - b
      const gb = g - b
      if ((rb >= 42 && gb >= 22 && r >= 68) || (r >= 135 && g >= 105 && rb >= 30)) {
        isBrass[i] = 1
      }
    }

    // Pass 2: preserve crisp dark bevel/shadow pixels immediately adjacent (1-2px) to brass
    // while keying out the surrounding opaque wood rectangle to transparent alpha.
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const idx = y * sw + x
        const o = idx * 4
        if (isBrass[idx]) {
          d[o + 3] = 255
          continue
        }
        let near1 = false
        let near2 = false
        for (let dy = -2; dy <= 2 && !near1; dy++) {
          const ny = y + dy
          if (ny < 0 || ny >= sh) continue
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx
            if (nx < 0 || nx >= sw) continue
            if (isBrass[ny * sw + nx]) {
              if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
                near1 = true
                break
              }
              near2 = true
            }
          }
        }
        if (near1) {
          // Dark engraved bevel/edge pixel right beside brass
          const lum = ((d[o] ?? 0) + (d[o + 1] ?? 0) + (d[o + 2] ?? 0)) / 3
          d[o] = Math.round((d[o] ?? 0) * 0.45)
          d[o + 1] = Math.round((d[o + 1] ?? 0) * 0.45)
          d[o + 2] = Math.round((d[o + 2] ?? 0) * 0.45)
          d[o + 3] = lum < 55 ? 210 : 140
        } else if (near2) {
          d[o] = 10
          d[o + 1] = 8
          d[o + 2] = 6
          d[o + 3] = 72
        } else {
          d[o + 3] = 0
        }
      }
    }

    ctx.putImageData(imgData, 0, 0)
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
      // Transparent-keyed Art Nouveau brass filigree corners from mpcreatechatroombackground.png (286x394).
      // Mirror the left corners horizontally for the right corners so all four corners align symmetrically.
      const h = createRoom.naturalHeight
      const ul = sliceBrassFiligreeToDataUrl(createRoom, 3, 11, 38, 46, false)
      const ur = sliceBrassFiligreeToDataUrl(createRoom, 3, 11, 38, 46, true)
      const ll = sliceBrassFiligreeToDataUrl(createRoom, 8, h - 64, 34, 36, false)
      const lr = sliceBrassFiligreeToDataUrl(createRoom, 8, h - 64, 34, 36, true)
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
