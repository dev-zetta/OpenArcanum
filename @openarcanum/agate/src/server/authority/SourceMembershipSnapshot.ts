// SPDX-License-Identifier: GPL-3.0-or-later
import {
  copyOwnedRegistryGenerationEntries,
  readOwnedRegistryGenerationMetadata,
  type OwnedRegistryGenerationToken,
} from '../../shared/entity/OwnedRegistryGeneration'

// Membership topology only. The expected rows already retain their values;
// this extra proof must not retain the registry or any additional world graph.
interface Snapshot {
  readonly registry: WeakRef<object>
  readonly stamp: OwnedRegistryGenerationToken
}
const NativeWeakMap = WeakMap,
  NativeWeakRef = WeakRef,
  apply = Reflect.apply,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set,
  deref = WeakRef.prototype.deref,
  snapshots = new NativeWeakMap<object, Snapshot>()

/** Keep ordinary mutable-map snapshots unchanged. A defining-owner immutable
 * registry can instead supply frozen pairs and its exact private generation. */
export function captureSourceMembershipSnapshot<K, V>(registry: ReadonlyMap<K, V>): readonly (readonly [K, V])[] {
  const metadata = readOwnedRegistryGenerationMetadata(registry)
  // Source's fenced map/array reader already has this bound. Wider registries
  // must retain its ordinary comparison/refusal path rather than bypass it.
  if (!metadata || metadata.size > 100000) return [...registry]
  const rows = copyOwnedRegistryGenerationEntries(registry)
  // Existing callers compare pairs with ===. NaN is not reflexive, even in
  // an immutable Map; leave those pairs on the original comparison path.
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]!
    if (row[0] !== row[0] || row[1] !== row[1]) return rows
  }
  apply(weakSet, snapshots, [rows, { registry: new NativeWeakRef(registry), stamp: metadata.stamp } satisfies Snapshot])
  return rows
}

/** Exact immutable membership proof, never a lifetime, value-field, Source or
 * transaction verdict. A miss requires the caller's existing complete scan;
 * equal foreign generations and copied/replaced snapshots cannot borrow it. */
export function matchesImmutableSourceMembershipSnapshot(registry: unknown, expected: unknown): boolean {
  if (!expected || (typeof expected !== 'object' && typeof expected !== 'function')) return false
  const saved = apply(weakGet, snapshots, [expected]) as Snapshot | undefined
  if (!saved || apply(deref, saved.registry, []) !== registry) return false
  return readOwnedRegistryGenerationMetadata(registry)?.stamp === saved.stamp
}
