// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalNewspaperDocument } from '../shared/written/NewspaperDocument'
import type { NewspaperGlyphImage } from './ClientNewspaperGlyphs'
export interface NewspaperReading {
  readonly itemId: string
  readonly document: OriginalNewspaperDocument
  readonly images: readonly NewspaperGlyphImage[]
  readonly scriptEpoch: number
  readonly mapId: string
  readonly mapEpoch: number
}
