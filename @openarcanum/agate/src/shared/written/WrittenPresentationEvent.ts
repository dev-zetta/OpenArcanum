// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { AUTHORITY_PROTOCOL_VERSION, type AuthorityProtocolVersion } from '../AuthorityProtocol'
import { writtenData as data, writtenInteger as integer, writtenCheck as check } from './WrittenData'
import { readWrittenPresentationDocument, type WrittenPresentationDocument } from './WrittenImage'

interface PresentationHeader {
  readonly version: AuthorityProtocolVersion
  readonly epoch: number
  readonly sequence: number
  readonly revision: number
}
export interface AuthorityMessagePresentation extends PresentationHeader {
  readonly type: 'message'
  readonly text: string
  readonly targetId?: string
}
export interface AuthorityWrittenPresentation extends PresentationHeader {
  readonly type: 'written'
  readonly targetId: string
  readonly mapId: string
  readonly mapEpoch: number
  readonly assetsIdentity: string
  readonly document: WrittenPresentationDocument
}
export type AuthorityPresentation = AuthorityMessagePresentation | AuthorityWrittenPresentation
const id = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= 1024 && !/[\x00-\x1f\x7f]/.test(v)
/** Capture detached private DATA before queueing an event for a future revision. */
export function readAuthorityPresentation(value: unknown): AuthorityPresentation {
  try {
    check(value && typeof value === 'object' && !types.isProxy(value), 'presentation DATA required')
    const type = Object.getOwnPropertyDescriptor(value, 'type')?.value
    const fields =
      type === 'written'
        ? ['targetId', 'mapId', 'mapEpoch', 'assetsIdentity', 'document']
        : ['text', ...(Object.hasOwn(value, 'targetId') ? ['targetId'] : [])]
    const d = data(value, ['version', 'epoch', 'sequence', 'revision', 'type', ...fields])
    check(d.version === AUTHORITY_PROTOCOL_VERSION, 'presentation protocol differs')
    const header = {
      version: AUTHORITY_PROTOCOL_VERSION,
      epoch: integer(d.epoch, 1, Number.MAX_SAFE_INTEGER),
      sequence: integer(d.sequence, 1, Number.MAX_SAFE_INTEGER),
      revision: integer(d.revision, 0, Number.MAX_SAFE_INTEGER),
    }
    if (type === 'written') {
      check(
        id(d.targetId) &&
          id(d.mapId) &&
          typeof d.assetsIdentity === 'string' &&
          /^[a-f0-9]{64}$/.test(d.assetsIdentity),
        'written recipient, map or art identity differs',
      )
      return Object.freeze({
        ...header,
        type,
        targetId: d.targetId,
        mapId: d.mapId,
        mapEpoch: integer(d.mapEpoch, 1, Number.MAX_SAFE_INTEGER),
        assetsIdentity: d.assetsIdentity,
        document: readWrittenPresentationDocument(d.document),
      })
    }
    check(
      type === 'message' &&
        typeof d.text === 'string' &&
        d.text.trim().length > 0 &&
        d.text.length <= 4096 &&
        !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(d.text),
      'presentation message differs',
    )
    if (Object.hasOwn(d, 'targetId')) check(id(d.targetId), 'presentation recipient differs')
    return Object.freeze({
      ...header,
      type,
      text: d.text,
      ...(typeof d.targetId === 'string' ? { targetId: d.targetId } : {}),
    })
  } catch (error) {
    throw new Error('Invalid authoritative script presentation', { cause: error })
  }
}
