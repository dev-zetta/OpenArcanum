# Scripted item destruction

The authoritative server implements a bounded high-level item destruction path.
`ctx.game.destroy(item)` and `ctx.game.destroyItemNamed(nameId, owner)` stage
changes in the current script transaction. Original SCR operations68 and126 use
these capabilities. Native object destruction keeps a stable handle; this engine
likewise retains the registered entity and saves an explicit tombstone.

## Source semantics

The implementation follows the supplied executable's `object_destroy`,
`item_find_by_name` and `item_force_remove` paths. The supplied headers alone do
not establish these semantics: low-level `obj_destroy` frees an object and is a
different operation.

1. An already destroyed object is a no-op. A null object is a no-op.
2. Invoke the current Destroy attachment, slot2, with the item as triggerer and
   attachee. SkipDefault vetoes destruction while retaining permitted hook
   effects. The calling script continues normally.
3. Resolve the current immediate parent after that hook. Remove the reciprocal
   inventory entry, decrement the count and set inventory location to-1.
   Surviving entry slots retain their modern stable identities and list order.
4. For an NPC holder, stage its CheckWield bit through the same source flag
   candidate used by dialogue and party effects.
5. Invoke RemoveItem slot28 with the holder as triggerer and item as attachee.
   This notification sees the compacted owner list and inventory location-1,
   while the effective parent and Inventory flag still identify the old holder.
   Its default decision is ignored.
6. Drop at the captured holder position, clear Inventory, zero the offsets and
   set Destroyed. Preserve the entity, scripts and mutable attachment state.

