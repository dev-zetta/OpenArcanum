# Authoritative entity membership

An authoritative server seals `Manager.entities` after loading the initial
entities and controlled player, before Source and Reference admission. The
public value is an immutable, ordered `ReadonlyMap` view with private native
Map storage. Client and editor Managers retain their normal runtime Maps.

Use `get`, `has`, `keys`, `values`, `entries` and iteration to read the view.
It has no `set`, `delete` or `clear`, and native `Map.prototype` methods cannot
be called on it. A script or subsystem must use its existing authoritative
transaction owner to create or remove an entity.

## Transactions and validation

Manager creates a new generation for a membership change. Staged registration
prepares its candidate generation, installs it during apply, and restores the
original generation during undo. The property getter remains the same.
The Manager revision increases on every installation, including undo.
Registration phases, allocation leases and publication still have independent
checks; restoring an older view does not revive a finished transaction.

A generation stamp proves only ordered key/value membership. It does not prove
current components, location, flags, Source lineage, allocation lifetime or
transaction phase. Those owners must still validate their own state.
Raw/Lookup planning and Reference Universe can check immutable membership in
constant time after capture. Other validation and gameplay costs remain.

## Internal readers

Readers using captured native operations should use the registry adapters in
`OwnedRegistryGeneration.ts` for the actual Manager registry. Keep native Map
checks for unrelated prototype, sector, ownership and service tables.

Reflection-based readers must recognize the defining owner's registered
`entities` getter through `readOwnedRegistryProperty`, after their existing
non-Proxy owner check. Unknown getters remain unsupported. Preserve the exact
getter descriptor and check the expected before/candidate view separately;
do not synthesize a data descriptor from an accessor.

Generation and property tokens use weak references. Keeping a validation token
does not keep a disposed world alive. Public projections and `forEach` do not
expose the backing Map.

The focused tests cover immutable views, weak lifetime, allocation reuse,
rollback faults, planning traversal counts, Source equipment, restore/healing
bindings and NPC queue registration. Whole-world gameplay performance requires
the separate original-data run; a constant-time membership check alone does
not establish responsive gameplay.

## Original-data verification

Source279 completes normal Server generation, pickup movement, same-item
insertion, native Standing, queue cleanup and the following genuine equipment
sweep using these immutable generations. Source280 repeats that scenario after
the separate Reference reviewer/adjacent-validation change. Both retain the
explicit component-PC/drop setup and one original LCG15 seed; neither proves
normal-from-boot or unseeded behavior.

The generation migration reduces Raw plus owned-registry module SELF from
249.153 seconds in Source273 to 117.277 seconds in Source279. These are disjoint
module SELF totals. Whole-job wall time falls from 666.878 to 510.506 seconds,
while the normal-frame phase changes from 186.662 to 192.648 seconds. This is an
architectural validation improvement, with responsive gameplay still open.
See the [current comparison and scope](re/ORIGINAL_NPC_PICKUP_INSERTION.md#immutable-entity-membership-and-reference-validation).
