# Source NPC gold and carrying capacity

The selected original NPC defender can receive native gold through the
authoritative currency transaction. This is a bounded extension of the existing
Gold9076 service, not a general NPC inventory or equipment implementation.

## Ownership and source identity

`OriginalNativeNpcGoldGrid` composes the existing player/container/merchant grid
with one fixed Source17190 recipient. Its declaration uses the original source
path; the loader's separate UUID remains the ECS identity. The original MOB and
PRO prove an empty dense inventory and a null `CRITTER_GOLD` cache. An empty
serialized sparse array is valid, as is a null array. Mutable currency and
inventory changes never overwrite those source documents.

The adapter authenticates the actual Server declaration during loading, then
the live World, Input, Native defender, Resource and inventory owners. Gold is
created by the genuine startup/birth recipe. Ownership alone writes placement;
the currency service owns quantity and the independent critter cache. Fixed
recipient admission does not broaden generated merchant recipient policies.

Native targeting can observe the newly held gold's lifetime and ownership.
This supplies no weapon, armor or worn-item fields. Gold's zero-weight branch
retains the real current inventory list while avoiding unrelated item-weight,
quantity and magic/technology reads.

## Native stat 8

Carrying capacity derives from `500 * effective Strength`, then folds the
original stat8 effects and clamps to 300..10,000. It does not use the converted
raw Strength or an assumed NPC capacity. The Resource reader authenticates the
initial source actor, current allocation, draft and effect recipe. Supported
17139, 17208, 17190 and 17092 fixture families produce 4,000, 5,000, 4,500 and
2,500 respectively. This read grants no stat write or additional actor family.

The original executable's `4B0740`, `4B0490`, `4B0FC0` and `4B0FD0` exports
were rematched to 1,379 bytes of the protected PE. The actual stat8 cells in
tables `5B5194` and `5B5204` contain 300 and 10,000. Private evidence:
`local-data/test-results/2026-11-09-npc-gold-primary5156.json`.

Resource stat validation inspects loader DATA without invoking a replacement
getter. A failed read poisons the shared draft even if a caller catches it and
restores the field, so earlier RNG work cannot accidentally commit.

## Verification and save identity

The full 3,420-entity scene in `2026-11-09-npc-gold-probe5169.json` gives the
living defender 125 gold through the real currency transaction. It verifies
dense reciprocal inventory, the cached handle, positive quantity, a late apply
fault, warm save/load, empty rewind and funded replay. Partial debit and exact
debit-to-destruction use the real quantity, lifecycle, inventory and cache
writers; a funded restore reactivates the same pile. The original prototype is
unchanged. The supervisor records unchanged inputs, zero diagnostics and clean
teardown.

Fresh-process native approach replays `approach5154`, `5155`, `5157` and `5158`
use that fix, fund the defender before movement, and preserve the same gold
through genuine movement/checkpoint continuations into bow attack range. They
use current rules106 saves, not relabeled older checkpoints.

`death5163` and `finish5165` split the encounter at its genuine mid-fall save.
An explicitly owned nonlethal setup leaves one HP; the original bow supplies
the lethal hit. The original Dying1744 shared flag, death goal31, terminal fall,
instance flags, blood, Ground and timers survive alongside the held gold.
This establishes neither a natural full-health kill nor player kill credit.

`expiry5166` cold-loads the nonempty corpse and dispatches its real type24 event
through authoritative world time. The same positive Gold allocation moves to
the corpse tile, its dense NPC membership and separate cache clear, and Ground
and References register the pile. Warm save/load, malformed-save refusal,
outer restore failure and alive rewind pass. No source or checkpoint identity
is relabeled to reach expiration.

`veto5167` verifies that ordinary gold spills before original
ReturnAndSkipDefault1893 vetoes destruction, including warm save/load.
`fault5168` deliberately faults the owned Destroy2 script after the spill.
Quantity, parent, dense membership, cached handle, shared state, RNG, timers,
clock and private death result roll back before normal fault shutdown. Its two
diagnostics are expected injected-fault evidence; ordinary runs have none.

`cold5170` loads the retired corpse and grounded gold into another fresh server,
expires the independently scheduled blood on the following day, and verifies
that warm save/load preserves the gold's quantity, ground registration and
null NPC cache. Each runtime receipt has a matching `-run.json` supervisor
with input hashes, peak child RSS and process-group cleanup.

World schema73, Native13 and protocol30 remain in use. Rules106 rejects older
rule identities because the fixed recipient/cache roster and capacity behavior
changed. No saved-game migration is provided.

Verification passes 427 tests across 26 files in 97 fresh processes, including
all 72 named Source resource cases. One existing opt-in Source Gold RPC fixture
is skipped and is not counted as passed. Gold client fixtures now use the
shared protocol constant instead of stale protocol27 packets. Strict TS7
engine and changed resource/carry-test compilation pass. Production engine,
desktop and UI builds pass; the UI retains chunk-size and callback-timing
warnings. The aggregate build's existing broad type gate and protected legacy
script compiler remain unresolved. No gate or memory cap was weakened.

## Remaining scope

The selected defender now has [private corpse inspection, Take and subsequent
ground Pickup](ORIGINAL_CORPSE_LOOT.md), with real player approaches and
save/rollback witnesses. Ordinary equipment/items, protected inventory,
other NPC recipient families, player kill credit, GPU/Wine comparison and
measured performance remain incomplete. A headless transaction or movement
receipt does not establish those behaviors.
