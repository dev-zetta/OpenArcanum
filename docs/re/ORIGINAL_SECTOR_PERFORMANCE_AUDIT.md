# Sector indexing and live Walk performance audit

2026-11-28. This audit compares the local retail executable with the current
authority and a profiled, complete Electron Shrouded Hills alpha route. It does
not change the authority validation or claim a speedup. The executable and
decompiler output remain private under `local-data/`.

## Reproduction and scope

The original `Arcanum.exe` has SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
A fresh, read-only Ghidra headless pass over that exact binary completed at
`004D2CA0`, `004D0540`, `004F20A0`, and `004407C0`; its private receipt is
`local-data/research/2026-11-28-sector-performance/exports/report.json`.
`004D7090` was checked against the existing byte-matched private export.
Addresses below are algorithm evidence, not stable public APIs. The C is
decompiler output and can obscure types and some branch conditions; the data
structure and traversal are clear across the linked functions.

The live run used the existing imported Shrouded Hills and temple data,
seeded melee, dagger pickup/equip, original William Radcliffe dialogue,
temple travel, and a fresh-process checkpoint reload in Electron under Xvfb.
It completed with zero recorded errors. The world manifest SHA-256 is
`36ebd2dfe6c899009738993dcca268d74c0c2dd13f10544489744ebba138f5f3`.
The private receipt and four V8 CPU profiles are
`local-data/test-results/2026-11-28-alpha-sector-audit/live-profile.json`
and `live-profile.*.cpuprofile` in the same directory. Reproduce from the
repository root with a new output filename:

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --travel-restart --campaign --xvfb --profile --data local-data/test-results/2026-11-27-alpha-dialogue-equipment/melee-world --out local-data/test-results/2026-11-28-alpha-sector-audit/live-profile-repeat.json
```

The benchmark launches with the established 512 MiB old-space and 8 MiB
semi-space limits. CPU-profile instrumentation changes timing; compare
unprofiled before/after runs separately, with the same world and limits.

## What the original engine does

| Retail address | Observed operation                                                                                                                            | Consequence                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `004D2CA0`     | Binary search of a loaded-sector index ordered by sector **Y, then X**, returning a hit or insertion position.                                | Sector lookup does not scan all loaded sectors.                                              |
| `004D0540`     | Try the last-used sector index first, then the binary search. On a miss, load into a bounded cache; eviction selects an unlocked older entry. | A locality shortcut plus bounded cache, not sector-wide resorting per query.                 |
| `004D7090`     | Compute a 64×64 sector tile slot as `((y & 63) << 6)                                                                                          | (x & 63)`.                                                                                   | Constant-time access to a tile head. |
| `004F20A0`     | Splice an object into that tile's linked list, respecting `UnderAll`, wall/portal and screen-offset rules.                                    | Ordering work is local to the destination tile and retains tie insertion behavior.           |
| `004407C0`     | On the loaded-sector path, follow that tile head and filter by object flags and type mask.                                                    | Tile queries do not sort the loaded sector. An unloaded-sector fallback has a separate path. |

These findings extend the [earlier original movement source audit](ORIGINAL_PLAYER_MOVEMENT.md#original-engine-invalidation-and-spatial-indexing-audit).
They support event-driven invalidation and spatially local queries. They do
not justify skipping transaction checks when independent code can mutate a
world between preflight, apply and publication.

## How our sector and object indexes compare

`SectorGrid` has a 3×3 active grid and an `lru-cache` keyed by coordinates;
`GameMap` also retains loaded sectors in a map. The declared source region is
enumerated Y then X. The route's 12 Shrouded Hills sectors and one temple
sector fit within the cache's 500-entry limit. A grid hit or map lookup is
constant-time. The grid's active list is loaded in Y/X order; it is not
re-sorted on each movement tick. The current `loadedSectors` map retains
entries even after LRU eviction, so its memory bound needs separate attention
for larger maps. A rectangular grid allocation had its dimensions reversed;
it was corrected separately, with a non-square regression test. The live grid
remains square, so this was not the measured bottleneck.

`AuthoritySourceGroundOrder` stores loaded objects in tile buckets and uses
`insertOriginalGroundObject` to splice a changed object into one bucket.
`queryOriginalLoadedGroundObjects` preserves that order. This matches the
retail per-tile insertion pattern more closely than a sort on every query.
Its validation paths can still scan broad populations. `GameMap.getEntitiesInRange`
scans a rectangle and sorts matches by distance, but the current native
authority route does not call it; its identified consumer is the separate
generic NPC system. Do not replace retail tile order with that distance sort.

## Where the live CPU time goes

The four V8 profiles contain about 136 seconds of sampled authority CPU time.
Inclusive samples below overlap along call stacks and must **not** be added.
They identify the next work, not a precise per-tick cost decomposition.

| Stack or function                                            |    Approximate sampled time | Interpretation                                                                              |
| ------------------------------------------------------------ | --------------------------: | ------------------------------------------------------------------------------------------- |
| `#snapshotForAudience`                                       |            24.7 s inclusive | Rebuilds native item/container and other public projections at each publish.                |
| `#sourceFramePopulation`                                     |            22.8 s inclusive | About 20.4 s is called from the Light `#live` path, outside the selected narrow Walk frame. |
| `#assertPopulationReview`                                    |            21.3 s inclusive | Repeated Reference population review, including broad registry work.                        |
| `readAuthorityOriginalPcMotionInputs`                        |            19.5 s inclusive | Repeated motion input/source checks.                                                        |
| `#validateCurrentAndInventory`                               |            17.4 s inclusive | Builds an ownership census that traverses the map registry.                                 |
| GC                                                           |                 18.9 s self | Allocation and cloning are a material second-order cost.                                    |
| `#assertCacheCoverage`                                       |             4.6 s inclusive | Checks permanent **object-ID** cache coverage; this is not sector caching.                  |
| Named `getSectorFromLocation`, `getSector`, `sectorContains` | about 0.03 s each inclusive | Sector lookup is too small to explain the observed gap.                                     |
| Named Ground tile insert/unlink                              | under 0.01 s each inclusive | Incremental order maintenance is not the main cost.                                         |

The profile contains no sampled `loadSector` work. Sample counts can miss
short functions and native internals, so this is not proof that sector work is
free. It does rule out sector-cache tuning or sorting as a credible primary
fix for this route.

