// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

export type PositionPresentationStage = 'roof' | 'wall' | 'camera'
export interface PositionPresentationContext {
  /** Fresh authority-server lifetime, never restored from a checkpoint. */
  readonly worldId: string
  /** Travel preserves this lifetime; checkpoint/world replacement renews it. */
  readonly positionEpoch: number
  readonly mapId: string
  readonly mapEpoch: number
}
export interface PositionPresentationMarker extends PositionPresentationContext {
  readonly version: 2
}
/** Private ordered presentation only. No entity handle, mutation instruction,
 * native callback address or serialized execution authority crosses this seam. */
export interface PositionPresentationEvent extends PositionPresentationContext {
  readonly version: 2
  readonly sequence: number
  readonly revision: number
  readonly stage: PositionPresentationStage
  /** Runtime [originalY, originalX]; the native host transposes exactly once. */
  readonly location: readonly [number, number]
}
export interface PositionPresentationAcknowledgement {
  readonly version: 2
  readonly worldId: string
  readonly positionEpoch: number
  /** Last callback which completed successfully, including zero initially. */
  readonly sequence: number
}
export const MAX_POSITION_PRESENTATIONS = 256
export class PositionPresentationError extends Error {
  readonly code = 'INVALID_POSITION_PRESENTATION'
  constructor(detail: string) {
    super(`Position presentation: ${detail}`)
    this.name = 'PositionPresentationError'
  }
}
function fail(detail: string): never {
  throw new PositionPresentationError(detail)
}
const uint = (value: unknown, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    return fail('exact own data fields required')
  const copy: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(value, key)
    if (!field || !Object.hasOwn(field, 'value')) return fail('accessors or missing fields')
    copy[key] = field.value
  }
  return copy
}
function context(row: Record<string, unknown>): PositionPresentationContext {
  if (
    typeof row.worldId !== 'string' ||
    !/^[a-f0-9]{32}$/.test(row.worldId) ||
    !uint(row.positionEpoch, 1) ||
    !uint(row.mapEpoch, 1) ||
    typeof row.mapId !== 'string' ||
    !row.mapId ||
    row.mapId.length > 256 ||
    row.mapId.trim() !== row.mapId ||
    /[\\/\x00-\x1f\x7f]/.test(row.mapId) ||
    row.mapId === '.' ||
    row.mapId === '..'
  )
    return fail('world/session/map context')
  return Object.freeze({
    worldId: row.worldId,
    positionEpoch: row.positionEpoch,
    mapId: row.mapId,
    mapEpoch: row.mapEpoch,
  })
}
export function readPositionPresentationContext(value: unknown): PositionPresentationContext {
  return context(data(value, ['worldId', 'positionEpoch', 'mapId', 'mapEpoch']))
}
/** Optional opt-in marker. Presence is an explicit authority capability choice;
 * null/undefined/accessors are never accepted as a present declaration. */
export function readPositionPresentationMarker(value: unknown): PositionPresentationMarker {
  const row = data(value, ['version', 'worldId', 'positionEpoch', 'mapId', 'mapEpoch'])
  if (row.version !== 2) return fail('unsupported marker version')
  return Object.freeze({ version: 2, ...context(row) })
}
export function readPositionPresentationLocation(value: unknown): readonly [number, number] {
  if (
    types.isProxy(value) ||
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length !== 2 ||
    Reflect.ownKeys(value).length !== 3
  )
    return fail('captured LOCATION pair')
  const coordinates = [0, 1].map(index => {
    const field = Object.getOwnPropertyDescriptor(value, String(index))
    if (!field || !Object.hasOwn(field, 'value') || !uint(field.value, 0, 0xffffffff))
      return fail('captured LOCATION DWORD')
    return field.value as number
  })
  return Object.freeze(coordinates) as readonly [number, number]
}
export function readPositionPresentationEvent(value: unknown): PositionPresentationEvent {
  const row = data(value, [
      'version',
      'worldId',
      'positionEpoch',
      'mapId',
      'mapEpoch',
      'sequence',
      'revision',
      'stage',
      'location',
    ]),
    scope = context(row)
  if (
    row.version !== 2 ||
    !uint(row.sequence, 1, Number.MAX_SAFE_INTEGER - 1) ||
    !uint(row.revision) ||
    !['roof', 'wall', 'camera'].includes(row.stage as string)
  )
    return fail('stage, sequence or revision')
  return Object.freeze({
    version: 2,
    ...scope,
    sequence: row.sequence,
    revision: row.revision,
    stage: row.stage as PositionPresentationStage,
    location: readPositionPresentationLocation(row.location),
  })
}
export function readPositionPresentationAcknowledgement(value: unknown): PositionPresentationAcknowledgement {
  const row = data(value, ['version', 'worldId', 'positionEpoch', 'sequence'])
  if (
    row.version !== 2 ||
    typeof row.worldId !== 'string' ||
    !/^[a-f0-9]{32}$/.test(row.worldId) ||
    !uint(row.positionEpoch, 1) ||
    !uint(row.sequence, 0, Number.MAX_SAFE_INTEGER - 1)
  )
    return fail('acknowledgement context or sequence')
  return Object.freeze({ version: 2, worldId: row.worldId, positionEpoch: row.positionEpoch, sequence: row.sequence })
}
export function samePositionPresentationSession(
  a: Pick<PositionPresentationContext, 'worldId' | 'positionEpoch'>,
  b: Pick<PositionPresentationContext, 'worldId' | 'positionEpoch'>,
): boolean {
  return a.worldId === b.worldId && a.positionEpoch === b.positionEpoch
}
