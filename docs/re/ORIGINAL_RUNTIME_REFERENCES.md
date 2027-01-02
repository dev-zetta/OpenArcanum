# Live object references

`AuthorityRuntimeReferences` gives one loaded server world a single object
handle pool. `AuthorityReferenceUniverse` reviews the complete real ECS
registry: original source instances, the controlled PC, other converted initial
objects, startup inventory, copied NPC graphs, born items, Containers and Gold.
It rejects unclassified allocations and conflicting lineage claims.

Authoritative Managers expose immutable ordered membership generations; see
[the entity registry contract](../AUTHORITY_ENTITY_REGISTRY.md) for write ownership,
transaction phases and the limits of membership stamps.

Initial source identities retain all 24 serialized ObjectID bytes. The compact
adapter separates a selected real allocation from metadata-only source rows;
metadata does not grant permission to execute an object. Exact Manager
allocation leases and component/prototype identities prevent an object with a
reused string ID from inheriting an older object's authority.

Modern allocations use a separate `modern-object-id-v1` codec. Its saved world
namespace, stable lineage and activation incarnation determine its ID. The
namespace is restored from a checkpoint; it is excluded from content identity
so a fresh server can load that checkpoint. This is a modern persistence
format, not a reconstruction of the original engine's bootstrap handle order.

An inactive retained birth has no executable reference. Reactivation renews
its handle and modern ID. Off and Destroyed are different from inactive:
they do not, by themselves, release a pool slot. Reference capture preserves
the original null/Destroyed write behavior, including unwritten padding.
Lookup returns an explicit execution capability or metadata-only result.

## Transactions and checkpoints

The ScriptEngine final-world participant prepares after all birth and ownership
drafts have been sealed. Its normal draft is already revoked. All preflight
checks run before physical writes; reference state applies after registration,
ownership and host metadata, and rolls back before those participants. NPC
generator births use the same ordering through their outer transaction.
Generated script attachment registration leaves roster installation to that
outer owner.

The final `ownershipUniverse` and `goldOwnershipUniverse` have separate roles.
The first carries the combined NPC, item and Container candidate. Gold restore
lineage uses only the exact universe admitted by the same `AuthorityGold`
restore service; an NPC or item ownership partition cannot stand in for it.
Live draft classification uses the sealed common item draft, and a world
without a Gold restore candidate reviews its current Gold state. Fixed and
startup piles keep their initial/startup witnesses. Unrelated allocations
receive no Gold lineage grant; stale or foreign Gold candidates still reject.
Publication drops the temporary candidate contexts and reviews the installed
world again. This boundary alone does not establish merchant or spell gameplay.

Direct travel and cross-map ground transfers join the same reference ordering.
Clock-only ticks do not rebuild the roster. Repeated prebirth rewinds preserve
a modern high-water allocation boundary for omitted future objects, so replay
cannot revive an erased future's handle or ID. Modern generation exhaustion
rejects before publication; the separately tested native pool retains its
original wrap behavior.

A prepared reference participant can capture or recapture notification slots
after its own state is installed and before publication. Lazy current-ID,
modified-bit and cache writes then belong to that same reversible candidate.
They keep its undo lease current, while unrelated mutations still expire it.
A later participant failure can restore the prior registry overlay and cache
along with queued records. Capture faults retain their completed prefixes
inside the candidate until the outer transaction rolls back. This API does
not enable a notification scheduler or grant the full position handler.

The registry's checkpoint **43** / rules **v60** increment (suffix
`object-terrain-runtime-references-source-ground-order-light-population-v60`) introduced
private version2 `objectReferences`, including
the pool, exact source IDs, current IDs, TEMP_ID provenance, modified state,
world-global cache journal, modern namespace and activation state. Restore
joins the same staged registry used by all birth and ownership services. It
installs after final object placement, followed by source links; undo reverses
links before references and physical placement. Current checkpoint **49**
retains that reference format. The protocol15
public snapshot does not disclose this registry or hidden inventory identities.
Older checkpoints are incompatible.

