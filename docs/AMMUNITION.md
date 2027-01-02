# Ammunition

This work adds the ammunition services needed by ranged combat. Ranged combat
is not enabled yet. The native arithmetic and callback order, editable script
API, four original creation templates and construction metadata have focused
test coverage. Configured Source worlds now construct the quantity owner and
join its checkpoint and read-only private inventory paths. A real original-data
scene passes public Save/Load for a held normal stack, including a fresh server
process. Copied NPC inventories also pass retained and fresh-server checkpoint
restoration, including inactive copies and saved positions across sectors.
The supported Source profile also passes real existing-pile native consumption
and transfer, private notification ordering and failure cleanup. New-stack
insertion, active native movement integration and ranged combat remain in progress.

## Identities and source data

| Type | Script name  | Native cache field | Basic prototype | Serialized PRO identity |
| ---- | ------------ | ------------------ | --------------- | ----------------------- |
| 0    | `arrows`     | 233                | 7038            | 7058                    |
| 1    | `bullets`    | 234                | 7039            | 7059                    |
| 2    | `powerCells` | 235                | 7040            | 7060                    |
| 3    | `fuel`       | 236                | 7041            | 7061                    |

These pairs are verified against the supplied executable's literal tables and
the four complete original PRO records. The serialized identities are not
inferred from object descriptions. See [prototype identities](formats/PROTOTYPES.md).

`OriginalAmmoBirthContent` loads a separate, byte-backed catalog. It checks all
four PROs, their complete parser records, four item MES tables, selected ground
and inventory ART frames, attachment metadata and the captured terrain catalog.
It does not widen the existing 39-template inventory-recipe catalog. A copied
template or a numeric ammunition type does not grant creation permission.

All four supplied PRO templates start with quantity 10. Creation records the
requested construction quantity before allocating the object and creating its
inventory record. The prototype stays unchanged. The construction quantity is
historical provenance; subsequent quantities belong to the ammunition owner.

## Script API

Server scripts can use `ammunitionTypes.arrows`, `.bullets`, `.powerCells` and
`.fuel`, together with:

```ts
const available = ctx.game.ammunitionAmount(ctx.triggerer!, ammunitionTypes.arrows)
const consumed = ctx.game.consumeAmmunition(weapon, ctx.triggerer!, 1)
```

`consumeAmmunition` defaults to one use. `discardAmmunition(weapon, actor)` asks
the native service to discard the entire selected quantity.
`transferAmmunition(from, to, amount, type)` uses the same authoritative draft;
a null source explicitly requests creation and a null destination discards.
These are trusted module APIs, separate from imported SCR opcodes. The running
server refuses them when the required native execution capability is unavailable,
including profiles that expose only quantity, checkpoint and private inventory services.

Reads see earlier writes in the same transaction. Insufficient ammunition
returns `false`; unsupported state and invalid capabilities fault the whole
transaction, even when script code catches the exception. Client contexts expose
no ammunition mutations. Errors retain the script row and the readable API's
name without borrowing a preceding operation's SCR opcode.

## Verified native behavior

The supplied executable's routines `00465820`, `00465870`, `004658E0` and
`004B65D0` are the primary basis for `OriginalAmmunition`:

- Leaderless NPCs bypass consumption before the weapon or pile is read. A
  weapon with ammunition type 10000 also bypasses consumption.
- A critter reads its literal cache. It does not first search its physical
  inventory or reject a destroyed but still allocated pile. Containers prefer
  the first matching basic prototype outside hotkey locations 2000 through 2009;
  if only hotkey matches exist, they return the last one. The dense count is
  read once and each visited location is read before its basic prototype.
  An Ammo object reads its own quantity.
- Ordinary consumption multiplies weapon consumption by count using signed
  32-bit arithmetic. Full discard reads the current quantity instead.
- Exhaustion calls normal object destruction. A Destroy script can veto it;
  exhaustion does not first write quantity zero.
