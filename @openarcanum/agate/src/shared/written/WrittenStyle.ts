// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalWrittenRect } from './NewspaperDocument'

const rect = (x: number, y: number, width: number, height: number): OriginalWrittenRect =>
  Object.freeze({ x, y, width, height })
/** Original800-wide window coordinates. The668x400 background starts at132,0. */
export const WRITTEN_BITMAP = Object.freeze({ width: 668, height: 400, x: 132, y: 0 })
export const WRITTEN_COLUMNS = Object.freeze({
  book: Object.freeze([rect(227, 57, 200, 290), rect(476, 57, 200, 290)]),
  note: Object.freeze([rect(349, 49, 215, 300)]),
  telegram: Object.freeze([rect(327, 126, 250, 240)]),
  plaque: Object.freeze([rect(269, 40, 428, 327)]),
})
export const WRITTEN_BACKGROUNDS = Object.freeze({ book: 477, note: 489, telegram: 491, plaque: 633 })
export const WRITTEN_TELEGRAM_FOOTER = rect(335, 90, 234, 20)
export const WRITTEN_TELEGRAM_ELEMENTS = Object.freeze([
  [481, 1000, 342, 35, 1],
  [481, 1001, 342, 41, 1],
  [481, 1002, 321, 50, 0],
  [481, 1003, 321, 59, 0],
  [481, 1004, 321, 68, 0],
  [479, 1005, 450, 36, 1],
  [479, 1006, 450, 61, 1],
  [481, 1007, 558, 35, 1],
  [481, 1008, 539, 50, 0],
  [481, 1009, 539, 60, 0],
  [481, 1010, 539, 69, 0],
] as const)
