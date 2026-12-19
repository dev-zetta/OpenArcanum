// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  AuthorityPartyPlacementPhase,
  AuthorityPartyPlacementPhysicalRow,
  PreparedPartyPlacement,
} from './AuthorityPartyPlacement'

type PhysicalPlacement = Readonly<{
  phase: AuthorityPartyPlacementPhase
  rows: readonly AuthorityPartyPlacementPhysicalRow[]
}>
const placements = new WeakMap<PreparedPartyPlacement, { read: () => PhysicalPlacement; groundStep: boolean }>()
const apply = Reflect.apply,
  get = WeakMap.prototype.get,
  set = WeakMap.prototype.set

export function registerAuthorityPartyPlacementPhysical(
  owner: PreparedPartyPlacement,
  read: () => PhysicalPlacement,
  groundStep: boolean,
): void {
  if (apply(get, placements, [owner])) throw new Error('Party physical placement is already registered')
  apply(set, placements, [owner, { read, groundStep }])
}

/** The phase and rows come from the actual prepared physical producer. */
export function readAuthorityPartyPlacementPhysical(owner: PreparedPartyPlacement): PhysicalPlacement {
  const placement = apply(get, placements, [owner])
  if (!placement)
    throw Object.assign(new Error('Genuine prepared party physical producer required'), { code: 'TRAVEL_UNAVAILABLE' })
  return placement.read()
}

/** Only same-sector player plans with reversible DATA writes may shorten the Ground preflight. */
export function readAuthorityPartyPlacementGroundStep(owner: PreparedPartyPlacement): PhysicalPlacement | null {
  const placement = apply(get, placements, [owner])
  return placement?.groundStep ? placement.read() : null
}
