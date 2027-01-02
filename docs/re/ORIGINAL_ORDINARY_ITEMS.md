# Original ordinary item actions

Reviewed original whole Food, Generic and Written items now use the original
inventory and ground services for Pickup, Drop, Container Take and Container
Put. This is a separate path from the
[authored ground profile](../GROUND_ITEMS.md) and from
[Gold debit, birth and merging](../GOLD_GROUND.md).

Admission requires the retained source declaration, current object allocation
and the corresponding world services. A renderer template or object type alone
does not grant an action. Public pickup metadata carries
`profile: 'original-item-transfer-v1'`; private inventory rows carry
`transfer.profile: 'original-item-transfer-v1'`. Generic and Written pickups
require this profile. Food without it retains the existing potion path. Gold
retains its quantity-specific capability and receipts.

## Native Drop order

The original executable's complete `461A70`, `461A90` and `461AB0` bodies were
checked in C and assembly. The selected controlled-PC action follows
`461A70` into `461AB0` with radius zero:

1. Capture the original holder before running the item's Drop attachment (5).
2. Run Drop with that holder as triggerer and the item as attachee. A veto
   suppresses removal while retaining permitted preceding script effects.
3. Check the item's current removal constraints, then read the captured
   holder's type. A rejected PC removal returns a private failure.
4. Read the original holder's location after the hook and removal check.
5. Resolve the item's current parent for forced removal. Drop may have moved it
   to a different genuine holder.
6. Run the full `466E50` drop driver at the captured location, including ordered
   queries, insertion, real junk-pile creation or reuse, and reached decay work.

The enclosing script transaction commits ownership, script effects, References,
loaded/Find links and Light together. Unsupported behavior or a fault rolls back
the draft. Publication failures halt the authority before it constructs a
successful private receipt.

A successful Drop does not promise that the item survives its hooks or remains
a loose floor object. The final private inventory is authoritative; an optional
floor receipt must name that same item and match its admitted profile. The
client does not infer success from a fixed before/after item count. Taking from
a two-entry pile can collapse the pile and redrop its survivor through
[the maintenance services](ORIGINAL_JUNK_PILES.md).

## Client lifetime and privacy

Native pickup requires a lease on the actual current presentation allocation
through the entire approach and request. Removal, pooled reuse, component
replacement or a changed pose revokes the action. Looking up a retired item
checks that identity before reading components cleared by the pool.

Receipts must match the request, action, session, map epoch and ownership
revision. Late or malformed replies cannot replay an action. A collapsed pile
clears the client inspection instead of rebuilding an obsolete container.
Container contents and held items remain private to the controlling player.

## Ordinary native Take All

Take All now supports a container whose complete inspected contents have the
ordinary `original-item-transfer-v1` capability: Food, Generic and Written.
The server selects the full current inventory in logical slot order. Clients
send only the container and expected revision. Mixed legacy/native contents,
Gold, ammunition, equipment and potion-specific batches retain their separate
transfer policies.

This is an owned bulk-command policy, built from the original individual
transfer and pile-maintenance routines. It does not claim to reproduce the
retail inventory GUI's bulk semantics. Every native transfer, script callback,
inventory-grid check and decay change shares one authoritative transaction.
A veto, removal/insertion refusal or fault rolls back the entire batch,
including earlier items and pending script effects. Individual Take retains
its existing native veto semantics.

Removing the first of two pile items invokes `463540`, which can destroy the
pile and redrop its survivor through full `466E50`. The batch may follow that
survivor only with a new completion record from the actual same-world
maintenance owner in the same draft, for the exact original item allocation
still at the completed ground pose. Destroyed flags, guessed coordinates,
old completion records and unrelated hook reparenting grant no pickup.

The owner-private response includes the server's ordered selection and actual
final inventories. Native hooks can consume or reparent an already processed
item, so the client validates surviving identities instead of predicting item
counts or destinations. It correlates the response with the request and world
session, rejects stale revisions, and clears the inspection when the pile has
retired. Lost or rejected responses trigger a refresh without replaying the
transfer. Public command results contain no item selection or contents.

## Checkpoints and boundaries

Current checkpoints use **schema 71 / rules v102** and the client transport uses
**protocol 27**. Take All adds no saved field or transport schema. Older
incompatible development saves and protocol versions are rejected.
Saved singleton state includes native births, reciprocal ownership, persistent
References, source-ground membership, typed timers and derived Light.

