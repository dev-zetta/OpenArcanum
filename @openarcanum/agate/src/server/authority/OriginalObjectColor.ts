// SPDX-License-Identifier: GPL-3.0-or-later
import { originalPointLightContribution } from './OriginalPointLighting'
export interface OriginalPointObjectColorHost {
  renderWord(): number
  color(): number | null
  blitFlags(): number
  objectFlags(): number
  objectType(): number
  writeAlpha(index: 0 | 1, value: number): void
  fadeMask(): number
  pointColor(): Readonly<{ rgb: number; outdoor: number }>
  forceSingleColor(): boolean
}
export interface OriginalObjectColorReading {
  readonly word: number
  readonly color: number | null
  readonly refreshed: boolean
}
const word = (n: number) => {
  if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) throw Error('Original color requires a DWORD')
  return n
}
/**442520's non-Wall/non-Portal direct-point refresh. Color145 and147 are
 * returned together; the host must publish them through one transaction. */
export function refreshOriginalPointObjectColor(h: OriginalPointObjectColorHost): OriginalObjectColorReading {
  return refreshObjectColor(h, false)
}
/**442520 +4DC210's single-color Portal branch. Its host must sample the actual
 * orientation-dependent half-tile from originalPortalLightSample. Wall
 * gradients and material-dependent alpha initialization remain separate. */
export function refreshOriginalPortalObjectColor(h: OriginalPointObjectColorHost): OriginalObjectColorReading {
  return refreshObjectColor(h, true)
}
function refreshObjectColor(h: OriginalPointObjectColorHost, portal: boolean): OriginalObjectColorReading {
  let flags = word(h.renderWord())
  const blit = word(h.blitFlags())
  if (blit & 0x70)
    return Object.freeze({ word: ((flags & 0x9ffc0073) | 0x03000000) >>> 0, color: h.color(), refreshed: false })
  const objectFlags = word(h.objectFlags())
  let type: number | undefined
  if ((flags & 0x01000000) === 0) {
    flags = (flags & 0xfffe607f) >>> 0
    type = word(h.objectType())
    if (portal ? type !== 1 : type === 0 || type === 1)
      throw Error('Wall/Portal illumination requires its actual surface owner')
    if ((flags & 0x19f80) === 0 && (objectFlags & 0x240) !== 0) {
      h.writeAlpha(0, 0x80)
      flags = (flags | word(h.fadeMask())) >>> 0
    }
    flags = (flags | 0x01000000) >>> 0
  }
  if (flags & 0x02000000) return Object.freeze({ word: flags, color: h.color(), refreshed: false })
  type ??= word(h.objectType())
  if (portal ? type !== 1 : type === 0 || type === 1)
    throw Error('Wall/Portal illumination requires its actual surface owner')
  if (type > 17) throw Error('Unknown original object type for illumination')
  flags = (flags & 0x9ffd9ff3) >>> 0
  const sample = h.pointColor()
  let color = word(sample.rgb)
  if (color > 0xffffff || word(sample.outdoor) > 0xffffff) throw Error('Original point color requires RGB24')
  //4DC210 compares its result with OUTDOOR ambient, even for indoor objects.
  if (color !== sample.outdoor || h.forceSingleColor()) flags = (flags | 0x20000000) >>> 0
  if (objectFlags & 0x10000000) color = originalPointLightContribution(0, color, 0x0080ff, false)
  else if (objectFlags & 0x20000000) color = originalPointLightContribution(0, color, 0x00ff00, false)
  return Object.freeze({ word: (flags | 0x02000000) >>> 0, color, refreshed: true })
}

/**4DCE10 scalar sum of52C9B0 channel tables for canonical RGB24.
 * Preserve division/multiplication/truncation per channel. The byte-exact
 * original builder+ftol under Wine matches all768 entries at x87 PC53/64. */
export function originalObjectBrightness24(color: number): number {
  if (!Number.isInteger(color) || color < 0 || color > 0xffffff) throw Error('Original brightness requires RGB24')
  return (
    Math.trunc(((color >>> 16) / 255) * 76.5) +
    Math.trunc((((color >>> 8) & 255) / 255) * 150.45) +
    Math.trunc(((color & 255) / 255) * 28.05)
  )
}