- Transfer captures the source quantity before Insert21, ignores that hook's
  return value, performs the debit/destruction, then resolves the destination
  again. A missing source pile does not by itself prevent destination credit.
- The consumption wrapper ignores the transfer routine's boolean result.
  These two outcomes must remain distinct.
- Physical removal clears the holder's cache field selected by the removed
  ammunition subtype, even when that field contains another ID. It does not
  clear other fields or another actor's aliases.
- `00466D60` performs animation/UI notification; it is not cache repair.

The port's quantity owner admits nonnegative signed 32-bit quantities, including
live zero. Arithmetic outside that supported domain faults rather than clamps.
Freed, reused or inactive future allocations fault when a cached reference is
read. Destruction and allocation lifetime remain separate.

## NPC construction and persistence

NPC copies have immutable original ancestry and a separate construction recipe.
The recipe records the current dense child list, ammunition quantities and
literal cache fields. Consuming the seed's arrows must not make a later copy
recreate the original stack. Existing copies retain their own construction
history when the seed changes.

The current recipe accepts all six original non-ammunition children and an
optional original ammunition child. New item identities inserted into the seed
need a genuine birth-provenance extension before that mutation is admitted.
The generator's own snapshot version is 4. This metadata does not independently
authorize restored objects, references or inventory ownership.

The complete save/load composition must restore quantities, cache fields,
inventory, creation history, allocation lifetimes and references under one
registration. It is not enabled by merely adding a quantity to checkpoint JSON.

## Restoring saved ammunition quantities

Two genuine service fixtures now restore a normal stack at saved quantity 34
while retaining its immutable construction quantity 37. One reactivates the same
retained allocation; the other restages it in a fresh fixture. The real source
carrying capacity is 4000: saved weight fits exactly, while substituting the
construction quantity would weigh 4001 and wrongly refuse. Source, inventory,
Gold, birth history, allocation and Reference services participate in the same
restore. Unmanaged initial Ammo and NPC cache rows keep their original Source
state, records and allocations and stay outside the mutable Ammo partition.

A private prepared weight view selects saved quantity only for the exact
validated restore. Full Source checks still read current or construction state
before apply. The view grants no native or draft execution and expires on apply,
undo, publication, discard or supersession. A conservative change hint joins the
single Ownership transaction so quantity/cache restoration invalidates inventory
once; v1 also dirties no-op Ammo loads. The brief old-active/new-inactive gap has
an authenticated read-only metadata scope, without weakening native guards.

Focused checks reject a saved quantity of 37 when its weight exceeds capacity,
then successfully retry the valid image. Late faults after Reference activation
restore quantities, RNG, inventory revision, records, allocations and pool use;
fresh retries succeed. Tests also keep native reads and invalid drafts blocked
during the metadata transition. These checks and the strict engine compilation
pass. They establish service restoration. The running-world checks below add
public Save/Load evidence for the supported fixed and held normal stacks.

`AuthorityServer` now constructs the actual quantity/cache owner when the
authenticated ammunition catalog and its Merchant, Generator, normal-birth,
inventory, Reference and script-coordinator services are present. Worlds without
that profile retain a null owner. The running checkpoint composition includes a
mandatory ammunition image or null under schema 65 / rules v90 / protocol 23,
with the same private saved-weight and single Ownership dirty join. Construction
of this owner alone grants no native callbacks. A separate startup factory
binds the actual Source, Reference, script, animation and private-presentation
owners only for the supported profile described below. Other profiles continue
to refuse unsupported mutations.

A 3,420-entity original-data scene now passes the real authenticated owner Save
and Load commands for a newly born held stack. Trusted workshop initialization
creates quantity 37, changes it to 34, saves, changes it to 31 and loads 34 again.
The same-host load retains its exact allocation and lease. A separate fresh
process loads the same saved bytes and reconstructs the stack without a synthetic
birth. Both preserve every saved JSON value and array order, the construction
quantity 37, literal PC cache and script RNG. Carrying weight returns to 8.