The current schema also requires private `sourceGroundOrder` state, or null
when that profile is absent. Its ordered operations share the final allocation
candidate instead of deriving membership from the final pose. The live
composition covers admitted movement, item effects, NPC generation and
checkpoint restoration. See the current [source-order verification](ORIGINAL_SOURCE_GROUND_ORDER.md#verification);
the reference receipt below describes its earlier accepted increment.

The local checkpoint store admits at most 40 MiB. Reads allocate from the
checked file size and reject observed file changes; small worlds do not reserve
the full maximum buffer.

The content capture can pin the initial loaded JSON prefix before startup
without closing the final content identity. Startup objects therefore cannot
be relabeled as initial source allocations.

## Reviewer receivers and adjacent validation

Registration reviewers receive only their documented body and optional opaque
request. References invoke them with an undefined receiver through captured
`Reflect.apply`; explicitly bound functions keep their chosen receiver. Private
registration Context and Work objects never become a reviewer's implicit
`this`. Ordinary requestless reviews obey the same rule.

Public registration assertions retain state/phase checks followed by full
environment validation. Three internal paths reuse only an immediately preceding
full environment check across captured operations and private data reads. Their
state/phase checks remain fresh. This is adjacent duplicate removal, with no
validation cache or credit surviving a callback. Independent request-info,
perform, World pre/post, publication and rollback checks remain in place.

All 114 Reference cases and 15 selected Manager, World, light and Source-frame
regressions pass in 129 fresh processes. The old baseline fails the new strict
receiver regression, while its explicitly bound receiver control passes.
A separate instrumented genuine revision request enters the environment
validator 12 times before the change and 8 afterward. Those are local fixture
function-entry counts. The [full original-data result](ORIGINAL_NPC_PICKUP_INSERTION.md#immutable-entity-membership-and-reference-validation)
records their limited performance effect.

## Original static predicate

Reference capture `00443EB0` calls `0043D990`. The latter returns false for
Container (2), Projectile (4), item types 5–14, PC (15) and NPC (16). For the
remaining types it returns whether FLAGS bit `0x2000` (Dynamic) is clear. This
is not interchangeable with a type-only dynamic helper.

The retained executable export is
`local-data/research/original-merchant-runtime-2026-10-15/generator-birth-world/0043d990.c`
and `.asm`. Their SHA-256 values are respectively
`941f3712b00f750aa0ea6cde175a22501eb7475a02ea2bd7bb4cdfa004edcdd5`
and `b328428ab42e083da2a8f580ec9a298eede4460c9bb1c20be365ffdb45fb7a0a`.

## Remaining position-event work

The isolated type32 queue now has a separately versioned modern checkpoint
format preserving ordered main/pending lists, due times, current references,
next ID, clock and fault state. It is not an ordinary native save format and
is not yet a live server event lane.

The [complete refresh coordinator](ORIGINAL_POSITION_REFRESH.md), shared numeric
render-word service and private ordered presentation journal now supply further
host machinery. Live admission still needs authoritative selected detail and
requirement previews and an explicit scheduling policy alongside script timers.
Population lights now join the genuine final registry through the [light batch](ORIGINAL_OBJECT_LIGHTS.md); that alone does not enable the queued handler. The recovery service below supplies genuine
queries over admitted already-loaded sectors; sector acquisition and eviction
remain separate missing services.
The live reference registry is a prerequisite; it does not claim those stages
or Wine parity are complete.

`00407EF0` now has mutable current-ID storage separate from immutable source
bytes. A source-null static object initializes its positional ID once, using a
genuine source-history TEMP_ID and explicit current numeric map binding. Later
movement does not recompute that ID. Missing history remains unsupported;
arbitrary source ordinals cannot serve as fallback. GUID creation still uses
the explicitly named modern codec, not a claimed native GUID algorithm.

Editor source worlds may now opt into the narrower
`captureOriginalStaticTemporaryIds` certificate. It authenticates the original
initial-row owner and complete base SEC census, requires every serialized
ordinal exactly once, and supplies only that SEC read counter. This supports
lazy static ObjectIDs and Portal goal notifications without claiming native
mobile/Find ordering, bootstrap chronology or commuted source-cache insertion.
Copied/foreign certificates reject, and a disposed source owner revokes reads.
Capture rollback removes the lazy ID/cache prefix; fresh restore checks the
saved TEMP_ID against the same genuine counter. The full SourceHistory policy
remains separate. See [Native Door integration](ORIGINAL_PORTAL_ACTIONS.md).

The global sorted cache preserves exact retained padding and stale-handle
aliases. Reverse lookup uses the first matching entry in native comparator
order. A reverse miss requires explicit caller scratch bytes because the native
leaf only writes the null tag. It never invents zero padding.

`lookupCurrent` remains a deliberately map-scoped modern cache reader.
`lookupNative` implements the distinct `004E50E0` order: return a valid global
cache hit before map checks, otherwise admit a positional ID on the current
numeric map, query with mask `0x2000B`, match the first signed TEMP_ID, insert
the requested raw ID, clean up, then look up the cache again. It does not add
a second native validity check after reinsertion. Returned metadata handles
still require `resolve` before executing anything on an ECS object.

`validateNotification` binds saved-reference recovery to this lookup. A
nonzero saved LOCATION first runs and cleans up its separate `0x3FFFF` warmup
query. The positional fallback may then acquire a second query; a cache hit
does not replace the preceding warmup. Destroyed suppresses validation; Off
does not. Recovery cache insertions are immediate committed prefixes, retain
all 24 requested bytes, and survive a modern checkpoint independently of the
object's current ID. Their journal provenance requires the source allocation's
genuine TEMP_ID; unknown modern TEMP_IDs are unsupported.

`AuthorityStaticReferenceQueries` requires the actual paired reference registry
and `AuthoritySourceGroundOrder`. It materializes their maintained loaded list
in order with ordinary exclusion mask3. It applies neither an Inventory nor
an extra LOCATION filter. An empty covered tile still owns one acquired query
sector. Opaque tokens release their detached results and private pin bookkeeping
even after allocation-table replacement. The diagnostic counters describe
these modern admitted lifetimes, not native global counter storage.
Unacquired or out-of-bounds sectors fail explicitly; there is no empty-result
fallback, native cache loader/evictor, or reconstruction from final ECS poses.

`OriginalSourceHistory` replays supported complete mobile streams and ordinary
base SEC reads, including Find prepends, sector-local folds and Inventory
insertion filtering. TEMP_ID is the exact base-stream ordinal. Its distinct-key
certificate proves that the final mapping for its certified raw-GUID subset
commutes across SEC partitions; it does not invent a global acquisition chronology. PRO bootstrap,
native allocation order, animation/event effects and live dynamic link history
remain outside that certificate. Unsupported legitimate source profiles retain
the existing modern services without acquiring native-history authority.

The host's initial current-ID overlay starts from the serialized source IDs as
an explicit modern initialization policy. It does not prove that a serialized
NULL remains the native current ID throughout bootstrap. Animated SEC insertion
can synchronously capture references through
`0044D520 → 0044D540 → 0044D730 → 00443EB0`, potentially initializing a positional
current ID and cache alias after TEMP_ID assignment, before a queued animation
callback runs. The retained bodies are under
`local-data/research/follower-orders-2026-10-15/0044d540.{c,asm}` and
`details/0044d730.{c,asm}`. Fresh primary closes the reached `0044C840` goal
initializer and `0044C9A0` predicate: on valid inputs they update only the active
goal counter and, when needed, a pointer inside the animation run record. They
do not mutate object fields, loaded/Find links or cache entries. This closes
that immediate initializer effect; the preceding reference captures still
prevent a claim of complete native cache/current-ID initialization or bootstrap
chronology. The report is
`original-ground-queries-2026-10-17/original-goal-initialization-primary-attempt1/report.json`
under `local-data/research/`, SHA256
`f9f3f7a6116296cba27b46bf8dbb885d658557029d379719b19e0f7ea794f54e`;
its clone finalizer records unchanged originals.

The [private Examine panel](../OBJECT_EXAMINE.md) supplies a usable modern
description feature. Complete native selected detail/requirement services,
sector loading and a live event scheduling policy are still required before
enabling the native queued refresh host. Opted-in population lights now join
reference/ground commits and fresh restoration through a complete batch. Recovery is exercised with genuine
world allocations; it does not by itself enable that event lane.

## Verification

The candidate-owned capture increment passed **612 tests across 27 fresh
processes** and the full TS7 build (1,110 authored files / 2,410 scripts).
New cases cover source-null positional initialization, cache and padding,
current pose/map, unsupported TEMP_ID history, capture-prefix faults, stale
candidate revocation, a genuinely staged newborn, and real queue/reference
rollback after a later ScriptEngine failure. These tests grant no live
notification32 profile. The consolidated private receipt is
`local-data/test-results/2026-10-18-loaded-selection/verification-attempt1.json`.

The earlier recovery/presentation/selected-requirement increment passed **568 selected
tests across 24 fresh files**, with zero failures, skips, cancellations or TODOs.
It includes actual source-history/Manager allocations, cache aliases restored
through genuine reference transactions, query cleanup, forged-owner rejection,
disposed validation, optional client FIFO lifetimes and existing authority,
travel, checkpoint and network regressions. Peak focused-test RSS was
368,620 KiB under the unchanged 512 MiB heap / 8 MiB semi-space / 1 GiB data cap.

The complete TS7 production build passed for **1,099 authored files** and
**2,410 script modules**. The built Bates gameplay/checkpoint run passed in
94.037 seconds with no application errors or failed requests and a stopped
local server. It used the default graphics driver with the five established
scheduling switches. All **7,825 source/data pins**, script suppliers, original
executable bytes and nine original Ghidra project files were rechecked. The two
accepted new exports close nine selected-requirement bodies; the partial first
cost export and corrected fixture failure remain preserved.

Receipt:
`local-data/test-results/2026-10-18-reference-recovery/verification-attempt1.json`,
SHA256 `0382382654b7d68872799191ea361274b2ca973ec69d2fa094948222082a0cb5`.
This does not establish a live complete type32 host, sector acquisition/eviction,
native bootstrap or retirement chronology, a full repository/UI test run,
Wine gameplay/pixel parity, or hardware performance. The optional presentation
profile remains unadvertised by the live server.

The earlier source-history/current-ID/Examine increment passed 711 selected
tests across 57 fresh files and the full TS7 production build for 1,077 authored
files / 2,410 script modules. The actual workshop verifies private native-pointer
hover and full inventory/checkpoint gameplay; Bates verifies the original-data
scene with the private system-description supplier. Both have clean application
logs and stopped servers. See [current evidence and limits](../OBJECT_EXAMINE.md#verification).

The preceding reference-registry delivery passed **794 tests across 38 files**, each in a fresh
process with a 512 MiB heap, 1 GiB data cap and 90-second deadline. Source and
test hashes match the consolidated receipt at
`local-data/test-results/2026-10-18-live-references/focused-final-attempt1.json`.
This is targeted regression coverage, not a new full-repository test run.

The production TS7 build passed for **1,051 authored source/declaration files**
and **2,410 script modules** (2,399 private original modules and 11 owned ones).
Bates level2 passed Electron movement, doors, containers, lighting, pause and
checkpoint restore with no application errors or failed asset requests, and
the local server stopped. The run used the default graphics driver plus five
frame scheduling/background switches, without software-renderer overrides.
It does not establish a fix for the earlier unmodified-default frame issue,
hardware performance certification, or native Wine parity.

The build log is `local-tmp/logs/live-references-build-attempt2.log`; the runtime
receipt is
`local-data/test-results/2026-10-18-live-references/bates-default-driver-attempt1.json`.
