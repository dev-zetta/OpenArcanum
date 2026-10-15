# Original starting inventory

The reviewed starting-inventory implementation is an opt-in sequence over host
callbacks. **Its real ECS startup binding is still pending.** It does not yet
enable an original merchant purchase or grant money in the running campaign.

The original executable enters the starting shop through `545E80`, calls
`item_generate_inventory` (`460FF0`), clears the prior inventory through
`463B30(false)`, then calls background generation (`4C26F0`). Background generation
reads money from `backgroundId * 10 + 3` and its ordered extra items from the next
row. The native shop flow is separate from map loading.

The current bounded profile is the imported Human male PC prototype16086 with
background0, an explicitly empty inventory, a null Gold cache and zero Heal and
Pick Locks points. Its complete sequence creates real Gold400, inserts it through
normal source transfer, creates clothing from basic prototype8049 (serialized8069)
and inserts that item through normal transfer. The suit's inventory icon occupies
2×2 grid cells. The sequence checks body-armor permission (`464D20`, category1006);
it does **not** issue a forced equip command. The reviewed original character art
passes this check.

Only a failed source permission check destroys the first clothing object and
creates the medium-size fallback, basic8110 (serialized8130). The original also
creates Crude Lockpicks for positive Pick Locks points and Bandages for positive
Heal points. The bounded loader rejects these nonzero skill branches, other
backgrounds/demographics and nonempty starting inventories rather than omitting
their obligations or erasing acquired items.

[`OriginalStartingInventory`](../@openarcanum/agate/src/server/authority/OriginalStartingInventory.ts)
provides these APIs:

- `loadOriginalStartingInventory` checks the explicit fresh-game descriptor,
  captured source files, original actor facts and source ART availability.
- `prepare` calls a synchronous staging host in source order. The host creates
  real entities, performs reviewed grid insertion and supplies one reversible
  batch transaction. It validates the actual objects, reciprocal inventory and
  Gold cache before the phase marker becomes complete.
- `snapshot` returns the private saved marker. `validateCheckpoint` checks its
  exact content and generated identities without creating objects or changing
  money.

Startup integration must run this transaction once for a declared new world,
before capturing fixed initial ownership, and save the marker with the world.
Map activation, ordinary snapshots and checkpoint restoration must never invoke
initialization again. The marker records initialization provenance and identities;
the currency and ownership ledgers retain the changing balance, item placement
and destruction state.

Owned tests exercise real ECS staging, source order, fallback, exact rollback,
stale descriptors/collections, callback capture, cleanup, world isolation and
irreversible publication. Retail source files and executable evidence stay in
ignored local research. Full new-game UI, other background grants, skill tools
and the real startup adapter remain subsequent integration work.