These checks found and fixed the legacy AI-registry type list that excluded
genuine Ammo births. All existing Source service, registry, declaration,
prototype and allocation checks remain; this admits item membership without
granting an NPC brain. A focused regression also refuses a foreign registry,
uninitialized service, forged membership token and changed object type.

## Copied NPC checkpoints

The same original-data scene now uses genuine server frames and the original
generator to create an NPC and its seven inventory objects. Its copied arrows
retain construction quantity 20 while the quantity owner saves and restores
17. The original seed pile remains at 20. The copied critter retains the
original literal cache alias to that seed pile, separately from its physical
copied inventory. These quantity changes use trusted initialization; they do
not establish native consumption.

Loading a pre-birth checkpoint retires the generated graph while retaining
its eight allocations. Loading the later checkpoint reactivates those same
allocations and restores quantity 17, inventory, references, generator state
and script RNG. A separate fresh process also loads the inactive checkpoint
first and then the active checkpoint. Inactive native reads refuse, and the
original and inactive copied arrows both survive in their shared tile bucket.
The full saved JSON values and array order match, excluding only savedAt.

A separate checkpoint setup moves the held copied arrows 64 tiles into
another sector and saves offset [3, -2]. Both the current server and a fresh
process install that saved position through the actual restore transaction,
preserving quantity 17 and construction history 20. The checks use no direct
entity, Source or tile writes. They do not establish a gameplay movement,
drop, pickup or public RPC path.

Inventory restoration owns copied ammunition placement once. The saved
capacity check reads the PC entries from that already validated physical
transaction rather than preparing another placement transaction. Its private
selection is bound to the exact input and world and expires on an apply
attempt or undo. Changed inputs, forged contexts and stale selections refuse;
a provider failure retains an independent input-change failure. Prepared
identity checks allow staged allocations while full installed-registry
checks remain mandatory when applying the physical transaction.

A failure injected into the actual birth finalizer after all eight pending
allocations also passes cleanup checks: the complete accepted checkpoint and
pool usage return to their prior values, temporary Source scopes and allocation
handles stay revoked, and the original NPC and its seven children keep their
leases and Reference rows. A later real frame reuses all eight discarded pooled
objects under new allocations, then passes the retirement/reactivation checks.
The test harness defers one generator call to observe failure and retry; it
does not change the production policy that stops the server on a frame fault.

## Running native operations on existing piles

The server binds a genuine native service once, after its world services are
installed. It supplies object and party-leader reads, selected original weapon
fields, reviewed stock-container lookup, Insert21 dispatch and inventory-change
notifications. Stable Source paths resolve through actual ownership and
Reference services; they are not assumed to equal runtime object IDs. A copied
context, fake service, changed allocation or expired draft grants no operation.

This profile uses the real shared animation scheduler. Inventory notifications
follow the original 466D60 / 436FA0 path: an absent goal changes no animation
state; a matching supported generic Run sets bit 0x80 on its actual common-pool
payload. It does not immediately change the frame interval, deadline, path,
process or scheduler. Duplicate notifications retain their original call order.
The small speed operation owner stays alive while the real Queue work holds its
grant, then releases it on publication, undo or discard.

The normal 4305D0 movement update consumes the refresh flag and invokes the
42EE90 cadence calculation. Original assembly preserves the first word at
row + 0xcf8 while writing the interval at + 0xcfc. The current continuation model
stores the interval and its accepted scheduling bases; it does not invent a
separate field for the unmodeled native word. A byte-backed Source fixture now
follows the genuine 4305D0 callback: it consumes the flag, applies the exact next
ART frame and private movement offset, preserves the paused deadline, and uses
the accepted time base for the ordinary control/schedule continuation. An
injected late failure restores that complete state and RNG before an honest
retry. Imported Base.offset remains immutable evidence throughout. The
[movement registry test](../@openarcanum/agate/tests/authority-source-npc-movement-registry.test.cts)
uses one known Human/speed10 input profile. NPC Dexterity and Strength in this
profile remain reviewed Source captures. Current inventory weight is read from
its genuine owner, but a dynamic weight-change-to-speed witness is still pending.

