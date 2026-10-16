# Original starting inventory

Original modules can now opt in through **`rules/OriginalStartup.json`**. The
headless server validates the declaration and creates real starting items before
capturing fixed inventory ownership. This binding supports only the reviewed
Human male PC 16086, background 0, with an empty inventory and null Gold cache.
It requires the matching default level 1 progression, eight attributes at 8 and
five unspent Character Points. It rejects simultaneous `rules/Creation.json`;
it does not extend the character creation workshop to other starting profiles.

The declaration references hashed source social/starter facts, runtime templates
and original ART files. The loader checks their bytes, prototype identities,
projection fields, original inventory-art IDs, selected frame dimensions and
body-armor permission artwork. Those inputs participate in content identity.
Reading raw ART metadata establishes source dimensions and availability; it does
not certify rendered pixel or animation parity.

The original starting-shop flow calls `545E80` → `460FF0` → `4C26F0`. It reads
money from background row `backgroundId * 10 + 3` and extra items from the next
row. The current profile creates **400 Gold** from basic 9056 / serialized 9076,
inserts it normally, then creates the suit from basic 8049 / serialized 8069 and
inserts it normally. Gold occupies 2×1 inventory cells; the suit occupies 2×2.
The suit remains **carried and unworn**. The original `464D20` category 1006 call
checks permission; it does not issue an equip command or change appearance.

`OriginalStartingInventoryEcs` stages real ECS objects, reciprocal parent/list
state, source grid placement and the PC's Gold cache as one reversible startup
batch. The server applies it before constructing `InventoryOwnership` and
publishes creation only after successful world loading. Failures before
publication roll back and release reserved objects. Notification failures stop
the host while preserving the original error; published changes are irreversible.
Exact source-template proofs admit the
carried suit's weight without enabling equipping, Drop/Put or general Armor
transfers. The owner-private inventory marks that narrow admission with
`weightProfile: "original-starting-armor-v1"`; clients accept only Armor8069/8130
with explicit weight and no quantity or equipment/drop permissions. It is not
part of public world snapshots. Runtime Gold uses `original-grid-v1` with only the source PC in its
managed cache partition; other original NPC caches and piles remain unchanged
and cannot be queried through that currency service.

The initializer retains the native permission-failure fallback to
basic 8110 / serialized 8130. The live startup loader currently requires the
reviewed primary suit's original permission artwork to exist. Other races, genders,
backgrounds, nonempty initial inventories and positive Heal/Pick Locks tool
branches reject rather than silently omit their grants. Full creation UI,
original presets and broader initialization remain pending.

Schema **25** / rules **v31** saves include an immutable `originalStartup`
marker with content and generated-object identities, or `null` without this
opt-in. Currency and ownership separately store the changing balances,
placements and tombstones. Save/load validates the marker; map activation
does not run initialization. Neither repeats the grants. A fresh host constructs the same source baseline once
before restoring the saved ledgers. Older development saves reject.

The preceding starting-inventory delivery's actual-source headless witness passed real Gold/clothing creation,
source grid placement, carrying weight, spending and same/fresh-host restore.
Its 1,870 Node tests, strict TS7 checks for 687 authored files and production
builds passed, including all 2,399 original scripts and eight owned modules. Native
acceptance passed 93 inputs/read checks, with five starter-inventory checkpoints,
Sogg dialogue/orders, source motion, travel and same/fresh-host restoration.
Application errors, failed asset requests and privacy errors are empty; host
cleanup passed. The rendered UI suite was not rerun for that delivery. These
checks do not establish Wine gameplay parity. Original source files and research
remain private. Generated Gaylin
presentation, complete merchant dialogue, trade sessions and legitimate wine
purchases are separate unfinished work; see [barter](BARTER.md).
