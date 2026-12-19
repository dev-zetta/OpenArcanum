// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import { readOwnedRegistryProperty } from '../../shared/entity/OwnedRegistryGeneration'

const readRevision = Object.getOwnPropertyDescriptor(Manager.prototype, 'registryRevision')!.get!

export interface AuthorityRosterVersion {
  readonly registry: ReadonlyMap<string, Entity>
  assertCurrent(manager: Manager): void
}

/** Sealed membership plus the installation revision, including install/undo ABA. */
export function captureAuthorityRosterVersion(manager: Manager): AuthorityRosterVersion | undefined {
  const registry = readOwnedRegistryProperty<string, Entity>(manager, 'entities')
  if (!registry) return undefined
  const revision = readRevision.call(manager)
  return Object.freeze({
    registry,
    assertCurrent(owner: Manager) {
      if (
        owner !== manager ||
        readOwnedRegistryProperty(manager, 'entities') !== registry ||
        readRevision.call(manager) !== revision
      )
        throw new Error('Authoritative roster changed during Walk offset')
    },
  })
}