Other matching animation lanes and separate PC/NPC motion owners still refuse.
The flag-only operation cannot share a draft with a Run request, step or
equipment-maintenance boundary. Creating or appending a new destination pile is
also unsupported. These refusals poison the complete transaction, including
earlier valid effects, even if script code catches the exception.

A real original bow, prototype 6117, now consumes three arrows from a
registered held stack: quantity 37 becomes 34 and carrying weight 9 becomes
8. Its construction history remains 37, the original seed pile remains 20,
cache aliases and RNG stay unchanged, and the bow retains its original
holder. This is a native service check using a real weapon reference, not an
equipping, attack or projectile implementation.

Existing-pile transfers also pass in both directions between the PC and the
original NPC. Counts 37/20 become 34/23 and then return to 37/20. The actual
Insert21 lookup has an empty binding and uses its normal default result. Each
direction produces the original two recipient callbacks and three private
journal stages: two for the PC and one for the NPC. Parents, positions, cache
aliases, construction records, allocations, Reference rows, pools and RNG
stay unchanged. Requesting 38 from the available 37 returns false without
insertion, quantity, journal or wire effects.

Native refresh stages remain buffered until commit and the server publishes
the matching snapshot. A real private inventory roundtrip before publication
sees the committed count without receiving an invalidation. Publication then
drains the stages and emits the existing owner-only invalidation with the
server network revision and script epoch. The existing client refreshes its
own inventory and clears stale container inspection; it does not automatically
reinspect the container. Native buttons, hotkeys and full renderer parity are
not established by these socket and private-parser checks.

The whole native operation, including Owner Source reads between individual
providers, participates in shutdown retirement. Stop revokes new operations
immediately and keeps Source, journal and cache resources alive until the
synchronous draft has discarded its work. Real-data tests stop at the first
Source read, between native providers, and after notification stages are
prepared. All restore earlier quantity 41 to 37, discard RNG draws and
presentation stages, retain allocation identities and finish clean teardown.

Shutdown also discards returned but unused prepared transactions while their
Source, Reference and journal services are still alive. The Engine marks each
transaction rolled back before invoking cleanup, blocks reentrant mutations,
and makes a later commit attempt stale. A real-data check preserves physical
quantity 37 while discarding staged quantity 34 and an unused RNG draw, leaves
no notification, and completes teardown. This path does not discard committed
transactions. Terminal cleanup of a retained committed-but-unflushed trusted
transaction remains a separate lifecycle gap; ordinary inspected public command
paths commit and flush synchronously.

A separate caught operational failure after those notification stages also
discards its work, keeps the service usable and permits a real consumption
retry to 34. ScriptError now retains the original Error/AggregateError cause
chain for diagnostics. Cause remains nonenumerable; existing client error
projections and script row/operation attribution stay unchanged.

