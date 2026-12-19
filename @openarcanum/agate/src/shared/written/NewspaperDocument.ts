// SPDX-License-Identifier: GPL-3.0-or-later
export interface OriginalWrittenParagraph {
  readonly rowId: number
  readonly font: number
  readonly alignment: 'left' | 'center'
  readonly text: string
}
export interface OriginalNewspaperElement {
  readonly rowId: number
  readonly font: number
  readonly alignment: 'left' | 'center' | 'right'
  readonly x: number
  readonly y: number
  readonly text: string
}
export interface OriginalWrittenRect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}
export type OriginalNewspaperEdition = 'tarantian' | 'vendigroth'
export interface OriginalNewspaperDocument {
  readonly profile: 'original-newspaper-reading-v1'
  readonly articleId: number
  readonly edition: OriginalNewspaperEdition
  readonly elements: readonly OriginalNewspaperElement[]
  readonly headline: OriginalWrittenParagraph | null
  readonly paragraphs: readonly OriginalWrittenParagraph[]
  readonly headlineRect: OriginalWrittenRect
  readonly columns: readonly OriginalWrittenRect[]
  /** One traversal, starting at the native selected row. repeatFrom identifies
   * its cycle, or null when a missing row terminates filler. Actual
   * font measurement and remaining column space decide how much gets drawn. */
  readonly filler: Readonly<{
    count: number
    startRowId: number
    repeatFrom: number | null
    rows: readonly OriginalWrittenParagraph[]
  }>
}
