// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalNewspaperElement, OriginalWrittenParagraph, OriginalWrittenRect } from './NewspaperDocument'

export type OriginalWrittenTextKind = 'book' | 'note' | 'telegram' | 'plaque'
export type OriginalWrittenTextSubtype = 0 | 1 | 3 | 6
/** Read-only original content. This grants no inventory, Use, quest or UI authority. */
export interface OriginalWrittenDocument {
  readonly profile: 'original-written-reading-v1'
  readonly kind: OriginalWrittenTextKind
  readonly subtype: OriginalWrittenTextSubtype
  readonly startLine: number
  readonly background: number
  readonly paragraphs: readonly OriginalWrittenParagraph[]
  readonly separator: string
  readonly columns: readonly OriginalWrittenRect[]
  readonly elements: readonly OriginalNewspaperElement[]
  readonly footer: Readonly<{ paragraph: OriginalWrittenParagraph; rect: OriginalWrittenRect }> | null
}

export const ORIGINAL_WRITTEN_SUBTYPES: Readonly<Record<OriginalWrittenTextKind, OriginalWrittenTextSubtype>> =
  Object.freeze({ book: 0, note: 1, telegram: 3, plaque: 6 })