Public Save/Load also passes after actual native consumption. The server
creates and registers the held stack at 37, consumes to 34 using the original
bow, saves, consumes again to 31 and publicly loads 34. Construction history
remains 37 and the same allocation survives. A separate fresh server loads
the saved bytes, natively consumes one arrow to 33 and loads 34 again, retaining
its reconstructed allocation. Both retain every saved JSON value and array
order except savedAt, RNG, caches, source pile 20, owner/observer privacy and
snapshot-before-invalidation ordering. Native execution remains bound after
the loads. These checks use the real public checkpoint and inventory commands.
They also pass with the Run-notification v2 content marker. Those checks used
schema 64/protocol 22. The current schema is 65/protocol 23; older schemas and
content identities are rejected. The explicit paused native combat profile now
joins ammunition with attack/projectile/fidget/damage restoration; see
[the Server integration](re/ORIGINAL_NATIVE_COMBAT_CHECKPOINTS.md#public-server-integration).

## Read-only private inventory

Supported owner-private Ammo rows carry quantity and subtype from the defining
quantity-owner projection, never a raw ECS fallback. The parser requires the
`original-ammunition-v1` tag, subtype 0 through 3 and quantity 0 through signed
31-bit maximum. The UI always displays an Ammo count, including zero and one,
with Arrows, Bullets, Power cells or Fuel. Committed private invalidation uses
the existing authorized refetch and stale-response protections.

This metadata grants no Take, Take All, Put, Drop, Use or Equip operation.
Public Base/Visual replicas still omit quantity, subtype, holder and cache data.
The real Source-backend checks receive and parse the actual private inventory
ACK, verify snapshot-before-invalidation ordering and confirm that an observer
cannot request inventory or receive private invalidations. The never-public held
identity is absent from complete owner and observer public frames; the four Ammo
templates contain only Base/Visual data. All 175 Electron UI tests now pass,
including rendered subtype labels, zero/one counts, detached updates and the
absence of unsupported Ammo actions. This tests the inventory component; a
complete original-data game renderer and native UI callback witness remain
separate. These UI checks use trusted setup primitives; the separate native-service
checks above establish consumption and existing-pile transfer.

## Verification and remaining integration

Focused checks currently cover native control/callback flow, script commit and
rollback, actual four-template creation with quantities 37 through 40, rejected
construction receipts, late creation failure and retry, historical recipe
isolation, depleted recipes, and real staged graph disposal. Existing inventory,
merchant, prototype and NPC-copy regression cases also pass. Engine and test
sources pass their configured TS7 checks; engine sources use strict mode.
The finite quantity owner is also tested with actual pooled objects, Source
intake, references, inventory and script transactions. Those cases cover
same-draft weight changes, an actual Destroy2 veto, a later failure observing
already-applied ammunition before undo, and freed/reused cached allocations.
Their source bytes and notification marker are authored fixtures, not retail
gameplay or native UI acceptance.

Normally created ammunition is also tested with the actual quantity owner,
inventory, Source and Reference services. A stack starts at construction quantity
37 and reaches 34 in the same draft; commit installs that quantity while the
prototype remains 10 and the birth history remains 37. Complete undo and a fault
after Reference activation restore the registry, inventory, pools and script RNG;
retry and publication then succeed. This fixture loads the four original
PRO/MES/ART suppliers with independently authored MOBs and terrain.

An explicit initial-seed profile also validates the original NPC's arrow stack
without adding a `Dynamic` flag. Its inventory-room calculation reads pending
quantity changes from the same draft and uses the genuine Gold inventory owner.
The actor validator recognises constructor-owned AI/movement and empty waypoint
objects while retaining complete checks of the original fields.

Public ammunition replicas now use the existing Base/Visual-only item path.
They do not inherit an already loaded gameplay prototype, Ammo quantity/subtype,
inventory parent, cache or script attachments. Focused checks cover publication,
isolated allocation, client placement and atomic refusal of modified Ammo type
buckets during apply and rollback. Native artwork and UI acceptance remain
separate from these authored presentation tests.

The [original ranged-combat core](re/ORIGINAL_RANGED_COMBAT.md) now preserves the
release/impact split and the native debit order, including the trained Bow
two-projectile path with one ammunition use. Its kernels and read-only Source
weapon inputs are verified separately; the actual attack-slot and projectile /
damage lifetime owners are still integration work.

Still required before claiming playable ammunition support:

- Dynamic weight/speed changes on a running NPC, separate PC/NPC motion
  profiles, and terminal release of committed-but-unflushed trusted transactions.
- Physical removal, stack merging and native animation/UI consequences in the
  same transaction as quantity and cache changes.
- Running-world save/load after native destruction and new-stack insertion.
  Existing native-debited stacks, copied and inactive future copies,
  retained/fresh restoration and late-failure undo have the bounded checks above.
- Original-data game inventory rendering and native UI callback verification,
  followed by ranged attack/projectile integration with the same
  authoritative RNG, resource and action transaction.

The original code/data, converted retail content and local reverse-engineering
receipts remain private. The SDK, independently authored implementation and
owned examples remain redistributable under the project license.
