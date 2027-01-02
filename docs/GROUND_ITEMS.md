# Authored ground pickup and drop

Source-bound original Food, Generic and Written items now have a separate
[native whole-item action path](re/ORIGINAL_ORDINARY_ITEMS.md), with original
hooks, real junk piles and decay. The authored profile described below keeps
its own explicit admission and placement rules.

The local authority supports whole-item pickup and drop for explicitly
reviewed authored Generic items. The
[inventory workshop](../examples/inventory-workshop/README.md) now includes two
loose stones and an initially container-held ballast item. Its optional
[owned ground-order profile](OWNED_GROUND_ORDER.md) permits declared items to
share a tile and persists their actual insertion history.
The client requests an action; the server owns its location, membership and
placement. Existing token, keepsake and Key transfers remain unchanged and do
not gain Drop support.

## Current rules

A supported ground item declares `Item.groundTransferSupported: true`, empty
item flags, nonblocking authored flags and static Item artwork. Loose items
start with an explicitly null parent; held items require reciprocal authored
inventory membership. Its stable ID enters the fixed item universe when the
authority starts. The actor must have verified inventory ownership. Missing or changed
support metadata, unsupported item behavior and unknown actor ownership do not
grant access.

`use` selects only the ground target and approaches a cardinal neighbor. Pickup
is a separate request naming that target and the current world revision. The
server rechecks that it is still on the floor and within Manhattan distance one,
then adds the same item to the actor's lowest unused owner-list slot. No item is
created and a repeated or stale request cannot grant another copy.

Drop names only a supported held item and the current revision. The server
chooses the actor's current tile, removes reciprocal actor membership and places
the same item there. Portal tiles reject placement even while open. Without
an explicit `rules/GroundOrder.json`, a tile already containing another ground
item rejects placement. With the owned profile, declared items may share a tile;
dropping A then B produces `[A, B]`, and picking up/redropping A produces
`[B, A]` even at identical poses. These drops create no junk-pile container.
Pause, movement, checkpoint, replay,
permission and busy guards apply. Private replies refresh actor ownership;
the client does not grant it optimistically.

Authored `Base.flags` stay immutable during ordinary pickup/drop. Runtime `entity.ground` and location
represent the floor/held transition; the renderer hides held items and shows
only current ground items. Held location canonicalizes to the authored
coordinate, rather than tracking the actor. A live floor ownership row has null
parent and an explicit ground location. Null parent alone does not establish
ordered membership: held destruction and script removal can leave a detached
object. `Item.invLocation` remains unchanged as
development metadata; it is separate from the allocated owner-list slot.

Public `groundItems` contains only visible loose-item descriptors, including
their permitted label and location. Picking up an item removes its ID and name
from public floor state. Container contents and held inventory remain private;
observers and late joins do not receive them. Dropping makes that same item
publicly visible again. The current list covers the loaded map; per-player
visibility and interest filtering remain future work.

## Original behavior and limits

The locally converted manual, PDF page 50, describes dropping at a character's
feet and combining multiple items into a junk pile. The locally inspected
arcanum-ce revision also establishes the following behavior:

- [Ground pickup](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/item.c#L610) executes `SAP_GET`, checks insertion rules and moves the object into inventory.
- [Drop](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/item.c#L703) executes `SAP_DROP`, checks removal rules and uses the owner's tile for a zero-distance drop.
- [Removal checks](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/item.c#L3876) reject `NoDrop` and apply equipped-item constraints.
- [Original world transitions](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/object.c#L3802) clear or set the inventory flag and update sector registration.
- [Parent lookup](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/item.c#L319) treats a non-inventory object as parentless even if a stored handle remains.
- [Junk piles and decay](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/item.c#L3906) add behavior beyond a single loose object.

The preserved held location, cardinal approach and default same-tile rejection
are explicit development policies. The owned ordering opt-in changes only the
declared Generic placement/order scope. It does not grant native full-world or
Near parity. Retail script attachments and source facts can now be recovered,
but that provenance does not establish that original `SAP_GET`, `SAP_DROP` or
inventory hooks permit a ground action. The authored marker remains mandatory.
Original ground packing, stack splitting/merging, keyring conversion, throwing,
automatic junk-pile formation and decay are separate work. Existing weight,
equipment and source Container services do not implicitly grant those ground
behaviors. Keys and arbitrary retail items remain outside this authored ground
profile.

## Persistence

Current checkpoints use schema **53**, rules **v74** and protocol **18**.
The earlier Container/ground delivery used schema 33 / rules v47 (suffix
`-merchant-items-containers-ground-v47`) and protocol 12; the initial ground
delivery used schema 26 / rules v32. Every item record has `id`,
reciprocal `parent` and `groundLocation`: a supported floor
item has a validated tile tuple and null parent, while held or container-owned
items have a null ground location. Validation conserves the exact item universe,
rejects unsupported shared occupancy and applies ownership, actor position and
door poses together. An opted-in world also requires exact `groundOrder` state:
ordered loaded buckets, independent Find lists and the declared initializer
identity. A world without the rule saves `groundOrder: null`. Save/load preserves
held items, dropped items and equal-key insertion history on the same or a fresh
authority.

Destruction preserves an already-ground item's loaded membership, with an
offset-reset unlink/reinsert that can change neighbor order, but filters it from
normal queries; a held destroyed item stays unlinked. Tombstones and zero
destruction offsets restore together, and rewind restores live ownership and
authored offsets without replacing the item. See
[owned order persistence](OWNED_GROUND_ORDER.md#checkpoints-and-destruction) for
the exact boundary. Only the current contract is supported; development saves
are disposable.

The current owned workshop passes actual mouse-driven shared-tile pickup/drop,
insertion-order rewind, save/load and owner/observer checks with no application
errors or failed requests. The [owned-order verification receipt](OWNED_GROUND_ORDER.md#evidence-and-limits)
records the exact build, 3,426 passing Node tests, native scope and input hashes;
it grants no native-world bootstrap or Near parity.

Primary-source and local-manual evidence remains private under
`local-data/research/ground-items/`.
