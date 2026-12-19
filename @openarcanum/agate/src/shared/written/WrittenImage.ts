// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { writtenData as data, writtenInteger as integer, writtenCheck as check } from './WrittenData'
import { readPrivateWrittenDocument } from './ReadWrittenDocument'
import type { OriginalWrittenDocument } from './WrittenDocument'

/** Native mode4 draws an interface bitmap, without a MES text lookup. */
export interface OriginalWrittenImage {
  readonly profile: 'original-written-image-v1'
  readonly kind: 'image'
  readonly imageId: number
}
export type WrittenPresentationDocument = OriginalWrittenDocument | OriginalWrittenImage
export function readWrittenPresentationDocument(value: unknown): WrittenPresentationDocument {
  check(value && typeof value === 'object' && !types.isProxy(value), 'own written presentation DATA required')
  if (Object.getOwnPropertyDescriptor(value, 'profile')?.value !== 'original-written-image-v1')
    return readPrivateWrittenDocument(value)
  const d = data(value, ['profile', 'kind', 'imageId'])
  check(d.kind === 'image', 'written image kind differs')
  return Object.freeze({ profile: 'original-written-image-v1', kind: 'image', imageId: integer(d.imageId, 0, 8191) })
}
