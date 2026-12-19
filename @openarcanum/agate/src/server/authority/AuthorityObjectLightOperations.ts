// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { copyAuthorityItemSpatialOperation, type AuthorityItemSpatialOperation } from './AuthorityItemSpatialOperations'
import { copyAuthoritySpatialMove, type AuthoritySpatialMove } from './AuthoritySpatialOperations'
import type { ObjectLightPopulationOperation } from './AuthorityObjectLights'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'

export type AuthorityObjectLightOperationInput =
  AuthorityItemSpatialOperation | Readonly<{ kind: 'move'; movement: AuthoritySpatialMove }>
export interface AuthorityObjectLightOperationOptions {
  /** Explicit modern single-object allocation policy. This admits an owner
   * only; it does not infer a native copy/world-entry/light-sync prefix. */
  readonly modernBirthAdmission?: boolean
}
const LIMIT = 65536
function fail(detail: string): never {
  throw Object.assign(new Error('Object light operations: ' + detail), { code: 'UNSUPPORTED_OBJECT_LIGHT_OPERATION' })
}
function fields(value: unknown, names: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== names.length
  )
    return fail('exact own operation data required')
  const result: Record<string, unknown> = Object.create(null)
  for (const name of names) {
    const field = Object.getOwnPropertyDescriptor(value, name)
    if (!field || !Object.hasOwn(field, 'value')) return fail('exact own operation data required')
    result[name] = field.value
  }
  return result
}
function point(value: unknown): readonly [number, number] {
  if (
    !Array.isArray(value) ||
    types.isProxy(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length !== 2 ||
    Reflect.ownKeys(value).length !== 3
  )
    return fail('exact signed32 point required')
  const numbers: number[] = []
  for (let index = 0; index < 2; index++) {
    const field = Object.getOwnPropertyDescriptor(value, String(index)),
      number = field?.value
    if (
      !field ||
      !Object.hasOwn(field, 'value') ||
      !Number.isInteger(number) ||
      number < -0x80000000 ||
      number > 0x7fffffff
    )
      return fail('exact signed32 point required')
    numbers.push(number)
  }
  return Object.freeze([numbers[0]!, numbers[1]!])
}
function pose(map: AuthorityMap, location: readonly [number, number], offset: readonly [number, number]) {
  const mapId = map.id
  if (
    typeof mapId !== 'string' ||
    !mapId ||
    mapId.length > 256 ||
    mapId.trim() !== mapId ||
    /[\x00-\x1f\x7f\\/]/.test(mapId)
  ) {
    return fail('declared canonical map ID required')
  }
  return {
    mapId,
    location: Object.freeze([location[0], location[1]]) as readonly [number, number],
    offset: Object.freeze([offset[0], offset[1]]) as readonly [number, number],
  }
}

/** Translate a genuine producer's ordered DATA, without reading final actor
 * fields or inventing effects from the final roster. The caller must still
 * authenticate every actor/map through its final reference candidate and
 * operation-continuity/coverage participant before applying these effects.
 *
 * Retained native order: 442260 sync1 uses current LOCATION+offset; 4417A0
 * captures9990 then removes9A90; 4415C0 writes render147=0 then sync1;
 * 443770 removes9A90 then masks render147 with89FFFFFF. Destroyed allocations
 * remain admitted until an independently witnessed allocation retirement.
 * 43E770's DD020 movement is separate from a later mode2 sync in444270. */
export function objectLightOperations(
  operations: readonly AuthorityObjectLightOperationInput[],
  options: AuthorityObjectLightOperationOptions = {},
): readonly ObjectLightPopulationOperation[] {
  if (
    !Array.isArray(operations) ||
    types.isProxy(operations) ||
    Object.getPrototypeOf(operations) !== Array.prototype ||
    operations.length > LIMIT ||
    Reflect.ownKeys(operations).length !== operations.length + 1
  )
    return fail('bounded dense operation sequence required')
  if (
    !options ||
    typeof options !== 'object' ||
    types.isProxy(options) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(options)) ||
    Reflect.ownKeys(options).some(key => key !== 'modernBirthAdmission')
  )
    return fail('exact options required')
  const setting = Object.getOwnPropertyDescriptor(options, 'modernBirthAdmission')
  if (setting && (!Object.hasOwn(setting, 'value') || typeof setting.value !== 'boolean'))
    return fail('explicit modern birth admission Boolean required')
  const modernBirth = setting?.value === true,
    result: ObjectLightPopulationOperation[] = []
  const emit = (row: ObjectLightPopulationOperation) => {
    result.push(Object.freeze(row))
  }
  const actorOnly = (kind: 'admit' | 'capture' | 'remove', actor: AuthorityEntity) => emit({ kind, actor })
  for (let index = 0; index < operations.length; index++) {
    const field = Object.getOwnPropertyDescriptor(operations, String(index))
    if (!field || !Object.hasOwn(field, 'value')) return fail('own operation rows required')
    const value: unknown = field.value
    if (!value || typeof value !== 'object' || types.isProxy(value)) return fail('exact own operation data required')
    const tag = Object.getOwnPropertyDescriptor(value, 'kind')
    if (!tag || !Object.hasOwn(tag, 'value')) return fail('exact own operation data required')
    if (tag.value === 'move') {
      const wrapper = fields(value, ['kind', 'movement']),
        movement = fields(wrapper.movement, ['actor', 'from', 'to', 'reason'])
      const readPose = (value: unknown) => {
        const row = fields(value, ['map', 'location', 'offset'])
        return { map: row.map as AuthorityMap, location: point(row.location), offset: point(row.offset) }
      }
      const copied = copyAuthoritySpatialMove({
        actor: movement.actor as AuthorityEntity,
        from: readPose(movement.from),
        to: readPose(movement.to),
        reason: movement.reason as AuthoritySpatialMove['reason'],
      })
      if (
        copied.from.map === copied.to.map &&
        copied.from.location[0] === copied.to.location[0] &&
        copied.from.location[1] === copied.to.location[1]
      ) {
        // 4423E0→DD0A0 changes offsets without rebasing animated nodes to
        // their owner's LOCATION. Even an equal owner offset is a reached
        // request; an independently animated node may have another offset.
        emit({ kind: 'offset', actor: copied.actor, offset: copied.to.offset })
      } else emit({ kind: 'move', actor: copied.actor, ...pose(copied.to.map, copied.to.location, copied.to.offset) })
      continue
    }
    const operation = copyAuthorityItemSpatialOperation(value as AuthorityItemSpatialOperation),
      actor = operation.actor
    switch (operation.kind) {
      case 'admit':
        actorOnly('admit', actor)
        break
      case 'birth':
        if (!modernBirth) return fail('compatibility birth requires explicit modern admission policy')
        actorOnly('admit', actor)
        break
      case 'offset':
        emit({ kind: 'mask-render', actor, mask: 0xf9ffffff })
        emit({ kind: 'offset', actor, offset: operation.to.offset })
        break
      case 'find-attach':
      case 'facts':
      case 'held-insert':
        break
      case 'world-entry':
        // loadedAt selects the native sector lock; sync reads the object's
        // current captured pose instead. The spatial consumer validates the
        // currently admitted relationship between those two locations.
        emit({ kind: 'synchronize', actor, ...pose(operation.to.map, operation.to.location, operation.to.offset) })
        break
      case 'pickup':
        actorOnly('capture', actor)
        actorOnly('remove', actor)
        break
      case 'drop':
        if (
          operation.to.parent !== null ||
          (operation.to.facts.baseFlags & 0x1000) !== 0 ||
          operation.to.offset[0] !== 0 ||
          operation.to.offset[1] !== 0
        )
          return fail('native drop requires detached Inventory-clear offset0 state')
        emit({ kind: 'render', actor, word: 0 })
        emit({ kind: 'synchronize', actor, ...pose(operation.to.map, operation.to.location, operation.to.offset) })
        break
      case 'destroy':
        actorOnly('remove', actor)
        emit({ kind: 'mask-render', actor, mask: 0x89ffffff })
        break
    }
  }
  return Object.freeze(result)
}
