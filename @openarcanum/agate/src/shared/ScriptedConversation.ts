// SPDX-License-Identifier: GPL-3.0-or-later
import { AUTHORITY_PROTOCOL_VERSION } from './AuthorityProtocol'

/** Owner-only transient page. It never belongs to a public World snapshot. */
export interface ScriptedConversationEvent {
  version: typeof AUTHORITY_PROTOCOL_VERSION
  connectionId: string
  sequence: number
  actorId: string
  mapId: string
  mapEpoch?: number
  scriptEpoch: number
  revision: number
  result: Record<string, unknown> & { kind: 'conversation'; targetId: string; closed: boolean }
}
export function readScriptedConversationEvent(value: unknown): ScriptedConversationEvent {
  const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
  const text = (v: unknown, max: number): v is string =>
    typeof v === 'string' && v.length > 0 && v.length <= max && !/[\x00-\x1f\x7f]/.test(v)
  const integer = (v: unknown, min: number) => typeof v === 'number' && Number.isSafeInteger(v) && v >= min
  if (
    !record(value) ||
    Object.keys(value).some(
      k =>
        ![
          'version',
          'connectionId',
          'sequence',
          'actorId',
          'mapId',
          'mapEpoch',
          'scriptEpoch',
          'revision',
          'result',
        ].includes(k),
    ) ||
    value.version !== AUTHORITY_PROTOCOL_VERSION ||
    typeof value.connectionId !== 'string' ||
    !/^[a-f0-9]{32}$/.test(value.connectionId) ||
    !integer(value.sequence, 1) ||
    !text(value.actorId, 128) ||
    !text(value.mapId, 1024) ||
    (value.mapEpoch !== undefined && !integer(value.mapEpoch, 1)) ||
    !integer(value.scriptEpoch, 1) ||
    !integer(value.revision, 0) ||
    !record(value.result) ||
    value.result.kind !== 'conversation' ||
    !text(value.result.targetId, 1024) ||
    typeof value.result.closed !== 'boolean' ||
    JSON.stringify(value).length > 65536
  )
    throw Error('Invalid private scripted conversation')
  if (
    value.result.sourceReplyRevalidation !== undefined &&
    (value.result.sourceReplyRevalidation !== true || value.result.closed)
  )
    throw Error('Invalid source reply revalidation policy')
  return structuredClone(value) as unknown as ScriptedConversationEvent
}
