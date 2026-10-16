# Original inventory arrangement contract

`server/trade/OriginalInventoryArrangement.ts` implements original `004670A0`
for reviewed inventory artwork. Merchant opening requests horizontal placement.
The planner preserves the owner's dense inventory list and only proposes new
native icon locations.

The original works on a temporary list. It excludes equipment locations
1000–1008 and hotkeys2000–2009 by swapping each excluded item with the temporary
last item, then rechecking that index. It compares remaining items in the
original nested loop: taller icons precede shorter ones; equal-height wider
icons precede narrower ones. These swaps can change equal-size item order, so
the implementation uses that loop rather than a stable sort.

Packing starts with an empty10-column grid:12 rows for PC/NPC,96 for containers.
Horizontal placement uses the shared original row-first rectangle search.
Vertical placement searches columns before rows. Worn/hotkey entries keep their
locations and occupy no grid cells. If any ordinary icon fails to fit, the
planner returns `no-room` and stages no locations. It does not partially apply
the earlier proposed positions.

`planOriginalInventoryArrangement(holder, entries, direction)` is pure for
read-only footprint capabilities. It copies IDs/locations and lazily captures
each reviewed footprint. Its result and location rows are immutable. Existing
ordinary locations need only be signed integers: they are replaced by the
arrangement, not treated as occupied cells. Duplicate IDs, malformed metadata
and inventories exceeding the original960-entry temporary buffer reject.
Missing inventory ART never becomes an invented1x1 icon.

`stageOriginalInventoryArrangement(host, {ownerId, direction})` requires a guard
bound to `ScriptTransactionDraft.guard`. The host reads current candidate owner
order and source footprints, then receives one `stageLocations` batch after
complete success. That capability must stage atomically, preserve ownership and
list order, and pin identities/artwork through apply and rollback. It returns
no value and never commits or publishes. Empty and special-only inventories
require no location staging. A no-room result can retain preceding permitted
purchase effects; faults poison the whole enclosing draft.

This kernel grants no stock access, transfer, equipment or identification
permissions. It adds no merchant session, refresh event or live ownership
integration. Owned boundary tests and source-byte research establish this
algorithm; they do not claim a completed original-game purchase.