The modern nullable `item.parent` becomes null. Native code can leave a stale
raw parent handle, using Inventory to decide whether ownership is live.
If Remove28 destroys the same item, the nested remover misses the already
compacted list and returns before another removal notification. Destruction
still drops at the nested call's captured holder position. A surrounding reset
does not move that tombstone again. This ordering is checked against exact
`00466E00`, `00467860`, `0043CCA0` and `004415C0` evidence in the source-order
[prefix notes](re/ORIGINAL_SOURCE_GROUND_ORDER.md#ordered-operations); the raw
field58 overlay is separate from this modern effective-parent projection.

A named lookup uses the first matching **NAME** in the immediate owner inventory,
not a prototype, description, follower inventory or nested container. Null,
noninventory owner and no matching NAME are no-ops. Missing retained NAME metadata
fails visibly instead of guessing. A first matching unsupported item is never
skipped in favor of a later supported match. Destruction consumes the object;
it does not decrement a stack or invoke Food Use.

Script faults roll back the enclosing transaction, including preceding dialogue
reaction effects, hook state, inventory, flags, tombstones and presentation.
Catching a lifecycle callback fault in editable TS cannot commit partial effects.
Hooks use candidate bindings and fresh invocation locals in the same draft.
Sequential repeated destruction is idempotent. Recursive destruction of the same
unfinished object currently reports an explicit unsupported operation.

## Common item transaction owner

Live Source destruction and force-removal now join the retained genuine
`AuthorityItemTransactions` coordinator, including lifecycle-only ownership
writes. It seals the same final Ownership candidate used by item births and
transfers, with genuine unchanged Manager registration when no allocation is
created. Source NPC input/flag bindings therefore follow the exact final
candidate rather than retaining the pre-consumption flags.

The join preserves destruction-hook ordering, Source ownership/lifetime checks
and outer rollback. It neither accepts a caller-supplied approval token nor
recaptures arbitrary projection changes. The Source Salve/turn compatibility
check exercises real consumption through this path.

## Implemented profile and examples

The redistributable [Inventory workshop](../examples/inventory-workshop/README.md)
has a recycler at[6,7]. Pick up its nearby pebble, then Use the station. Its
[editable script](../examples/inventory-workshop/scripts/recycler.ts) searches
only the player's inventory, sends a private result message and records a saved
shared count. A floor pebble is not remotely consumed.

The default profile accepts explicitly authored, ordinary, unworn Generic items
with reviewed ground capability and no unsupported equipment, stack, spell or
maintenance effects. Unknown objects, critters, containers, walls and broader
item types require additional cleanup policies. Equipped destruction, WieldOff27,
stack destruction and general retail item maintenance are not implemented.
Same-draft teleport combined with item removal is rejected until its full
placement order is reviewed. Ordinary checkpoint actor/item placement shares one
sector candidate and commits atomically across maps.

A separate, exact retail profile admits the supplied unworn NAME3608 wine bottle
using its converted-source hash and pinned live component/effect evidence.
Original SCR1644 entry11 destroys that NAME, continues to dialog133 and then
skips default. The source DLG inventory condition can see active followers while
the SCR operation searches the PC only; the engine preserves that discrepancy.

The supplied bottle remains with its original Shrouded Hills bow guard. Its
training/rumour dialogue has no barter reply; a new guard trade option would
invent content. A private kernel witness can call
the original entry with that actual holder as triggerer and verify destruction,
identity, attachments and same/fresh-host restoration. This is **not** a playable
PC wine-dialogue claim: legitimate acquisition, barter/theft/loot and the required
low-reaction page are still missing. No bottle or reaction value is manufactured.

## Timers and persistence

Executable-backed event research distinguishes two cases:

- Queue a call, then destroy its retained triggerer or attachee: consume the due
  event without dispatch, and continue later due events.
- Destroy first, then queue: normalize the already destroyed triggerer/attachee
  to null and dispatch with null when due.

Immediate references remain valid views of a tombstone. Extra/player fields in
the authored scheduler are not original type4 object parameters and are retained.
There is no second destruction map in ScriptSnapshot.

Current saves require checkpoint **25**, rules **v32**, and matching content.
The complete ownership universe partitions into owned, ground and destroyed
items. Saved tombstones retain captured map/position; live and consumed saves
restore in both directions, including a fresh host. Incomplete/duplicate/unknown
partitions, unsupported tombstones, incompatible saves and ownership/flag
contradictions reject before commit. Older development saves are not migrated.

Protocol **6** adds `itemLifecycle:{version:1,objects:[...]}`. Its complete
world roster contains only explicitly approved, initially-ground public item
identities, including while later held. Each row contains id, mapId, location and
destroyed. Private held-source item IDs, owners, slots, names and weights are not
published. A versioned, epoch/revision-bound private inventory invalidation event
refreshes owner views after committed lifecycle changes without exposing a held
item identity; stale/replayed events cannot replace a newer view.
Legacy approved dropped items can still appear in active groundItems
without joining that persistent public roster. A destroyed-to-live transition
requires a new script epoch from checkpoint restoration. Client preflight,
sector placement, cached artwork and targeting use the same accepted timeline.

The private primary receipts are in
`local-data/research/follower-item-destruction-2026-10-15` and
`local-data/research/item-destruction-timers-2026-10-15`. They distinguish static
executable correspondence from runtime tests and Wine parity. Retail code,
assets, derived source tables and research exports remain private.

## Validation

The item lifecycle delivery passed 1,607 Node tests, 116 rendered UI cases with 1,000
assertions, strict TS7 checks and the production build, including compilation of
all 2,399 local original scripts. Native workshop inputs cover ground no-op,
pickup, consumption, live/consumed checkpoint restoration and repeated no-op;
cached object identity, targeting and sector membership remain consistent.
The original Sogg follower/save/travel regression also passes. Both native runs
report no application errors or failed asset requests. The software graphics
driver emits fallback warnings in its raw process log.

Private final receipts are under
`local-data/test-results/2026-10-15-item-lifecycle/`, using `*-complete` filenames.
The actual-source wine kernel receipt separately verifies same/fresh-host live
and consumed restoration. It establishes neither normal acquisition nor Wine
gameplay parity.
