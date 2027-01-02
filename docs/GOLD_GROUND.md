# Native Gold drops and transfers

This work is in progress. The core, private client controls and source-world
composition are implemented. The selected editor-map gameplay module records
actual successful initial placements before enabling Gold ground interactions.
A Gold type or a rendered object never grants that action.

## Implemented behavior

The original UI drop path debits the selected pile and creates a distinct Gold
object, even for a whole-pile drop. `AuthorityGold.dropToGround` stages the debit,
birth, pickup, native drop driver and decay in the same authoritative script
transaction. Partial amounts must be positive signed 32-bit integers within the
selected pile. The whole-pile command omits an amount on the wire.

The drop driver queries existing junk piles, finds real inventory space, or
creates a basic-prototype 3023 pile (runtime prototype 3043) and collects earlier
ground items. It requires the actual ordered type-4 and type-0x7FE0 lists. The
source Container grid uses the recovered inventory ART footprint over 960 cells;
its free-space search is separate from Gold stack matching.

Pickup and individual Container Take/Put use native permission hooks and fresh
stack lookup. Merge credit precedes the incoming object's world drop, Insert21
notification and high-level Destroy2. Destroy2 vetoes can therefore retain an
incoming object. Purchase settlement keeps its separate conserving policy.

Private replies describe the requested source and amount, the newly created
drop identity, merge outcome and actual final positive PC holding. The client
does not infer success from inventory counts, arithmetic conservation or the
survival of a selected object. Quantities and Container contents remain private.
Gold batch Take All is unsupported. Delayed or uncertain acknowledgements cause
one ownership refresh and never replay the transfer intention.

## Persistence and decay

`AuthorityOriginalItemDecay` accepts genuine same-world Gold and captured retail
item sources. It reads source ITEM_FLAGS and the current candidate parent,
including the junk-pile exception. Timers, quantities, ownership, allocations,
source spatial operations and script effects share the transaction.

The native eligibility predicate does not test Destroyed. In the verified merge
case without active animation cleanup, a destroyed incoming ground pile retains
its existing decay timer. Its due event is consumed without a second Destroy2.
Fresh checkpoint validation authenticates timer targets against prepared item
allocations before registration.

Source junk-pile maintenance follows native `467860`/`463540`: after removal
compacts the list, an empty pile reaches high-level Destroy2. A single survivor
is forcibly removed, including its Remove28 notification, before reading the
pile's current location. Pile destruction then precedes the complete `466E50`
redrop and native decay scheduling. A world/draft latch suppresses recursive
maintenance throughout this sequence, including callbacks on another pile.

A pile Destroy2 veto still reaches redrop. Ordered ground queries can select
that same empty pile and directly reinsert its survivor. Direct native insertion
consumes the original removal continuation and emits Insert21 without adding
Get4, Transfer32 or NoDrop checks. Ordinary Food/Generic/Written and Gold retain
their separate source checks, insertion and merge behavior. All effects use the
same transaction and spatial journal as the outer Take/transfer.

Some script mutations remain explicit boundaries. A survivor destroyed by
Remove28 can complete a reached ground fallback, whose native placement is a
no-op and consumes its removal continuation. A reached direct insertion of an
already-destroyed survivor, or live reparenting that invalidates its original
continuation, faults the transaction. These cases never fabricate an empty
query or force a fallback. Worlds without authenticated loaded ground services
also refuse a reached singleton redrop. Current checkpoints use rules v75 and
schema54, rejecting older rule and schema identities.

## Verification boundary

Focused checks cover partial and whole drops, veto fallthrough, cache changes,
fresh restoration, rollback, pending holder travel, source admission, grid
occupancy, decay, private client capabilities and stale acknowledgement handling.
Real Source-map idle checkpoint regression also passes.

Eight joined pile-maintenance tests use owned encoded PRO/MOB/SEC/MES/ART
suppliers loaded through the real map loader and startup inventory. They execute
the real script engine, ownership, source grids, draft ground queries, reference
universe, spatial journal and common world commit. They witness both ordinary
and Gold survivors, same-pile veto reinsertion, empty-pile veto/removal, a
Remove28 destruction, explicit refusal of destroyed direct insertion, and late
world-commit rollback followed by a successful retry. Hook traces check that
survivor Remove28 and pile Destroy2 precede the outer item's Remove28/Insert21.
Those eight cases retain their owned integration scope. The subsequent
[ordinary-item delivery](re/ORIGINAL_ORDINARY_ITEMS.md#verification) passes an
actual Source Food10077/Gold scenario with pile-held, ground and PC-held
checkpoint files restored in the same and three fresh servers, followed by
continued transfers and Walk. Its sole setup is a genuine host item birth;
natural campaign acquisition, arbitrary retail singleton scripts and native
Container GUI acceptance remain separate.

The editor-file census proves records and allocations, without certifying native
load chronology. A separate modern initialization policy observes successful
`Sector.addEntity` placements, joins them to genuine source records and allocation
leases, and requires complete SEC coverage, including empty sectors. It preserves
source F20A0 ordering within the observed sequence. It grants no native history,
TEMP_ID, instance-cache, or spell provenance. The lighting bootstrap advances
reference and ground generations together without reinserting existing objects.

The private Gold test module supplies birth terrain for all 13 loaded original
SECs and explicitly declares the original Container3043 lighting template.
The real Source-map RPC scenario passes partial and whole Drop, Pickup with and
without merge, two-drop pile creation, private Inspect/Take, empty-pile removal,
stale revision and observer refusal. It saves both held and ground Gold, walks
away, restores in the same server, and restores ground Gold in a fresh server.
Restored movement and observer publication also pass. A complete 27,140-file
census and all eight protected public saves are verified before and after it.

Stock refresh (native type 22) and item decay (type 25) share the saved scheduler
queue. Each adapter validates its own events; ScriptEngine validates the complete
typed event schema. A real mixed-queue regression preserves both event types
through restore and rejects malformed stock and decay events.

Run the private integration when its separately staged retail module exists:

```sh
node scripts/with-local-tmp.mts env OPENARCANUM_SOURCE_GOLD_GROUND=1 \
  NODE_OPTIONS='--max-old-space-size=512 --max-semi-space-size=8' \
  prlimit --data=1610612736:1610612736 --core=0:0 -- \
  timeout --kill-after=5s 330s node --test --test-isolation=none \
  @openarcanum/agate/tests/authority-source-gold-ground.test.cts
```

The native Electron check also passes at the default 1280×900 viewport: native
text input selects seven Gold from the actual 400-Gold starting pile, Drop
leaves 393, and native ground selection/Pickup returns the held pile to 400.
The newly published object loads `Original/item/g_coins00`, frame 0/North, using
its actual 18×17 texture. Tile and sector registration, stage attachment,
visibility and on-screen bounds pass. Its public replica has Base/Visual only,
without authoritative Item/Gold components or a public quantity. The session
and map/script epochs remain unchanged, and idle frames do not replay transfer.
The report records no game/renderer errors or failed requests. Main and renderer
V8 limits were measured at 562,036,736 bytes, with 1.5-GiB data limits.

This native check covers the amount input and Ground selection controls. It does
not certify sprite clicking, the Container GUI branch, or retail raster parity.
Retail content and reverse-engineering artifacts stay local.
