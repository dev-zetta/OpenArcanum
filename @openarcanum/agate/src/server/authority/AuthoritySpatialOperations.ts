// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { OriginalGroundOrderObject } from './OriginalGroundObjectOrder'

type Point = readonly [number, number]

/** Detached coordinates over a canonical world map. These data are an
 * operation plan, never an allocation, source or execution capability. */
export interface AuthoritySpatialPose {
  readonly map: AuthorityMap
  readonly location: Point
  readonly offset: Point
}
/** Detached operation-time state. Parent is the effective ownership
 * projection; these values never grant an allocation or execution identity. */
export interface AuthoritySpatialObjectState extends AuthoritySpatialPose {
  readonly parent: string | null
  readonly facts: OriginalGroundOrderObject
}
/** Keep allocation/Find creation separate from later world entry. In the
 * original copy path the requested loaded destination is distinct from the
 * object's LOCATION until its following movement operation completes. */
export type AuthoritySpatialLifecycleOperation =
  | {
      readonly kind: 'admit'
      readonly actor: AuthorityEntity
      readonly from: null
      readonly to: AuthoritySpatialObjectState
    }
  | {
      readonly kind: 'find-attach' | 'facts' | 'flat' | 'offset'
      readonly actor: AuthorityEntity
      readonly from: AuthoritySpatialObjectState
      readonly to: AuthoritySpatialObjectState
    }
  | {
      readonly kind: 'world-entry'
      readonly actor: AuthorityEntity
      readonly from: AuthoritySpatialObjectState
      readonly to: AuthoritySpatialObjectState
      readonly loadedAt: { readonly map: AuthorityMap; readonly location: Point }
    }
export interface AuthoritySpatialMove {
  readonly actor: AuthorityEntity
  readonly from: AuthoritySpatialPose
  readonly to: AuthoritySpatialPose
  readonly reason: 'pc-step' | 'npc-step' | 'original-frame' | 'original-center' | 'party-travel'
}
export interface PreparedAuthoritySpatialMoves {
  preflightApply(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  publish(): void
  discard(): void
}
export type PrepareAuthoritySpatialMoves = (
  operations: readonly AuthoritySpatialMove[],
) => PreparedAuthoritySpatialMoves

function point(input: Point): Point {
  if (
    !Array.isArray(input) ||
    input.length !== 2 ||
    !input.every(value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff)
  ) {
    throw new Error('Spatial operation requires signed32 coordinates')
  }
  return Object.freeze([input[0], input[1]])
}
/** Freeze only detached plan data. The eventual consumer must authenticate
 * actor/map allocations and operation continuity before changing any state. */
export function copyAuthoritySpatialMove(input: AuthoritySpatialMove): AuthoritySpatialMove {
  if (
    !input ||
    !input.actor ||
    !input.from?.map ||
    !input.to?.map ||
    !['pc-step', 'npc-step', 'original-frame', 'original-center', 'party-travel'].includes(input.reason)
  ) {
    throw new Error('Invalid spatial movement operation')
  }
  const pose = (value: AuthoritySpatialPose): AuthoritySpatialPose =>
    Object.freeze({ map: value.map, location: point(value.location), offset: point(value.offset) })
  return Object.freeze({ actor: input.actor, from: pose(input.from), to: pose(input.to), reason: input.reason })
}