The supported UI path is local, controlled-PC, radius-zero Drop for the three
reviewed whole-item families. Equipped removal, NPC equipment flags,
`461A90` random-radius placement and deferred multiplayer execution remain
outside this path. A live parentless item after Drop5 requires an unimplemented
native placement continuation and explicitly faults. Destroyed Drop5 targets
still reach the full drop fallback; reached direct insertion of a destroyed
target remains unsupported. Arbitrary Remove28 reparenting and broader item or
travel behavior may also refuse rather than invent an outcome.

Native decay distinguishes a target destroyed before enqueue from one destroyed
later. Type25 captures its object parameter through `443EB0`: an already
Destroyed target becomes a null persistent identity. A timer queued while the
item was live retains its original identity after later destruction.

This implementation does not establish complete campaign acquisition, arbitrary
retail script support, native Container GUI coverage, Wine raster parity or
real-time performance acceptance.

## Verification

The 2026-11-09 Take All checks exercise ordinary native batches, a later item
veto, caught faults, NoDrop/capacity rejection, callback substitution, apply
rollback/retry, genuine singleton completion lifetimes, malformed private
manifests and stale client responses. Gold and potion client regressions remain
in the selected checks. Each fixture file runs in a fresh process with a
512-MiB heap, 8-MiB semi-space and 1-GiB DATA ceiling.

The real 3,420-entity Source-world scenario provisions two genuine Source goods
through their native transfer service as explicit owned setup. Real Drop
commands create a two-item3043 pile; owner Take All, observer/stale rejection,
pile collapse, same-allocation checkpoint rewind and replay then use the actual
server. This proves those interactions, not natural campaign acquisition,
NPC death/kill credit, rendered GUI parity or full campaign playability.
The bounded receipts are under
`local-data/test-results/2026-11-09-native-loot*`. The older results below are
historical evidence for the individual-item paths.

The focused server and client cases cover Drop ordering and refusal, hook
effects and reparenting, destruction, genuine pile collapse, explicit
capabilities, private receipts, stale allocation/session rejection and rollback.
The optional original-world checkpoint scenario uses one trusted creation
through the real source-item birth API; all later actions and Save/Load use
owner/observer RPCs. It checks pile-held, collapsed-ground and PC-held save files
in the same world and in a separate fresh server for each image. Trusted setup
uses Food10077 from basic prototype10057 and does not demonstrate natural
campaign acquisition or original-world Generic/Written checkpoint coverage.

The actual Source scenario passes all six restorations across four server
startups, including resumed transfers and centered Walk with observer
convergence. It takes 324.35 seconds with a 512-MiB old-space cap, 8-MiB
semi-space cap and 1.5-GiB hard DATA limit; measured peak RSS is 810,284 KiB.
All 27,140 supplied files and eight protected public saves match their original
hashes afterward. Source and transport error lists remain empty.

The focused Node invocations currently pass 215 cases: 93 server regressions,
15 joined Drop/maintenance cases, 77 client cases, 29 desktop cases and the
single full Source checkpoint scenario. These are selected invocations rather
than a new full-suite run.

Twelve focused rendered UI cases pass 127 assertions, including the two new
Written/Generic cases, existing Food/Gold controls, and private transfer rules.
The partial-Gold fixture now checks that a private inventory update alone leaves
controls disabled until the real ground-completion event arrives. Current
source/build inputs remain unchanged through the run, both actual heap/DATA
limits are measured and the owned process group exits without forced cleanup.
The unmodified full-suite discovery guard still reports its expected rejection
of a filtered twelve-case run; the focused receipt requires the exact twelve
passing QUnit events and rejects every other error. It is not a full UI-suite
pass.

The final TS7 production build passes, including all 2,399 converted retail
scripts and 12 owned modules. A current native Electron Gold regression passes
five real input actions: start, enter seven, Drop, select the new ground item
and Pickup. The held quantity follows 400 → 393 → 400. Original item rendering
and protocol18 startup pass with empty game/renderer error and failed-request
lists; the reported main, renderer and local-server PIDs are verified exited.
This native scenario does not cover ordinary-item or Container GUI interactions.

Bounded local verification receipts are kept under
`local-data/test-results/2026-10-20-ordinary-ground/`. The focused UI receipt is
`local-data/test-results/2026-10-20-ordinary-item-ground/ui-focused-attempt2/receipt.json`.
