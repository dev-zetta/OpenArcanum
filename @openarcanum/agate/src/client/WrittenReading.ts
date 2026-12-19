// SPDX-License-Identifier: GPL-3.0-or-later
import type { WrittenPresentationDocument } from '../shared/written/WrittenImage'
export interface WrittenReading {
  /** Null for a direct script presentation, which grants no item identity. */
  readonly itemId: string | null
  readonly document: WrittenPresentationDocument
  readonly page: number
  readonly pages: number
  readonly src: string
  readonly text: string
  readonly scriptEpoch: number | undefined
  readonly mapId: string
  readonly mapEpoch: number
}