The instrumented run processed 912 motion drafts (759 offset, 70 word, 83
tile) across 193 native movement ticks. Its native movement p95 was 752 ms;
82 same-sector ticks had 707 ms p95; all 202 active ticks exceeded 50 ms.
The adjacent unprofiled route on the same build in
[first-alpha evidence](../FIRST_ALPHA.md#versioned-same-sector-walk-crossings)
had 816 ms native Walk p95 and 729 ms same-sector p95. Profiled and
unprofiled numbers are different measurement conditions, not a before/after
speedup comparison. The 50 ms p95 target remains open by more than an order
of magnitude. The benchmark's renderer-frame interval is a separate metric;
authority tick time is not equivalent to GPU frame time.

## Workers and the next changes

Electron already runs the authoritative server in a child process. The engine
also initializes a `workerpool` wrapper, but no gameplay call site dispatches
work to it. Workers can use CPU cores for independent, pure tasks such as
asset conversion, path search from an immutable map snapshot, or batched AI
scoring. Moving the current mutable authority transaction and full-population
reviews into Workers would add serialization and synchronization without
eliminating those reviews. It could also change commit order, rollback and
deterministic replay. If a worker prototype is justified, use a small fixed
pool, versioned immutable inputs, stale-result rejection, and deterministic
merge on the authority thread; measure transfer cost and p95 on the same route.
[Node's `worker_threads` documentation](https://nodejs.org/download/release/v24.9.0/docs/api/worker_threads.html)
recommends a pool for CPU-intensive tasks rather than creating a Worker per
operation.

Prioritize work in this order:

1. Add monotonic mutation revisions to every registry, allocation, actor
   binding, inventory/carrying, stat/effect and Light-owner write path.
   Compare the relevant revisions and incarnations through preflight, apply
   and publish, including draft-local writes. Retain full audits at import,
   restore, save/load and any unversioned mutation boundary. Test late writes,
   remove/reinsert with the same ID, rollback and rebind before dropping scans.
2. Stop constructing complete native item/container audience records for an
   offset-only Walk publish. Publish a versioned movement delta while reusing
   unchanged validated projections. A first audience and content changes must
   still receive a complete, current snapshot; reject stale client events.
3. Trace multiple motion drafts within one tick and share only immutable
   facts across them, with revisions fencing each draft. Preserve event order,
   interaction deadlines, pause and deterministic replay.
4. Re-run the unprofiled full route and fresh reload under the same memory
   limits. Report native Walk p95, same-sector p95, active ticks above 50 ms,
   CPU and GC samples, and gameplay equality. Consider Workers only for a
   remaining independent CPU task proven large enough to cover transfer cost.

The existing revision coverage is incomplete for step 1. `Manager` has a
monotonic owned-registry revision, `AuthorityObjectLights` has an epoch, and
`InventoryOwnership` has a lifecycle revision. But `InventoryOwnership.items`
is a publicly reachable mutable `Map`, and `CharacterProgression.state` is a
publicly reachable mutable state object. Their ordinary revision counters
cannot prove that all direct edits were observed. Before substituting a stamp
for the current census, close those write paths behind owner methods or
immutable generations, make apply **and undo** advance the stamp, and test
direct edits, same-ID remove/reinsert, late callback mutation and restore.
The previous Effect `TxRef` experiment changed only the motion record and
did not beat the direct control; adding another state library alone cannot
replace this writer audit.

The small rectangular-grid correction and focused sector tests pass. It does
not affect the 3×3 alpha route and was not performance-qualified as a speedup.

## Prototype comparison allocation, 2026-11-28

The profile also attributed about 2.2 seconds of `structuredClone` self time
to `OriginalInventoryRecipePrototypes.checkPrototype`. That function initially
made two deep clones of the same static source component solely to remove
different top-level native-null fields. The first change reduced that to one
deep clone and one shallow top-level view. Nested data remained read-only in
both comparisons, so the serialized/current field checks and omission rules
were unchanged.

All 18 recipe-prototype and 9 container-prototype tests pass, including source
drift and native-null cases. A paired unprofiled Electron route and fresh
reload passed with zero recorded errors, the same world/content and 912
motion drafts in both builds. Control native Walk p95 was 901 ms and candidate
p95 was 792 ms; the previous adjacent run was 816 ms. One pair is insufficient
to attribute that spread to this small clone reduction. Both builds had all
202 active ticks above 50 ms. Private receipts are in
`local-data/test-results/2026-11-28-alpha-prototype-clone/`. The change is a
verified allocation reduction, not a demonstrated solution to the tick gate.

The captured recipe, Container, Ammo, Projectile and blood catalogs also
deeply freeze their branded `sourceRaw` values. A follow-up removes the last
deep clone in this comparison: two shallow top-level views suffice for the
independent omission rules while every nested runtime value is still compared
fresh. The same 27 focused tests and engine type check pass. A third full
Electron run, including fresh-process reload, passed with zero errors and the
same 912 motion drafts; native Walk p95 was 853 ms and all 202 active ticks
remained above 50 ms. This is another allocation reduction, not evidence of a
stable p95 improvement. Its receipt is `live-frozen.json` in the same private
directory.

## Clock-only Light ticks, 2026-11-28

The server now uses a distinct clock2 path when no Light animation event is
due. That path advances only the immutable clock snapshot. It checks the world,
render bindings and Reference allocation revision, then expires pending Light
participants as the ordinary clock pump does. It does not perform a complete
source population review or sample Light owner poses. A due event falls back
to the original complete review, and every public Light projection still
performs its complete review. The independent `advance()` contract is
unchanged. A focused source-fixture test verifies that
a late unversioned prototype edit is detected at the next projection. It also
observes source allocation reviews in the generic path after clock-only work.
The existing source ART animation test now exercises a clock-only tick
followed by a due animation event through the server path.

The engine type check and build passed. The same imported Shrouded Hills route
completed dagger pickup/equipment, William Radcliffe dialogue, a seeded melee
hit, temple round trip, and fresh Electron/authority-process reload with no
recorded errors. The world hash remained
`36ebd2dfe6c899009738993dcca268d74c0c2dd13f10544489744ebba138f5f3`.
The replay used 512 MiB old-space, 8 MiB semi-space, and the launcher's 8 GiB
per-process data cap.

| Unprofiled Electron route       |          Previous build | Initial clock path | Final guarded clock path |
| ------------------------------- | ----------------------: | -----------------: | -----------------------: |
| Native Walk p95 (193 ticks)     |                  853 ms |             615 ms |                 1,666 ms |
| Same-sector Walk p95 (82 ticks) | not separately recorded |             600 ms |                 1,621 ms |
| Renderer interval p95           | not separately recorded |             450 ms |                 1,317 ms |
| Active ticks above 50 ms        |              202 of 202 |         202 of 202 |               202 of 202 |
| Native motion drafts            |                     912 |                912 |                      912 |

The two candidate replays both passed but vary widely. The final replay had
slower renderer intervals as well as authority ticks, so these data do not
establish a reliable p95 improvement or a regression caused by the guard.
The change does remove source allocation reviews from no-event clock ticks;
the 50 ms gate remains open. Private receipts are
`local-data/test-results/2026-11-28-alpha-light-clock/live.json` and
`local-data/test-results/2026-11-28-alpha-light-clock/live-final.json`.

## Lean ownership census witnesses, 2026-11-28

The refreshed profile after the Light clock change still sampled about 25 s
inside public snapshot construction. Item and Container publication each
reached a complete ownership validation, totaling about 12 s of sampled
`#validateCurrentAndInventory` time in those two call paths. Those passes
also detect direct changes to unadmitted world actors, so they remain separate
until all such changes have tracked revisions.

For ordinary map actors with no Item or inventory component, the late census
review now compares its captured eight scalar facts directly. It keeps the
same intake, both late review points, and the rich Item/owner path, while
avoiding a new eight-element array for every plain actor at each review.
All 21 ownership-census tests pass, including late type, component, source
identity, registry, descriptor and observer mutations. Engine type checking
and the Electron engine build pass.

| Profiled full Electron route                  |     Before | Lean census |
| --------------------------------------------- | ---------: | ----------: |
| Native Walk p95 (193 ticks)                   |     777 ms |      724 ms |
| `readOwnershipCensusValues` inclusive samples |     2.81 s |      2.22 s |
| GC self samples                               |    19.19 s |     18.18 s |
| Active ticks above 50 ms                      | 202 of 202 |  202 of 202 |

Both runs used the same Shrouded Hills world hash, 912 motion drafts, local
game data, 512 MiB old-space, 8 MiB semi-space, and the 8 GiB per-process
data limit. Both completed equipment, dialogue, melee, temple travel and a
fresh Electron/authority-process reload with zero recorded errors. The
profiled receipts are `local-data/test-results/2026-11-28-alpha-after-light-profile/live.json`
and `local-data/test-results/2026-11-28-alpha-lean-census/live.json`. One
profiled pair does not establish a stable p95 improvement. The 50 ms gate
remains open.

For a future public movement delta, [Colyseus Schema](https://docs.colyseus.io/state)
tracks edits in schema-owned state, while [JSON Patch](https://github.com/Starcounter-Jack/JSON-Patch)
can compare completed objects. Either requires an authoritative mutation
boundary before it can avoid these current validations. Existing
[Socket.IO delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/)
address packet delivery; they do not remove snapshot construction work.

## MicroProfiler Walk and ownership census, 2026-11-28

The Walk input owner now decodes the frozen PC source stats once. Each draft
still checks live stat descriptors, flags, allocation, source map, current
animation, and Resource and Campaign state at the existing fences. The
ownership census uses the installed immutable registry generation to prove
ordered membership. It still checks live map links and all actor and item
witnesses at both fences. Mutable registries still use the full row review.

The new spans distinguish the motion-input read from the ownership census
capture and rechecks. In the optimized Walk trace, the slowest authority tick
took 725 ms, including 549 ms across its Walk drafts and 136 ms in snapshot
publication. Motion-input reads took 418 ms within those drafts. Across the
capture, 424 drafts made 2,282 motion-input reads. These measurements are
inclusive wall time and can include runtime pauses.

| Live Electron measurement    | `1c4749e` with matching spans |  Optimized |
| ---------------------------- | ----------------------------: | ---------: |
| Native Walk tick median      |                      385.2 ms |   363.7 ms |
| Native Walk tick p95         |                      660.3 ms |   692.1 ms |
| Same-sector Walk tick p95    |                      612.2 ms |   598.1 ms |
| Active tick p95              |                      758.0 ms |   722.4 ms |
| Active ticks above 50 ms     |                    203 of 203 | 202 of 202 |
| PC Walk draft p95            |                      126.0 ms |   117.4 ms |
| Motion-input read p95        |                        4.1 ms |     4.0 ms |
| Ownership census capture p95 |                        9.3 ms |     9.2 ms |
| Ownership census recheck p95 |                        3.9 ms |     3.2 ms |
| Ownership validation p95     |                       46.8 ms |    36.1 ms |

Both runs used the same UI and desktop build, world hash, melee seed 92,
512 MiB old-space, 8 MiB semi-space and 8 GiB process data ceiling. Both
processed 912 native drafts and completed equipment, dialogue, the seeded
melee hit, the temple round trip and the checkpoint load in fresh Electron
and authority processes with zero recorded errors. All four captures on each
build contain three lanes with zero dropped events. The baseline was run
from a scratch copy of `1c4749e` with the same three additional timing spans.
Private receipts and traces are in
`local-data/test-results/2026-11-28-walk-ownership-census/` under
`baseline-matched` and `live`. The individual validation scopes improved in
this pair, while the full Walk tick p95 rose and remains above 50 ms.

## Reusing progression views in Walk drafts, 2026-11-28

The preceding Walk capture contains 2,205 motion-input reads inside 424
Walk draft spans. These reads include admission, preflight, apply and
publication. Reservation callbacks add a review on either side of the
callback. The same authority tick can run several of these drafts.

The imported route enables the skill ledger. An initial diagnostic capture
without skill-view reuse recorded 45,660 progression copies in 54 Walk
ticks. Each neutral ledger now shares its detached view across reads with
the same own scalar fields and ledger-created immutable attributes, history,
and skill points. An active draft still selects its own candidate. A scalar
or immutable child replacement produces a current view even if the outer
ledger object is unchanged. Creation, discipline and unproven states use
the ordinary detached copy. The terminal CurrentAid peek already
reviews the live artwork and source bindings, so the separate duplicate
review before that peek was removed. Resource, Social, Campaign, carrying,
reservation and publication checks still run at their existing boundaries.

The final desktop Walk capture includes 430 draft spans and 2,305
motion-input reads, with zero progression copies in that window. The
motion-input span p95 moved from 3.96 ms to 3.80 ms, and the draft span p95
moved from 117.45 ms to 117.08 ms. These are rolling capture windows, so the
span counts depend on how many steps fit in each window.

| Live Electron measurement |  `eb4d6a5` | Progression view reuse |
| ------------------------- | ---------: | ---------------------: |
| Native Walk tick p95      |   692.1 ms |               676.1 ms |
| Same-sector Walk tick p95 |   598.1 ms |               578.3 ms |
| Active tick p95           |   722.4 ms |               751.5 ms |
| Active ticks above 50 ms  | 202 of 202 |             203 of 203 |

Both runs used the same imported world, Electron and UI build, melee seed
92, 512 MiB old-space, 8 MiB semi-space and 8 GiB per-process data ceiling.
Both processed 912 native drafts and completed the seeded melee hit, temple
round trip and checkpoint reload in fresh Electron and authority processes.
The final route recorded zero application errors. Its four profiler exports
each contain all three lanes with zero dropped events. This pair records
one observation per build. The 50 ms target remains open.

The final replay receipt and trace exports are under
`local-data/test-results/2026-11-28-walk-motion-input-reuse/final-live*`.
The initial authority-only diagnostic is `direct-active.save-walk.trace.json`
in the same directory.

## One ownership census per audience snapshot, 2026-11-29

The previous Walk trace recorded 156 ownership census builds across 78
audience snapshots. Native item records and native container records each
built their own index of the same world during every snapshot.

The two producers now share the raw census within a single synchronous
audience snapshot. The second producer reviews live roster and inventory
witnesses before reusing the index, then runs its ordinary ownership and
source checks. Late provider mutations still fail the closing review. The
scope expires when the native records are built, so the next snapshot or
audience starts with a fresh census. Each audience retains its own item and
container disclosure history.

In the new Walk trace, 76 audience snapshots built 76 censuses. The
container-record span p95 fell from 35.9 ms to 32.0 ms. The complete audience
snapshot p95 rose from 138.1 ms to 146.9 ms, while publication p95 moved
from 163.8 ms to 162.5 ms. These are rolling capture windows.

| Live Electron measurement |  `df40ed9` | Shared census |
| ------------------------- | ---------: | ------------: |
| Native Walk tick p95      |   676.1 ms |      668.8 ms |
| Same-sector Walk tick p95 |   578.3 ms |      617.0 ms |
| Active tick p95           |   751.5 ms |      725.1 ms |
| Active ticks above 50 ms  | 203 of 203 |    202 of 202 |

Both replays used the same world, UI and desktop build, melee seed 92,
512 MiB old-space, 8 MiB semi-space and 8 GiB process data ceiling. Both
processed 912 native drafts. The new run completed equipment, dialogue,
melee, temple travel and the checkpoint reload in fresh Electron and
authority processes with zero recorded application errors. All four new
captures contain all three lanes with zero dropped events. The receipt and
captures are under `local-data/test-results/2026-11-29-walk-snapshot-census/`.
The single pair verifies the reduction in census builds. The 50 ms tick
target remains open.

## Prepared prototype coverage in the Walk snapshot, 2026-11-29

The preceding MicroProfiler capture had 76 audience snapshots. The largest
nested stage was the Light projection at 49.5 ms p95. Its live Source
population review accounted for 2,804 of its 2,938 cumulative milliseconds.
RuntimeReferences alone accounted for 2,579 ms within that review. Earlier
CPU samples on the same route showed repeated NPC copy provenance checks
inside this population review.

NPC copy Source admission now prepares the expected prototype coverage from
the immutable source document when the graph is staged. Each review still
reads the live prototype, its current enumerable values and nested fields
before and after the source callback. The focused regression injects a
nested field and a late field and checks that Source and retained lineage
both reject them. It also checks that the enumerable getter still runs in
the same order.

In a focused eight-object graph fixture, the median Source review took
73.2–74.1 µs in two control processes and 66.3–67.1 µs in two candidate
processes. Each warmed 3,000 reviews and measured nine batches of 1,500
reviews. This measures the changed code path in isolation.

| Live Electron p95                              | Previous completed route | Candidate first run | Candidate repeat |
| ---------------------------------------------- | -----------------------: | ------------------: | ---------------: |
| Light projection                               |                  49.5 ms |             71.4 ms |          49.9 ms |
| RuntimeReferences inside the audience snapshot |                  42.5 ms |             65.2 ms |          45.0 ms |
| Audience snapshot                              |                 146.9 ms |            182.2 ms |         142.6 ms |
| Native Walk tick (193 ticks)                   |                 668.8 ms |            971.3 ms |         688.4 ms |
| Same-sector Walk tick (82 ticks)               |                 617.0 ms |            776.6 ms |         626.1 ms |
| Active tick (202 ticks)                        |                 725.1 ms |          1,064.5 ms |         741.9 ms |

A same-session control rebuilt the exact previous authority bundle. Its
Walk capture recorded 50.3 ms Light projection p95 and 142.3 ms audience
snapshot p95. The run timed out entering combat, so it supplied no complete
route timing or fresh reload receipt.

Both candidate routes used the same imported world, UI and desktop build,
melee seed 92, 512 MiB old-space, 8 MiB semi-space and 8 GiB process data
ceiling. Each processed 912 native drafts and verified dagger equipment,
William Radcliffe dialogue, melee, temple travel, and reload and exit in
fresh Electron and authority processes with zero application errors. The
captures had all three lanes with zero dropped events. All 202 active
ticks in each run exceeded 50 ms. The isolated improvement is repeatable
in the fixture. The live measurements leave the Walk p95 improvement
unverified. The replay and isolated measurements are under
`local-data/test-results/2026-11-29-walk-light-population/`.

## RuntimeReferences roster checks in Walk snapshots, 2026-11-29

The preceding Walk capture recorded 45.0 ms p95 in the RuntimeReferences
population review inside audience snapshots. After the full Universe roster
review, RuntimeReferences was looking up every actor's ID again.

The late pass now keeps an ordered list of actors with mutable IDs or Source
rows. The Manager's sealed registry generation fixes membership for the
same allocation, and the fixed allocation proof locks its ID slot. Those
actors can skip the late ID lookup. Fixed Source actors still run their
original late lease and map checks. Mutable IDs, the current-ID cache, the
active allocation joins and the closing universe checks are still read live.
The focused regression changes an earlier actor's map or mutable ID from a
later supplier and checks that both changes are rejected.

In the new Walk capture, each of 75 audience snapshots skipped 3,336
late registry lookups and one late roster row, for 250,200 avoided
lookups in the capture. The new spans recorded 19.1 ms p95 for the full
Universe roster, 4.3 ms for late roster checks, 7.3 ms for current-ID
cache coverage and 14.5 ms for active allocation joins. These percentiles
describe separate spans within the population review.

| Live Electron p95                              | `4384a65` repeat | Compact late review |
| ---------------------------------------------- | ---------------: | ------------------: |
| RuntimeReferences inside the audience snapshot |          45.0 ms |             41.8 ms |
| Audience snapshot                              |         142.6 ms |            134.3 ms |
| Native Walk tick (193 ticks)                   |         688.4 ms |            682.4 ms |
| Same-sector Walk tick (82 ticks)               |         626.1 ms |            617.9 ms |
| Active tick (202 ticks)                        |         741.9 ms |            771.4 ms |

Both runs used the same Shrouded Hills import, Electron 44.7.0, UI and
desktop build, melee seed 92, 512 MiB old-space, 8 MiB semi-space and
8 GiB process data limits. Each processed 912 native drafts. The new run
verified dialogue, dagger equipment, melee, temple travel and the checkpoint
reload and exit in fresh Electron and authority processes. It recorded
zero application errors, and all four captures contained all three lanes
with zero drops. All 202 active ticks exceeded 50 ms. The counters verify
the reduction in work. The timing difference is from one route comparison.
The receipt and captures are under
`local-data/test-results/2026-11-29-walk-reference-roster/`.

## Reusing fixed Universe membership during Walk snapshots, 2026-11-29

The previous MicroProfiler capture attributed 19.1 ms p95 to the Universe
roster within the audience snapshot. A fixed member's roster review
looked up its ID in the same sealed registry on every pass.

The retained reader now initializes the Manager's fixed membership
check once per matching fixed member and registry generation. It checks
the current installed generation and live allocation token on every
read, then runs the prototype, component-name, map and lineage checks.
Mutable members and other review paths continue through their ordinary
checks. The warm-roster tests cover changes during the scan, including a
registry replacement triggered by the last member's prototype read and
reinsertion of a retired prototype at the same ID.

An initial run with weak membership readers recorded 20.1 ms p95 for the
Universe roster. The final reader shares the lifetime of the Universe row
that owns the same referents and avoids reopening three weak references per
read. The completed run reused 3,336 memberships in each of 73 audience
snapshots, avoiding 243,528 repeated registry lookups. The first attempt
with the final reader recorded 18.9 ms roster p95 before the desktop
driver timed out waiting for a dialogue reply. The retry used the same
build and completed the route.

| Live Electron p95                            | `42321aa` | Fixed membership reuse |
| -------------------------------------------- | --------: | ---------------------: |
| Universe roster within the audience snapshot |   19.1 ms |                18.8 ms |
| RuntimeReferences population review          |   41.8 ms |                40.9 ms |
| Audience snapshot                            |  134.3 ms |               138.8 ms |
| Native Walk tick                             |  682.4 ms |               692.1 ms |
| Same-sector Walk tick                        |  617.9 ms |               617.0 ms |
| All active ticks                             |  771.4 ms |               745.7 ms |

Both completed runs used the same imported world, UI and desktop build,
Electron 44.7.0, melee seed 92, 512 MiB old-space, 8 MiB semi-space and
8 GiB process data limits. Each processed 912 native drafts. The final
build verified dialogue, dagger equipment, melee, temple travel and the
checkpoint reload and exit in fresh Electron and authority processes.
The completed replay recorded zero application errors and collected all
three lanes without drops. All 203 active ticks exceeded 50 ms. The
counter verifies the work reduction. The complete-route timings were mixed.
The completed receipt and captures are under
`local-data/test-results/2026-11-29-walk-universe-roster/final-retry*`.

## Fixed active allocation joins during Walk snapshots, 2026-11-29

The previous Walk capture spent 13.8 ms p95 on the active join after
Universe, late roster and current-ID cache validation. The fixed actors
recompared immutable activation, key, incarnation and handle words, then
reopened weak registration references for each row.

The ordinary sealed-registry review now remembers the exact frozen row
and handle DATA and uses one row identity comparison when it sees that
row again. It still checks the actor and handle indexes and the live pool
slot. The fixed registration witness shares the lifetime of the State
that already owns the allocation. The join still reads the live map,
installed generation, allocation token and prototype. The dynamic path
still makes both lineage reads, including after an apparently active
result from a host that expires during the review.

The focused regression makes the preceding cache provider replace a
fixed actor's map or remove its canonical prototype. The warm active
review detects both changes and works again after restoring the values.

The Walk capture recorded 3,336 fixed rows per snapshot using the frozen
facts and State-owned registration witnesses. Across 75 snapshots that
was 250,200 rows. The active join recorded 13.5 ms p95.

| Live Electron p95                                    | `2098d42` | Fixed active join reuse |
| ---------------------------------------------------- | --------: | ----------------------: |
| Active allocation joins within the audience snapshot |   13.8 ms |                 13.5 ms |
| Audience snapshot                                    |  138.8 ms |                131.8 ms |
| Native Walk tick (194 ticks)                         |  692.1 ms |                688.1 ms |
| Same-sector Walk tick (82 ticks)                     |  617.0 ms |                627.3 ms |
| All active ticks (203 ticks)                         |  745.7 ms |                742.9 ms |

Both runs used the same Shrouded Hills import, UI and desktop build,
Electron 44.7.0, melee seed 92, 512 MiB old-space, 8 MiB semi-space and
8 GiB process data limits. Each processed 912 native drafts. The new run
verified equipment, dialogue, melee, temple travel and the checkpoint
reload and exit in fresh Electron and authority processes. It recorded
zero application errors and all four MicroProfiler captures contained all
three lanes with zero drops. All 203 active ticks exceeded 50 ms. The
counters verify the reduction in repeated work. The timing comparison
covers one completed run per build. The receipt and captures are under
`local-data/test-results/2026-11-29-walk-active-joins/`.

## Current-ID cache coverage during Walk snapshots, 2026-11-29

The previous Walk capture spent 7.1 ms p95 in current-ID cache validation.
Each pass decoded new IDs and looked up every active mapped ID, including
stable IDs whose cache entries still held the exact same handle.

Ordinary owned-registry states now seal the cache index after building
it. A cache write copies the ordered index and makes a new generation.
For the exact generation, current ID and handle, a later audit can reuse
the mapping and check the live pool slot directly. New IDs, replacement
generations, handles reached through aliases and replaced readers run
through the ordinary lookup checks. The cache memo is private to the
Reference owner, so populating it leaves the planning image intact.

The focused tests cover lazy ID application and rollback, lookup after
each phase, a nested audit and rejection of a genuine released slot after
a warm audit. They also verify that no-op capture preserves a planning
image and that replacing one cache entry preserves the order and contents
of the other entries.

The first sealed-cache build measured 7.8 ms cache p95 with a WeakMap
lookup per row. A growing indexed memo measured 12.7 ms. The selected
memo preallocates its slots and checks the actual Entry identity and
current ID in scan order before using each indexed memo. Its Walk
capture reused 8,160 exact mappings per snapshot, or 603,840 across 74
snapshots, and measured 7.6 ms cache p95. A nested review uses its own
live traversal.

| Live Electron p95                | `32043f1` | Preallocated cache memo |
| -------------------------------- | --------: | ----------------------: |
| Current-ID cache validation      |    7.1 ms |                  7.6 ms |
| Audience snapshot                |  131.8 ms |                132.1 ms |
| Native Walk tick (194 ticks)     |  688.1 ms |                675.4 ms |
| Same-sector Walk tick (82 ticks) |  627.3 ms |                638.8 ms |
| All active ticks (203 ticks)     |  742.9 ms |                730.7 ms |

Both runs used the same imported world, UI and desktop build, Electron
44.7.0, melee seed 92, 512 MiB old-space, 8 MiB semi-space and 8 GiB process
data limits. The selected build processed the same 912 native drafts and
verified dagger equipment, dialogue, melee, temple travel and the checkpoint
reload and exit in fresh Electron and authority processes. It recorded
zero application errors and all four captures included all three lanes
without drops. All 203 active ticks exceeded 50 ms. The counter verifies
fewer cache lookups. The cache span p95 was slightly higher in this route
comparison. The selected receipt and captures are under
`local-data/test-results/2026-11-29-walk-current-id-cache/dense*`.

## Late Source roster checks during Walk snapshots, 2026-11-29

The previous Walk capture measured 4.264 ms p95 in the late roster pass.
Fixed allocations already skipped the duplicate registry lookup there.
The pass resolved the same initial Source owner before checking each
actor's row. An indexed row cache and individual weak row readers both
eliminated 3,335 row lookups per snapshot. The span rose to 7.125 ms
and 6.086 ms p95 respectively, so both variants were dropped.

The retained roster now binds the exact initial Source owner and Manager
once for the fixed rows in a synchronous pass. Each ordered read still
resolves the row and checks the live Source lifetime, original allocation
lease, actor source path, type, prototype and map owner. Mutable actors
retain their fresh registration and Source owner lookups.

Focused regressions dispose the initial Source or retire an earlier
actor from a later member's getter. Both changes are rejected after the
roster has been warmed, alongside the existing late map and mutable ID
checks.

The Walk capture recorded 3,334 reused owner bindings per snapshot,
or 260,052 across 78 snapshots. Late roster p95 fell from 4.264 ms to
3.806 ms. The full RuntimeReferences population review fell from
40.790 ms to 38.496 ms p95.

| Live Electron p95                   |  `8bfb232` | Bound Source owner |
| ----------------------------------- | ---------: | -----------------: |
| Late roster pass                    |   4.264 ms |           3.806 ms |
| RuntimeReferences population review |  40.790 ms |          38.496 ms |
| Audience snapshot                   | 132.058 ms |         132.721 ms |
| Native Walk tick (194 ticks)        | 675.351 ms |         728.180 ms |
| Same-sector Walk tick (82 ticks)    | 638.783 ms |         664.810 ms |
| All active ticks (203 ticks)        | 730.693 ms |         757.146 ms |

Both measured runs used the same Shrouded Hills import, UI and desktop
build, Electron 44.7.0, melee seed 92, 512 MiB old-space, 8 MiB semi-space
and an 8 GiB per-process data cap. Both processed 912 native drafts. The
replay verified dialogue, dagger equipment, melee, the temple round trip
and checkpoint reload and exit in fresh Electron and authority processes.
The final run recorded zero application errors and all four captures
included all three lanes without drops. All 203 active ticks exceeded
50 ms. The timing comparison covers one completed run per build.

The final receipt and captures are under
`local-data/test-results/2026-11-29-walk-late-source/bound-owner*`.

## Walk tick tail and V8 collection, 2026-11-30

The late roster change improved its own span while native Walk p95 rose.
The slowest captured Walk ticks spent 500–593 ms in motion drafts and
121–162 ms publishing snapshots. A repeat on `d509a02` with a bounded V8
GC observer measured 730.1 ms native Walk p95. Matching the observer's
timestamps to the MicroProfiler's authority clock placed a 197–246 ms
major collection inside each of the nine slowest captured Walk ticks.

One candidate reused the committed carrying Source index after matching
the live roster and validating mutable paths. It avoided rebuilding about
7.8 million map entries in the Walk capture. Major collections still
accounted for 226.8 ms p95 across captured Walk ticks and full-route
native Walk p95 rose to 760.9 ms. The candidate was dropped.

The local Electron authority now allows V8 to schedule background GC
with `--v8-pool-size=1`, including at the 512 MiB old-space setting. The
paired observer run kept the same 8 MiB semi-space, 8 GiB process data
limit and V8 heap limit of 562,036,736 bytes. Major GC time per captured
Walk tick fell from 216.4 ms to 24.7 ms p95. The authority peaked at
661 MiB resident memory during the save phase and 613 MiB during fresh
reload. Full-route Walk p95 fell from 730.1 ms to 569.0 ms, while median
Walk tick time moved from 360.5 ms to 380.1 ms in that pair.

The standard benchmark then replayed the compiled launcher, with the same
authority bundle hash, desktop entry, UI, imported world, memory limits
and melee seed as the original `d509a02` run. Both processed 912 motion
drafts, including 759 offset, 70 word and 83 tile drafts.

| Standard Electron replay  |  `d509a02` | Background GC with one V8 helper |
| ------------------------- | ---------: | -------------------------------: |
| Native Walk tick p95      | 728.180 ms |                       483.991 ms |
| Same-sector Walk tick p95 | 664.810 ms |                       456.856 ms |
| All active ticks p95      | 757.146 ms |                       584.350 ms |
| Active ticks above 50 ms  | 203 of 203 |                       203 of 203 |

The final run verified dagger pickup and equipment, dialogue, the seeded
melee strike, temple travel, and checkpoint reload and exit in fresh
Electron and authority processes. It reported zero application errors
and four complete three-lane MicroProfiler captures with zero drops.
The 26 local-server tests and three Source change-detection regressions
passed. The collector study and standard replay receipts are under
`local-data/test-results/2026-11-29-walk-p95-tail/`.

## Carrying roster and Source-path index during Walk, 2026-11-30

The post-GC Walk capture recorded 2,606 motion-input reads inside 86
Walk ticks. Carrying reads validate the actual inventory every time,
including when a motion draft only changes pose. These reads were
allocating a filtered world roster and rebuilding the Source-path index.

On the sealed-registry path, committed carrying reads compare the ordered
roster using fresh map membership and materialize a new array when its
members change. The Source index is reused only for that exact roster
and after matching each mutable path against its current own data field.
Unknown path providers use ordinary intake. Each read still reviews item
metadata, active claims, reverse parent links and weight. The regression
warms the roster and covers a duplicate Source path supplied by an
accessor, out-of-world membership, a new reverse parent link, and a
competing owner's claim.

The first candidate replay recorded 654.6 ms native Walk p95. Several
independent spans were elevated in that run, including renderer culling
and the Script clock. The adjacent control rebuilt the exact `7d79415`
authority bundle and recorded 486.1 ms. The repeated candidate capture
reused 3,424 Source-index entries in each of 2,364 reads, for 8,094,336
reused entries. Within its rolling Walk window, motion-input p95 was
3.735 ms compared with 3.835 ms in the control window.

| Live Electron p95        | `7d79415` control | First candidate | Repeated candidate |
| ------------------------ | ----------------: | --------------: | -----------------: |
| Native Walk tick         |        486.123 ms |      654.597 ms |         504.563 ms |
| Same-sector Walk tick    |        470.124 ms |      599.422 ms |         493.528 ms |
| All active ticks         |        605.243 ms |      721.264 ms |         556.785 ms |
| Active ticks above 50 ms |        203 of 203 |      202 of 202 |         203 of 203 |

The captures verify fewer roster and index allocations. Both candidate
runs recorded higher native Walk p95 than the control. The repeated run's
all-active p95 was lower. All three runs used the same world, UI, desktop
entry, seed, Electron 44.7.0, 512 MiB old-space, 8 MiB semi-space, 8 GiB
process data limit and one V8 helper. Each processed 912 native drafts and
completed dialogue, dagger combat, temple travel and fresh-process reload
with zero application errors. Each run exported four complete three-lane
captures without drops. Thirteen carrying tests, two motion regressions,
the engine typecheck and build passed.

Receipts and captures are under
`local-data/test-results/2026-11-30-walk-carrying-roster/`.

## Carrying inputs for Walk route controls, 2026-11-30

The MicroProfiler split a rolling Walk window into draft preparation, commit
and publication. All ten of the slowest drafts included a full inventory
ownership validation. In the slowest draft, that validation took 60.8 ms of
one 89.0 ms carrying read.

Native Walk start, continuation and finish now use the same guarded
committed carrying read as Walk frames. An existing ownership draft or
carried ammunition requires the full draft path. The motion transaction
still reads the current carrying and other motion inputs during commit and
publication. The regression covers all three route controls, rejects a live
inventory change between preparation and commit, and verifies a clean retry.

| Instrumented rolling Walk window               |  `36d6965` | Route controls |
| ---------------------------------------------- | ---------: | -------------: |
| Walk drafts captured                           |        471 |            567 |
| Full ownership validations inside those drafts |         35 |              0 |
| Draft preparation p95                          |  71.762 ms |      17.132 ms |
| Whole draft p95                                | 118.637 ms |      42.370 ms |

Snapshot publication still took 160.61 ms p95 across the candidate's 101
captured ticks with Walk drafts. Each published snapshot performed one
full ownership validation for item records and another for container records.

| Full Electron route with matching instrumentation |  `36d6965` | Route controls |
| ------------------------------------------------- | ---------: | -------------: |
| Native Walk tick p95                              | 483.978 ms |     387.054 ms |
| Same-sector Walk tick p95                         | 478.541 ms |     377.841 ms |
| All active ticks p95                              | 603.472 ms |     591.009 ms |
| Active ticks above 50 ms                          | 203 of 203 |     207 of 207 |

Both runs used the same imported world, desktop and UI bundles, melee
seed 92, Electron 44.7.0, 512 MiB old-space, 8 MiB semi-space, 8 GiB per-process
data limit and one V8 helper. Each processed 912 native drafts, including
759 offset, 70 word and 83 tile drafts. Both completed dialogue, dagger
equipment and combat, temple travel and a fresh-process checkpoint reload
and exit with zero application errors. Each exported four complete
three-lane captures with no dropped events.

The first standard candidate run timed out waiting for dagger equipment
confirmation. The retry completed the temple exit after reload, then failed
the renderer assertion for observing the dagger strike frame. Both timing
columns above therefore use the successful instrumented runs. The engine
typecheck and build and four focused motion tests passed. Receipts and
captures are under `local-data/test-results/2026-11-30-walk-draft-cost/`.

## Inventory grid validation during Walk publication, 2026-12-05

The Walk control captured two full ownership checks per audience snapshot.
The Gold and item-grid validators in those checks accounted for 2.83 seconds
across 100 Walk snapshots. The timing includes building detached ownership
rows for each validator.

Ownership snapshots copy each native item pose as a map ID and two coordinate
tuples. Merchant validation now looks for the first generated child directly
in the current records, avoiding an array of all records for each owner.
Both grid validators still run in each ownership pass with fresh inputs.
The focused checks cover detached pose coordinates, mixed inventory restore,
a real merchant purchase and late ownership changes during publication.

| Matched instrumented Electron replay                                |  `1485bf5` | Reduced allocations |
| ------------------------------------------------------------------- | ---------: | ------------------: |
| Gold and item-grid validation time per captured Walk snapshot, mean |  28.346 ms |           27.571 ms |
| Gold and item-grid validation time per captured Walk snapshot, p95  |  34.574 ms |           34.806 ms |
| Audience snapshot p95                                               | 126.057 ms |          128.796 ms |
| Native Walk tick p95                                                | 392.067 ms |          361.472 ms |
| Same-sector Walk tick p95                                           | 392.067 ms |          359.923 ms |
| All active ticks p95                                                | 547.043 ms |          578.606 ms |
| Active ticks above 50 ms                                            | 206 of 206 |          207 of 207 |

This pair recorded lower Walk tick p95, nearly equal grid p95 and higher
all-active p95. Each run processed 912 native motion drafts and completed
dialogue, dagger equipment and combat, temple travel, and checkpoint reload
and exit in fresh Electron and authority processes. Both used the same local
import, UI and desktop bundles, melee seed 92, Electron 44.7.0, 512 MiB
old-space, 8 MiB semi-space, 8 GiB per-process data limit and one V8 helper.
Each recorded zero application errors and four complete three-lane captures
with no drops. Receipts are under
`local-data/test-results/2026-12-05-walk-ownership-publication/`.

The engine typecheck, build and four focused cases passed. The retained NPC
AI deadline test failed on both builds with the same snapshot version
mismatch. The fixture expects version 3 and the service returns version 4.

## Shared inventory owner roster during Walk publication, 2026-12-05

Item and container publication now use the shared census to enumerate only
entities with inventory-capable components. Components without an own
inventory field still enter that roster so a later callback cannot add an
unadmitted inventory before validation. The census reduces each item's
claims to a sole claimant or a conflict, so both passes can use a direct
lookup. Each pass still reads live inventory fields, checks the census for
drift and runs the full source-backed policy validators.

The focused regressions cover a capacity callback introducing an inventory
during the second pass before a grid callback can repair it, and an inherited
claim from an unadmitted NPC. All 25 census cases and eight publication cases
passed, along with the engine typecheck and build.

| Matched instrumented Electron replay        |  `b6acc7d` | Shared owner roster |
| ------------------------------------------- | ---------: | ------------------: |
| Owner candidates per item or container pass |      3,424 |                 106 |
| Claims check in item publication p95        |   1.416 ms |            1.220 ms |
| Claims check in container publication p95   |   1.258 ms |            1.091 ms |
| Audience snapshot p95                       | 121.729 ms |          126.300 ms |
| Native Walk tick p95                        | 377.852 ms |          373.787 ms |
| Same-sector Walk tick p95                   | 371.070 ms |          374.818 ms |
| All active ticks p95                        | 583.679 ms |          558.592 ms |
| Active ticks above 50 ms                    | 208 of 208 |          209 of 209 |

The roster counts held across 103 control and 105 candidate snapshots with
Walk drafts. The claims checks were faster in both publication paths. The
whole-tick timings come from one matched pair and remain above the target.

Both runs used the same Shrouded Hills import, UI and desktop bundles, melee
seed 92, Electron 44.7.0, 512 MiB old-space, 8 MiB semi-space, 8 GiB per-process
data limit and one V8 helper. Each processed 912 native motion drafts and
completed dialogue, dagger equipment and combat, temple travel and checkpoint
reload and exit in fresh Electron and authority processes. Both recorded
zero application errors and four complete three-lane MicroProfiler captures
with no drops. Receipts and captures are under
`local-data/test-results/2026-12-05-walk-shared-owner-roster/`.

## Shared Gold and item-grid layouts during Walk publication, 2026-12-05

The Gold and item-grid validators now share an occupancy proof for each
owner within one audience snapshot. Each read still checks the current
ownership, ordered entries and source footprints. The grid builder reuses
the occupied cells for a matching prefix and resumes marking at the first
changed location or footprint. A new overlap or out-of-bounds footprint
fails before the next provider is read. The proof expires with the snapshot.

The focused regressions exercise reuse across both publication passes, a
late footprint change, a shortened layout, worn entries and a provider
that changes an inherited array setter while the proof is being captured.

| Matched instrumented Electron replay                        |  `a397b79` | Shared layouts |
| ----------------------------------------------------------- | ---------: | -------------: |
| Layouts reused per item publication pass                    |          0 |              2 |
| Layouts reused per container publication pass               |          0 |              4 |
| Gold and item-grid validation p95 per sampled Walk snapshot |  33.886 ms |      40.891 ms |
| Audience snapshot p95                                       | 131.000 ms |     152.317 ms |
| Native Walk tick p95                                        | 365.323 ms |     410.232 ms |
| Same-sector Walk tick p95                                   | 366.931 ms |     406.177 ms |
| All active ticks p95                                        | 561.311 ms |     592.603 ms |
| Active ticks above 50 ms                                    | 207 of 207 |     204 of 204 |

The final capture reused 564 layouts across 94 Walk snapshots, including
376 in the container pass. The measured grid and whole-tick p95 values
were higher in this pair. Walk draft p95 also rose from 40.211 ms to
46.406 ms outside the changed publication code. An earlier diagnostic
candidate recorded 483.025 ms Walk p95 and prompted the fresh control run.

The matched runs used the same Shrouded Hills import, UI and desktop
bundles, melee seed 92, Electron 44.7.0, 512 MiB old-space, 8 MiB semi-space,
8 GiB per-process data limit and one V8 helper. Both processed 912 native
motion drafts and completed dialogue, dagger equipment and combat, temple
travel, and checkpoint reload and exit in fresh Electron and authority
processes. Both recorded zero application errors and four complete
three-lane captures without drops. The engine typecheck, build and 62
focused tests passed. Receipts and captures are under
`local-data/test-results/2026-12-05-walk-shared-grid-layouts/`.

## Walk tail latency after inventory grid sharing, 2026-12-05

In the earlier grid-sharing capture, the slowest sampled Walk tick took
473.14 ms and spent 28.99 ms in the two grid validators. Movement draft and
source population times also rose in that replay. A fresh capture on
`b12429b` put rectangle bookkeeping at 0.266 ms p95 per sampled Walk tick
and footprint provider reads at 17.051 ms p95. The retained layout itself
accounted for little of the measured cost.

Repeated layouts now reuse their geometry without building another array.
When a layout changes, the validator copies the retained prefix and checks
the remaining rectangles. For footprint checks in reviewed publication,
fixed items with enrolled immutable source documents and ordinary birth
recipes with a bound immutable template use detached `Base` and `Item`
overlays. Live ownership, source lineage, exact component comparisons and
footprint providers still run. Gold, Ammo, newspaper articles, copied items
and custom clone providers keep their existing document copy path.

| Matched detailed Electron replay                        |  `b12429b` | Reduced allocations |
| ------------------------------------------------------- | ---------: | ------------------: |
| Gold and item-grid validation p95 per sampled Walk tick |  42.046 ms |           34.861 ms |
| Footprint providers p95 per sampled Walk tick           |  17.051 ms |           14.116 ms |
| Rectangle bookkeeping p95 per sampled Walk tick         |   0.266 ms |            0.165 ms |
| Audience snapshot p95 per sampled Walk tick             | 145.029 ms |          137.603 ms |
| Native Walk tick p95                                    | 492.599 ms |          402.021 ms |
| Same-sector Walk tick p95                               | 479.923 ms |          414.904 ms |
| All active ticks p95                                    | 643.349 ms |          537.512 ms |
| Active ticks above the 50 ms target                     | 202 of 202 |          204 of 204 |

Each of the 97 sampled candidate Walk snapshots reused six layouts and
avoided 108 deep source copies. The whole-tick difference also includes
changes in draft timing. The fresh control had higher Walk p95 than the
original grid-sharing replay, so the detailed pair gives a bounded
comparison under its profiling settings.

| Electron replay with the earlier profiling settings     | Before sharing | Shared layouts | Reduced allocations |
| ------------------------------------------------------- | -------------: | -------------: | ------------------: |
| Gold and item-grid validation p95 per sampled Walk tick |      33.886 ms |      40.891 ms |           32.338 ms |
| Audience snapshot p95 per sampled Walk tick             |     131.000 ms |     152.317 ms |          132.727 ms |
| Native Walk tick p95                                    |     365.323 ms |     410.232 ms |          395.257 ms |
| Same-sector Walk tick p95                               |     366.931 ms |     406.177 ms |          412.526 ms |
| All active ticks p95                                    |     561.311 ms |     592.603 ms |          537.393 ms |
| Active ticks above the 50 ms target                     |     207 of 207 |     204 of 204 |          205 of 205 |

The confirmation recovered the measured grid p95 increase. Full-route Walk
p95 was 14.975 ms below the earlier shared-layout run and 29.934 ms above
the pre-sharing result. The 50 ms target remains open.

All three new runs processed 912 native motion drafts on the same local Shrouded
Hills import, UI and desktop bundles, and melee seed 92. Electron 44.7.0
used the established 512 MiB old-space, 8 MiB semi-space, 8 GiB per-process
data limit and one V8 helper. The route completed dialogue, equipping the
dagger, melee, the temple round trip, and checkpoint reload and exit in
fresh Electron and authority processes. Each recorded zero application
errors and four complete three-lane MicroProfiler captures with zero drops.
Engine typecheck, build and 66 focused tests passed. The focused cases cover
shortened layouts, reinsertion, and rejection of a live item-field change
when publication uses the shallow source overlay. Receipts and captures
are under `local-data/test-results/2026-12-05-walk-grid-regression/`.

## Carrying review across multiple Walk drafts, 2026-12-05

In the sampled control window, 100 ticks with at least five `PC Walk draft`
spans contained 567 such spans and 2,995 motion-input reads. Summed carrying
reads reached 60.213 ms p95 per sampled tick. Sampling one in four carrying
reads showed that roster and Source-index intake took 0.097 ms p95 per read,
the final world-claim sweep took 0.445 ms, and capacity and weight took
0.291 ms. The carrying read also includes quarantine checks and listed-item
validation outside those three spans.

Committed carrying and quarantine reviews retain ordered member arrays
for sealed registry generations and reuse filtered arrays while map links
match. Each review still walks the current map links. Carrying validation
checks live Source paths, competing claims and reverse parent links. A
quarantine review reads the current registry again after checking its source
fields. The carrying read also omits the inventory signature that container
inspection uses. The regression warms both rosters, then installs another
registry generation containing a competing quarantine claim from a source
field getter during review. Carrying validation rejects the claim and accepts
the original inventory after restoration.

Neutral progression still reads current quest and encounter completion
providers before deriving the character state. A ledger with no events or
completed rewards uses its baseline directly. Repeated comparisons of
ledger-created attributes, skills and immutable history avoid canonical
JSON serialization. The legacy comparison remains available for externally
supplied data. The focused tests reject a different ledger's immutable skill
values and live completions without their expected history entries.

In an isolated neutral-ledger benchmark, one validation plus one carrying
capacity read went from 37.468 µs to 28.123 µs p95 across 150 batches of 64
calls per build. The same combined operation made 12 calls to `JSON.stringify`
in the control and zero in the candidate. This measures the ledger operation
in isolation. Live authority tick timing includes all other draft work and
snapshot publication.

| Matched Electron replay                                                      |  `c2b24ce` | Carrying only | Carrying and progression |
| ---------------------------------------------------------------------------- | ---------: | ------------: | -----------------------: |
| Carrying reads summed per sampled tick with five or more Walk spans, p95     |  60.213 ms |     54.495 ms |                52.123 ms |
| Motion-input reads summed per sampled tick with five or more Walk spans, p95 |  98.026 ms |     87.845 ms |                83.845 ms |
| Walk drafts summed per sampled tick with five or more Walk spans, p95        | 179.809 ms |    172.726 ms |               169.216 ms |
| Live ticks with five or more native motion drafts, p95                       | 359.122 ms |    389.639 ms |               375.026 ms |
| Live native Walk tick p95                                                    | 371.626 ms |    389.639 ms |               376.447 ms |
| Live same-sector Walk tick p95                                               | 369.245 ms |    395.128 ms |               366.658 ms |
| All active ticks above the 50 ms target                                      | 205 of 205 |    206 of 206 |               206 of 206 |

The carrying and progression changes reduced work inside the sampled Walk
drafts. Full-route p95 remained above both the control and the 50 ms target.
The sampled trace groups by a profiler span. The live group uses native
motion draft counts recorded by the authority tick timer.

All three runs used the same Shrouded Hills import, UI and desktop bundles,
melee seed 92, Electron 44.7.0, 512 MiB old-space, 8 MiB semi-space, an 8 GiB
per-process data limit and one V8 helper. Each processed 912 native motion
drafts and completed dagger equipment, dialogue, melee, the temple round trip
and checkpoint reload and exit in fresh Electron and authority processes.
All three reported zero application errors and four complete three-lane
MicroProfiler captures with zero drops. The engine typecheck, build and 98
focused tests passed. The progression checkpoint fixture now uses the
engine's current schema constant. Receipts and captures are under
`local-data/test-results/2026-12-05-walk-multiple-drafts/`.

## Publication, population review, and item-spell readiness cuts, 2026-12-09

A headless V8 CPU profile over 25 steady-state Shrouded Hills Walk ticks
(after initial generator birth) highlighted five unindexed or allocating paths
across `publish()`, `commitPcWalk()`, and `finalizeDraft()`:

1. **Item-spell readiness (`AuthorityServer`, `AuthorityOriginalItemSpellBackend`,
   `AuthorityOriginalSpellWorld`):** `itemSpellActionContext()` previously ran
   up to three times per published tick (12 full `#validate()` + `#ready()`
   passes, plus linear `authorityEntities(this.map).find(...)` scans). It now
   batches the live target/spell checks through
   `readPrivateInventoryItemUseEligibilities()` (one `#validate()` and one
   per-target `#ready()` per tick), scans the entity map directly without
   copying all 3,424 entities, and passes the pre-publish live reading into
   `publish()` unless a deferred retirement invalidates conversations.
2. **Light owner index (`AuthorityObjectLights`):** Replaced linear
   `owners.some` / `owners.findIndex` scans in `assertSelectedSourceBindings`,
   `#owner`, and the versioned Walk frame preparers with a self-verifying O(1)
   `sourcePath -> index` lookup (`owners[index]?.sourcePath === sourcePath`).
3. **Recipe prototype pin (`OriginalInventoryRecipePrototypes`):** Extended
   `pinPrototype` to verify prototype chains, enumerable prototype chains,
   own-key counts, `manager`/`entity`/component-token metadata descriptors,
   absent component keys, and `Flags._set` contents/order directly so
   `assertCurrent()` no longer reruns allocating `checkPrototype` deep
   comparisons on every `finalizeDraft()`.
4. **Ownership census, source matching, and critter resources
   (`InventoryOwnership`, `OriginalSourceEntity`, `OriginalMerchantInventoryHost`,
   `OriginalCritterResources`):** Replaced `JSON.stringify([...flags])` and
   35-element tuple allocations in `ownershipValidationCensus` /
   `reviewOwnershipCensusWitness` with flat witnesses and direct iterable
   comparisons, avoided `Object.defineProperty` per entity on a null-prototype
   array, passed `publicationLayout = true` from `nativeItemRecords` to
   `reviewNativeItem`, and removed per-key array spreads and redundant
   allocations in `exactSource`, `matchesOriginalSourceEntity`, and
   `OriginalCritterResources`.
5. **Fixed-roster population review and NPC copy lineage
   (`AuthorityFixedAllocationStructure`, `AuthorityReferenceUniverse`,
   `AuthorityRuntimeReferences`, `OriginalNpcCopyEcs`, `AuthorityNpcBirths`):**
   Batched canonical component-name and verified-map checks within
   invocation-local callback-free fixed-roster passes (resetting immediately on
   any non-initial or non-fixed row and re-checking at loop exit), hoisted
   repeated `#live()` checks in `#assertPopulationReview`, and precomputed
   prototype/component keys and coverage tables for `assertLineage`.

On the 25-tick headless Walk V8 profile, total `#advanceSimulationSteps` JS
dropped from 3,124.0 ms to 2,227.4 ms (-28.7%), `publish` dropped from
1,649.8 ms to 1,236.3 ms (-25.1%), `#nativeMovementSteps` dropped from
1,034.4 ms to 720.7 ms (-30.3%), and steady-state idle 25 ms ticks dropped
from 32.1 ms p50 to ~18–22 ms.

| Full Electron Shrouded Hills campaign (`--melee --melee-seed 92 --travel-restart --campaign --xvfb`) | Baseline (`36e607f`, Dec 8) | Optimized (Dec 9) |          Change |
| ---------------------------------------------------------------------------------------------------- | --------------------------: | ----------------: | --------------: |
| All ticks p50                                                                                        |                  210.637 ms |         75.294 ms |          -64.3% |
| All ticks p95                                                                                        |                  363.753 ms |        246.375 ms |          -32.3% |
| Active ticks p50                                                                                     |                  278.473 ms |        181.099 ms |          -35.0% |
| Active ticks p95                                                                                     |                  396.942 ms |        272.406 ms |          -31.4% |
| Native Walk ticks p50                                                                                |                  277.138 ms |        180.620 ms |          -34.8% |
| Native Walk ticks p95                                                                                |                  383.690 ms |        259.353 ms |          -32.4% |
| Versioned offset ticks p50                                                                           |                  268.432 ms |        172.073 ms |          -35.9% |
| Versioned offset ticks p95                                                                           |                  360.701 ms |        238.411 ms |          -33.9% |
| Same-sector Walk ticks p50                                                                           |                  285.962 ms |        203.177 ms |          -29.0% |
| Same-sector Walk ticks p95                                                                           |                  381.658 ms |        270.420 ms |          -29.1% |
| Sector-crossing ticks p95                                                                            |                  926.133 ms |        738.966 ms |          -20.2% |
| Command acknowledgement p50 / p95                                                                    |            217.4 / 269.8 ms |  163.8 / 227.9 ms | -24.7% / -15.5% |
| Estimated missed start slots                                                                         |                       6,481 |             5,339 |          -17.6% |
| Active ticks above 50 ms target                                                                      |                  489 of 489 |        635 of 635 |            Open |

Both runs used the same imported Shrouded Hills campaign world (manifest SHA-256
`f309af1ef31b8231a63277204e5ec733a8c6ffb20cd2901443a8bb347f512fd4`), melee seed
92, Electron 44.7.0, 512 MiB old-space, 8 MiB semi-space, 8 GiB per-process
data limit, and one V8 helper. Each processed 2,205 native motion drafts
(1,850 offset, 160 word, 189 tile) and completed dagger pickup/equipment,
William Radcliffe dialogue, melee strike, Sogg Charisma purchase/recruitment/wait,
temple travel, checkpoint save/reload, and fresh-process restart with zero
application errors. Full repository typecheck (all 12 TypeScript configs, 2,313
files), engine build, and 636 focused `@openarcanum/agate` unit tests passed.
The receipt is at
`local-data/test-results/2026-12-09-walk-responsiveness/desktop.json`.

The 50 ms authority responsiveness gate remains open. Reaching 50 ms will
require deeper versioned mutation boundaries across the remaining dominant
full-population scans: the two `Ownership validation` passes inside
`withNativePublicationCensus`, `AuthorityObjectLights.projection()` ->
`assertPopulationReview`, and repeated `Read PC motion inputs` /
`OriginalInventoryRecipePrototypes.assertCurrent()` work inside `commitPcWalk`.

## Versioned Walk publication boundaries, delta Ground candidates, and resource/campaign cuts, 2026-12-09

Follow-up work after `47f5e8a` replaced the remaining full-population scans on
non-mutated Walk ticks with versioned mutation boundaries while keeping every
direct API and mutation-path full check intact:

1. **Versioned Walk light projection (`AuthorityObjectLights`, `AuthorityServer`):**
   `projection()` stays unchanged for direct callers and records a verified
   population-reviewed baseline (`references`, `allocationEpoch`,
   `populationRevision`, `registry`, `manager.registryRevision`, `mapId`,
   `resources`, `emitters`) plus `#walkOnlyProjectionEpoch`. Only versioned Walk
   `apply()` frames (which check illumination changes on `walk.ownerIndex` in
   O(1)) and timer-free `advanceServerClock()` advances carry that epoch
   forward; any non-Walk `apply()`, rollback, or timer firing invalidates it.
   `AuthorityServer.publish(false)` calls `tryProjectionForVersionedWalk()` and
   falls back to full `projection()` whenever the boundary is invalidated.
2. **Versioned native inventory publication seal (`InventoryOwnership`, `AuthorityServer`):**
   Added a monotonic `InventoryOwnership.mutationVersion` incremented on every
   transactional apply/rollback, profile bind, enrollment, and clear, plus a
   fast path in `componentOf()` when neither `container` nor `critter` is
   present and reused `component` inside `captureOwnershipValidationCensus`.
   `AuthorityServer.publish(false)` reuses sealed `itemRecords` and
   `containerRecords` across per-audience `AuthorityNativeItemPublication` /
   `AuthorityNativeContainerPublication` projection only when roster,
   `manager.registryRevision`, `mapId`/`map`/`mapEpoch`/`scriptEpoch`,
   `mutationRevision`, `ownership.lifecycleRevision`, `ownership.mutationVersion`,
   `liveReferences.allocationEpoch`, and `liveReferences.allocationRevision()`
   all match; `getSnapshot()` and every `publish(true)` always run the full
   `withNativePublicationCensus` pass.
3. **Delta Walk Ground-order candidates and zero-birth Walk draft guard (`AuthoritySourceGroundOrder`, `AuthorityServer`):**
   `prepareLoadedWalkOffset` and `prepareLoadedWalkTile` now build a compact
   1-entry, 1–2-bucket `WalkOffsetDelta` instead of cloning four 3,424-entry
   Maps in `copy(this.#state)` and scanning all 3,424 entries in
   `#sealCandidate`, applying and rolling back the delta in place with distinct
   `before`/`after` `State` wrappers. `AuthorityServer.commitPcWalk` marks
   `#inPcWalkDraft` so `finalizeDraft()` skips `inventoryRecipePrototypes.assertCurrent()`
   during pure PC Walk drafts while retaining it on all script, item, and
   checkpoint drafts.
4. **Critter terrain versioned Walk projection, resource validation deduplication, and campaign query fast paths (`AuthorityCritterTerrainState`, `AuthorityResources`, `OriginalResourceSources`, `OriginalCampaignState`):**
   - `AuthorityCritterTerrainState` hoists native entity type keys into a `Set`
     and adds `tryProjectionForVersionedWalk()` keyed on `(registry, manager.registryRevision)`
     while still running live `assertEntityAllocation()` and `effectiveWading()`
     on each published critter.
   - `AuthorityResources.#reading()` / `#maximum()` eliminate 3× redundant
     per-actor `validate()` calls down to 1× live `validate()`, freeze and cache
     `special` effect descriptors per `row.effects`, and `OriginalResourceSources`
     keeps a persistent `statProof` raw-planning recipe instead of creating and
     disposing one on every call while memoizing pure maxima arithmetic after
     live `validate()`.
   - `OriginalCampaignState` adds an internal `rawPlayer()` reader for
     `rewardedQuestIds`, `questStates`, `questState`, `knowsRumor`, and
     `areaKnown` so `progression.stateForDraft()` no longer `structuredClone`s
     the entire player campaign object on every tick.
5. **Campaign benchmark stability (`scripts/verify/alpha-desktop-client.cts`):** Added a
   2-rAF settle and `charisma === 9 && points === 4` check after clicking
   `refresh-character` before calling `refreshCompanions()` so faster authority
   responses do not race an in-flight character request.

On the 25-tick headless Shrouded Hills Walk V8 CPU profile, total
`#advanceSimulationSteps` JS dropped from 2,227.4 ms (`47f5e8a`) to **691.0 ms**
(-69.0% vs Wave 1, -77.9% vs `36e607f`), `publish` dropped from 1,236.3 ms to
**155.3 ms** (-87.4% vs Wave 1, -90.6% vs baseline), GC dropped from 811 ms to
**20.2 ms**, idle 25 ms ticks dropped to **10.53 / 12.25 ms** (p50/p95), and
Walk 25 ms ticks dropped to **16.30 / 52.78 ms** (p50/p95).

| Full Electron Shrouded Hills campaign (`--melee --melee-seed 92 --travel-restart --campaign --xvfb`) | Baseline (`36e607f`, Dec 8) | Wave 1 (`47f5e8a`, Dec 9) |          Wave 2+3 (Dec 9) | Change vs Baseline |
| ---------------------------------------------------------------------------------------------------- | --------------------------: | ------------------------: | ------------------------: | -----------------: |
| All ticks p50                                                                                        |                  210.637 ms |                 75.294 ms |             **22.845 ms** |             -89.2% |
| All ticks p95                                                                                        |                  363.753 ms |                246.375 ms |             **71.929 ms** |             -80.2% |
| Active ticks p50                                                                                     |                  278.473 ms |                181.099 ms |             **28.616 ms** |             -89.7% |
| Active ticks p95                                                                                     |                  396.942 ms |                272.406 ms |             **75.986 ms** |             -80.9% |
| Native Walk ticks p50                                                                                |                  277.138 ms |                180.620 ms |             **28.596 ms** |             -89.7% |
| Native Walk ticks p95                                                                                |                  383.690 ms |                259.353 ms |             **73.794 ms** |             -80.8% |
| Versioned offset ticks p50                                                                           |                  268.432 ms |                172.073 ms |             **32.589 ms** |             -87.9% |
| Versioned offset ticks p95                                                                           |                  360.701 ms |                238.411 ms |             **80.996 ms** |             -77.5% |
| Same-sector Walk ticks p50                                                                           |                  285.962 ms |                203.177 ms |             **50.488 ms** |             -82.3% |
| Same-sector Walk ticks p95                                                                           |                  381.658 ms |                270.420 ms |             **97.561 ms** |             -74.4% |
| Sector-crossing ticks p95                                                                            |                  926.133 ms |                738.966 ms |            **593.308 ms** |             -35.9% |
| Tick start interval p50 (delay p50)                                                                  |                           — |                         — | **26.590 ms (+1.590 ms)** |   On 25 ms cadence |
| Command acknowledgement p50 / p95                                                                    |            217.4 / 269.8 ms |          163.8 / 227.9 ms |      **144.6 / 212.8 ms** |    -33.5% / -21.1% |
| Estimated missed start slots                                                                         |                       6,481 |                     5,339 |                 **1,912** |             -70.5% |
| Active ticks above 50 ms target                                                                      |           489 of 489 (100%) |         635 of 635 (100%) |   **329 of 3,362 (9.8%)** |   90.2% `<= 50 ms` |

The matched run used the same Shrouded Hills campaign world (manifest SHA-256
`f309af1ef31b8231a63277204e5ec733a8c6ffb20cd2901443a8bb347f512fd4`), melee seed
92, Electron 44.7.0, 512 MiB old-space, 8 MiB semi-space, 8 GiB per-process
data limit, and one V8 helper. Both save and fresh-load sessions completed with
2,205 native motion drafts (1,850 offset, 160 word, 189 tile) and zero renderer
or application errors. The receipt is at
`local-data/test-results/2026-12-09-walk-versioned-boundaries/desktop.json`.

Active-tick p50 is now 28.62 ms (well under 50 ms, with 90.2% of active ticks
`<= 50 ms` and tick start delay p50 at 1.59 ms). Closing the remaining tail
(`activeTicks` p95 at 75.99 ms, `sameSectorTicks` p50 at 50.49 ms, sector
crossings at 593 ms, and melee ticks at 671 ms) is the next targeted step:
remaining headless CPU hotspots are `inventoryRecipePrototypes.assertCurrent()`
on empty clock ticks (`scripts.tick`), `AuthorityOriginalCurrentAid.#reviewCaptured`,
`AuthorityOriginalNpcAi.physical`, and `readAuthorityOriginalPcMotionInputs`.

## Closing the 50 ms Walk p95 authority gate (three matched desktop runs), 2026-12-09

Profiling the remaining 329 active ticks above 50 ms in `cf5867a` identified
two periodic tail spikes and three steady-state overheads:

1. **Versioned timer step in `AuthorityObjectLights.advanceServerClock()`:**
   Animated static light timers previously fell back to `advance()`, triggering
   two full 3,424-entity `assertPopulationReview()` passes (~48 ms) on every
   timer tick. Under a live verified Walk-only projection boundary with no
   active object color caches and unchanged owner render flags,
   `advanceServerClock()` now steps due timers via shared `#stepDueTimers()`,
   advances `#walkOnlyProjectionEpoch`, and clears only the cached emitter
   payload so `tryProjectionForVersionedWalk()` rebuilds updated emitters
   without full population rescans. Direct `advance()` calls remain unchanged.
2. **Zero-`JSON.stringify` NPC AI physical census and lazy far-idle boundary (`AuthorityOriginalNpcAi`):**
   Every 500 ms (every 20th tick), generated NPC AI previously scanned and
   `JSON.stringify`-encoded ~2,500 map entities twice per tick (~65–80 ms),
   even on far-idle scheduling-only ticks (`nearestDistance > 30`) that never
   query nearby entities. Replaced `physical()` with a flat `PhysicalFingerprint`
   and in-place `matchesPhysical()` comparator, and deferred the full map
   world census until any near-player query method (`heartbeat`, `readRuntime`,
   `assertStandpoint`, `assertNoBed`, `assertNoOverlap`, `assertNoPickup`,
   `assertNoAutoAnimates`) runs while keeping live entity/player/registry size
   checks on far-idle ticks.
3. **Campaign `player()` WeakMap cache, scheduler `append()`, empty clock ticks, and Walk-start publication preservation (`OriginalCampaignState`, `OriginalAnimationScheduler`, `ScriptEngine`, `AuthorityScripts`, `OriginalResourceSources`, `AuthorityServer`):**
   - Cached deeply frozen `OriginalCampaignState.player()` results per frozen
     player record and skill-point vector while still executing `rawPlayer()`
     and `readPoints()` live.
   - Reused a single null-prototype descriptor with numeric index in
     `OriginalAnimationScheduler.append()`.
   - Added `ScriptEngine.nextScheduledAtMs` / `AuthorityScripts.hasDueClockWork()`
     so guaranteed-empty clock-only `scripts.tick()` drafts skip
     `inventoryRecipePrototypes.assertCurrent()`.
   - Added structural `sameSpecialEffects()` matching in
     `OriginalResourceSources.maximum()` so cloned draft rows hit the pure
     arithmetic memo after live `validate()`.
   - Allowed `beginNativeMovement()` to preserve verified Walk publication
     seals across its `mutationRevision` bump (still verifying every live
     roster/ownership/reference invariant).

On the 25-tick headless Shrouded Hills Walk V8 CPU profile, `#advanceSimulationSteps`
JS dropped to **543.1 ms** (-82.6% vs baseline `3,124.0 ms`), idle 25 ms ticks
hit **7.62 / 8.80 ms** (p50/p95), and Walk ticks hit **10.73 / 46.51 ms**.

| Full Electron Shrouded Hills campaign (`--melee --melee-seed 92 --travel-restart --campaign --xvfb`) | Baseline (`36e607f`, Dec 8) |                              Run 1 |                              Run 2 |                              Run 3 |
| ---------------------------------------------------------------------------------------------------- | --------------------------: | ---------------------------------: | ---------------------------------: | ---------------------------------: |
| All ticks p50 / p95                                                                                  |        `210.64 / 363.75 ms` |             **`10.21 / 46.31 ms`** |             **`10.02 / 45.94 ms`** |             **`10.19 / 47.29 ms`** |
| Active ticks p50 / p95                                                                               |        `278.47 / 396.94 ms` |             **`24.38 / 49.25 ms`** |             **`23.64 / 48.84 ms`** |             **`24.68 / 49.97 ms`** |
| Native Walk ticks p50 / p95                                                                          |        `277.14 / 383.69 ms` |             **`24.37 / 48.10 ms`** |             **`23.58 / 46.99 ms`** |             **`24.65 / 49.06 ms`** |
| Versioned offset ticks p50 / p95                                                                     |        `268.43 / 360.70 ms` |             **`29.30 / 49.30 ms`** |             **`28.59 / 47.11 ms`** |             **`29.28 / 52.87 ms`** |
| Same-sector Walk ticks p50 / p95                                                                     |        `285.96 / 381.66 ms` |             **`44.82 / 81.29 ms`** |             **`43.87 / 91.06 ms`** |             **`45.25 / 83.44 ms`** |
| Tick start interval p50 (delay p50 / p95)                                                            |                           — | **`25.51 ms (+0.51 / +28.20 ms)`** | **`25.47 ms (+0.47 / +29.18 ms)`** | **`25.53 ms (+0.53 / +29.56 ms)`** |
| Active ticks `<= 50 ms`                                                                              |       `0%` (`489/489` over) |     **`95.2%`** (`186/3,857` over) |     **`95.2%`** (`186/3,898` over) |     **`95.0%`** (`190/3,838` over) |
| Command ack p50 / p95 (Xvfb SW renderer)                                                             |          `217.4 / 269.8 ms` |                 `123.1 / 201.8 ms` |                 `131.0 / 221.8 ms` |                 `144.0 / 212.7 ms` |
| Renderer frame interval p50 / p95 (Xvfb SW)                                                          |                           — |                 `233.4 / 450.0 ms` |                 `233.4 / 450.0 ms` |                 `233.4 / 450.0 ms` |

All three runs used the same imported Shrouded Hills campaign world (manifest
SHA-256 `f309af1ef31b8231a63277204e5ec733a8c6ffb20cd2901443a8bb347f512fd4`),
melee seed 92, Electron 44.7.0, 512 MiB old-space, 8 MiB semi-space, 8 GiB
per-process data limit, and Xvfb software rendering with zero renderer or
application errors across save and fresh-process reload. Receipts:
`local-data/test-results/2026-12-09-walk-gate-run{1,2,3}/desktop.json` and
headless two-session campaign replay
`local-data/test-results/2026-12-09-walk-gate-run1/headless.json`. Note that
under Xvfb software rendering, `renderer.uses.ackMs` is sampled on the renderer
main thread alongside 233 ms software-rendered frames (p50 command ack is
123–144 ms, while isolated client-frame collisions push p95 to 202–222 ms).
All three runs pass the 50 ms authority tick p95 gate across overall ticks
(45.9–47.3 ms), active ticks (48.8–50.0 ms), and native Walk ticks (47.0–49.1 ms).
