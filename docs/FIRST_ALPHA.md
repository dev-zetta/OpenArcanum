# First alpha scope and release milestones

Status on 2026-12-09. The local authority foundation (M1) is established. The
Shrouded Hills alpha route has a clean import command for its pinned local
installation. The integrated desktop and headless replays verify dialogue,
recruitment, dagger combat and temple travel through a fresh-session reload.
Wine and Ghidra confirm the selected Sogg behavior. Electron renderer isolation
(`nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`), the 50 ms
authority tick p95 responsiveness gate across three matched desktop runs, and
clean-environment qualification of the GitHub-built Linux AppImage (`f325408`)
on Ubuntu 24.04.5 LTS (isolated LinuxKit VM container, `--network=none`, zero
system Node/npm/dev tools, fresh XDG profile, full two-session save/reload, and
AppImage removal preserving player data) have all passed.
[Linux alpha package](LINUX_ALPHA_PACKAGE.md) · [Feature roadmap](FEATURE_ROADMAP.md)

## Implementation progress

| Area                            | Verified scope                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Work still needed                                                                                                                                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop, local server and saves | Electron owns a loopback authority process with an isolated, sandboxed renderer (`nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`). One player and read-only observers use protocol 50. Supported state uses transactional checkpoints, currently schema 91. The GitHub-built Linux AppImage passed full import, two-session save/reload and removal on Fedora 45 and in a clean Ubuntu 24.04.5 LTS LinuxKit VM container without system Node, npm or build tools. | Physical multi-distro/GPU smoke testing, code signing, and Windows/macOS packaging follow the first alpha. [Linux alpha package](LINUX_ALPHA_PACKAGE.md) and [development notes](DEVELOPMENT.md).                                                       |
| Maps and interactions           | Selected original maps render with recovered geometry, collision, roofs and lighting. Reviewed doors, container transfers, item identity and selected map transitions have client or authority tests.                                                                                                                                                                                                                                                                                 | Expand movement, terrain, visuals, sound and interactions beyond the Shrouded Hills route in later slices. [Travel](TRAVEL.md) and [inventory recovery](INVENTORY_RECOVERY.md).                                                                         |
| Combat, items and AI            | Selected original NPCs have independent damage reactions and defender reads. The equipped dagger applies damage at its original strike frame. Three matched desktop runs meet the 50 ms authority tick p95 gate under the 512 MiB / 8 MiB / 8 GiB limits. Focused replays cover armor, Electrical Shield, exhaustion, death, corpse drops, loot and decay. Utility AI and behavior trees drive owned and reviewed NPC and follower behaviors.                                         | Expand weapons, spells, turn-based combat, opponent behavior and data coverage in later slices. [NPC bodies](re/ORIGINAL_NPC_BODIES.md), [player combat](re/ORIGINAL_PLAYER_COMBAT.md) and [AI](AI.md).                                                       |
| Story, party and progression    | Desktop and headless runs verify the Charisma purchase and Sogg's recruitment and waiting state alongside the encounter and travel. Wine and Ghidra confirm the selected recruitment and Wait behavior. Character creation and more progression branches run in owned workshops.                                                                                                                                                                                                      | Implement original character creation and expand dialogue, follower and progression coverage beyond this route. [Dialogue and quests](DIALOGUE_QUESTS.md), [follower loyalty](re/ORIGINAL_FOLLOWER_LOYALTY.md) and [campaign state](re/ORIGINAL_CAMPAIGN.md). |
| Assets, scripts and modding     | The offline AppImage importer assembles and verifies both alpha regions, route scripts and sector audio from the pinned installation and the reviewed campaign inputs on both Fedora 45 and clean Ubuntu 24.04.5 LTS (offline, zero system Node/npm). The documented local corpus has 2,399 SCR files converted to editable TS7 and 709 indexed DLGs. ScriptEngine runs a verified subset of original operations.                                                                     | Full dialogue expressions, opcode behavior and external authoring are later work. [Alpha source import](ALPHA_SOURCE_IMPORT.md), [data pipeline](formats/DATA_PIPELINE.md) and [scripting](SCRIPTING.md).                                               |

## Current responsiveness baseline

### Shrouded Hills approach and travel

The alpha's first scripted approach crosses 61 tiles around the town
buildings. It previously used the ordinary engine's 1,000 ms interval per
tile. The import now sets 588 ms from the unarmed Walk atlas for this preset.
The loopback runs below used the same Shrouded Hills and Panarii Temple
resources, path, landing coordinates and audio transitions. Only the paced
world includes the new movement rule.

| Unprofiled loopback run | First Use acknowledgement | Town to temple | Temple to town | Authority tick p95 |
| ----------------------- | ------------------------: | -------------: | -------------: | -----------------: |
| Baseline at `349fadb`   |                     29 ms |        62.75 s |         5.80 s |             561 ms |
| 588 ms pace, run 1      |                     28 ms |        37.62 s |         4.09 s |             652 ms |
| 588 ms pace, run 2      |                     29 ms |        37.64 s |         4.11 s |             642 ms |

The paced Linux Electron smoke reached the temple in 38.71 s. It observed
588 ms steps in the client and completed the round trip with zero logged errors.
A separate paced replay used both entrances and restored the temple location
and sound state from a checkpoint in a fresh authority process.

The unprofiled timings use Node 24.14.1 on the local Linux x86_64 Ryzen 9
5900XT at a configured 50 ms tick interval. All runs cross 65 tiles over
the round trip. The separate CPU profile points to the Source Ground and
runtime allocation reviews during physical placement. The experiment that
removed an internal reference checkpoint projection left tile-commit cost
within the observed variance and was withdrawn.

The shorter route time comes from movement pacing. The 50 ms tick gate
remains open. Busy tile commits consume nearly the entire new step interval,
and the paced runs spend a larger share of their ticks on those commits.
[Alpha import](ALPHA_SOURCE_IMPORT.md)

Run the alpha benchmark from the checkout you want to measure. Supply the
assembled world built with `--scripts` and `--audio-source`, and a fresh
receipt filename under the existing `local-data/test-results/` directory.
[Alpha import instructions](ALPHA_SOURCE_IMPORT.md)

```sh
npm run benchmark:alpha -- \
  --data local-tmp/scratch/shrouded-hills-world \
  --out local-data/test-results/alpha-route-new.json
```

The command builds a disposable authority bundle from that checkout and
connects a separate loopback client. It checks the starting tile, both Use
commands, 65 physical tile commits, both map epochs, the landing tiles and
sound schemes. The receipt records the SHA-256 of the bundle and world
manifest, accepted path hashes, observed positions, acknowledgement and
travel times, and nearest-rank p50, p95 and maximum durations for ticks,
movement operations and snapshot publication. Tick duration measures the
awaited simulation and excludes overlapping calls, which have a separate
count. The receipt groups ticks by completed scripted travel, sector
crossing, movement within a sector, and frames without a tile step. A tick
with several kinds of work counts once, in that order. Each group has an
over-budget count, and the five slowest ticks include their activity counts.
This replay covers the authority and wire behavior. Renderer FPS and
desktop save/reload are separate release checks.

On 2026-11-22 the checkout benchmark reproduced every recorded position
and both accepted path hashes from the earlier replay. The first Use
acknowledged in 29 ms, the town approach took 37.15 s and the return took
3.55 s. Authority tick p95 was 256 ms against the 50 ms target. The local
receipt is `local-data/test-results/2026-11-22-alpha-allocation-roster/checkout-benchmark.json`.

The historical measurements below used the corresponding frozen bundles
and the original replay in `local-tmp/scratch/alpha-perf/`.

### Ground transaction apply

Ground journals with no allocation changes reuse their live leases while the
same reference table is installed. Apply still checks the complete reference
population, each physical pose, ordering input, loaded and Find membership,
and the current reference revision. Bound allocation changes, replacement
tables and restores retain the full allocation-matching path.

| Unprofiled paced round trip | Tile commit p95 | Authority tick p95 | Town to temple |
| --------------------------- | --------------: | -----------------: | -------------: |
| Baseline at `80ef3ee`       |          627 ms |             655 ms |        37.67 s |
| Retained leases, run 1      |          548 ms |             528 ms |        37.56 s |
| Retained leases, run 2      |          506 ms |             513 ms |        37.57 s |

All three loopback runs recorded the same 65 physical tile commits, every
path position, and both scripted landings and audio transitions. Tick p95
fell by 19–22%. Ground preparation accounted for about 220 ms per crossing
at the median in these runs.

The comparison used `retained-ground.cjs` and the same paced world.
Local receipts are under `local-data/test-results/2026-11-20-alpha-ground/`.
The test suite checks that an untouched actor's unjournaled offset still
rejects apply, then confirms
retry and rollback restore the exact state. The production engine replay used
both entrances and restored the temple checkpoint and audio on a fresh server.

### Ground transaction preparation

Ground validation compares live tile and offset coordinates directly. It
checks Find membership by comparing sector coordinates and reuses the link
checks from the before-state for unchanged entries when sealing a journal
without a bound allocation candidate. The before-state scan, apply and undo
of applied state still review the live population. The focused tests include
invalid coordinates, changed links, offset providers, births and rollback.

| Unprofiled paced round trip | Preparation median | Tile commit p95 | Authority tick p95 |
| --------------------------- | -----------------: | --------------: | -----------------: |
| Baseline at `11f9a0b`       |             219 ms |          494 ms |             509 ms |
| Direct comparison, run 1    |             190 ms |          439 ms |             448 ms |
| Direct comparison, run 2    |             188 ms |          437 ms |             441 ms |

Both runs preserved the exact route through all 65 crossings, both landing
positions, and the scripted audio transitions. Median preparation fell by
13–14%, and the approach took about 37.4 seconds in both runs. The production
engine replay used both temple entrances and restored temple position and
audio on a fresh server. The 50 ms tick goal remains open. About 13 of the 14
seconds sampled in baseline preparation belong to the full validation scans,
with allocation checks as the largest component.

The comparison used `scalar-ground-final.cjs` and the same paced world.
Local receipts are under
`local-data/test-results/2026-11-20-alpha-ground-preparation/`.

### Runtime reference validation

An ordinary liveness check now reviews source history, its initial rows and
its owning world through the existing cache certificate reader. Explicit
temporary-ID reads and joined transaction supplier checks keep their own
validation. Allocation binding checks still run against the current world.
A regression test checks that a forged initial-row wrapper is rejected before
its getter runs and that revoking source history invalidates a warmed read.

| Unprofiled paced round trip       | Preparation median | Tile commit p95 | Authority tick p95 |
| --------------------------------- | -----------------: | --------------: | -----------------: |
| Fresh baseline at `12b2bea`       |             190 ms |          461 ms |             467 ms |
| Consolidated source review, run 1 |             177 ms |          427 ms |             424 ms |
| Consolidated source review, run 2 |             184 ms |          441 ms |             451 ms |

Both runs kept all 65 tile crossings, the same landings and audio transitions.
Median preparation fell by 3–7%. The production engine replay restored the
temple checkpoint on a fresh server with its expected position and audio.
Tick times varied across runs and still exceed the 50 ms target. In the
baseline profile, allocation reads accounted for about 8.4 of the 11.9
sampled seconds in movement preparation.

The comparison used `source-history-review-final.cjs` and the same paced world.
Local receipts are under
`local-data/test-results/2026-11-20-alpha-ground-allocation/`.

### Object pool handle validation

The shared format reader derives the signed slot and generation directly from
the handle's two DWORDs. It validates the record shape and checks the current
pool header on each lookup. The format suite compares extraction with an
independent signed 64-bit implementation across word and generation boundaries.
[Original object pool](re/ORIGINAL_OBJECT_POOL.md)

| Unprofiled paced round trip  | Preparation median | Tile commit median | Authority tick p95 |
| ---------------------------- | -----------------: | -----------------: | -----------------: |
| Baseline at `ae14c29`, run 1 |             175 ms |             398 ms |             421 ms |
| DWORD validation, run 1      |             164 ms |             372 ms |             394 ms |
| Baseline at `ae14c29`, run 2 |             173 ms |             394 ms |             416 ms |
| DWORD validation, run 2      |             163 ms |             370 ms |             391 ms |

All four runs matched the world manifest and every position on the 65-tile
round trip. Median tile-commit work fell by 6–7%, and the first approach
took about 37.3 seconds in both candidate runs. The production engine replay
used both temple entrances and restored the checkpoint and its audio state
on a fresh server. Tick p95 remains above the 50 ms target.

The comparison used `pool-dwords.cjs` and the same paced world.
Local receipts are under `local-data/test-results/2026-11-20-alpha-handle-read/`.

### Same-sector movement preparation

A single move within one sector captures the destination bucket's ordering
data during its full before-state audit. The splice uses those detached facts
and seals the journal in the same operation. Preflight, apply and rollback of
applied state still audit the live world. Cross-sector, multi-operation and
allocation-changing journals use their existing preparation path.

| Unprofiled paced round trip | Preparation median | Tile commit median | Authority tick p95 |
| --------------------------- | -----------------: | -----------------: | -----------------: |
| Fresh baseline at `97960e4` |             163 ms |             367 ms |             386 ms |
| Single audit, run 1         |              82 ms |             286 ms |             303 ms |
| Single audit, run 2         |              84 ms |             293 ms |             309 ms |

Both runs matched all 65 tile crossings and both landing positions. Median
preparation fell by 48–50%, and authority tick p95 fell by 20–22%. The first
approach took about 37.2 seconds at the 588 ms walking pace. The production
replay used both temple entrances and restored temple position and audio on
a fresh server. The 50 ms tick target remains open.

The comparison used `loaded-move-audit-final.cjs` and the same paced world.
Local receipts are under
`local-data/test-results/2026-11-21-alpha-movement-audit/`.

### Current-ID cache verification during apply

The retained-allocation audit reuses the decoded identity for an exact
current ObjectID. Each apply still checks the installed roster, current
cache mapping, active target and live pool slot. The regression warms a
static object's null ID, initializes its positional ID under the same
allocation table and verifies that the audit rejects a later invalid slot.
About 1.7 of 8.4 sampled seconds in baseline movement apply were in the
current-ID cache coverage check.

| Unprofiled paced round trip | Tile commit median | Authority tick p95 |
| --------------------------- | -----------------: | -----------------: |
| Fresh baseline at `9a63b3f` |             294 ms |             312 ms |
| Reused ID decoding, run 1   |             273 ms |             289 ms |
| Reused ID decoding, run 2   |             283 ms |             299 ms |

Both runs matched all 65 crossings, the scripted landing positions and the
audio transitions. Median tile-commit work fell by 4–7%. The production
build used both entrances and restored the temple checkpoint and audio on
a fresh server. The 50 ms tick target remains open.

The comparison used `current-id-cache-audit.cjs` and the same paced world.
Local receipts are under
`local-data/test-results/2026-11-21-alpha-movement-validation/`.

### Installed handle lookup

The reference table records lookup keys for its own immutable handles. An
ordinary allocation read can use that key when the handle is the exact one
in the current table. Every read checks the live pool slot and actor binding.
Copied and caller-owned inputs go through normal parsing. The regression
mutates a copied handle between reads and checks that an accessor-backed
handle fails without executing the getter.

| Unprofiled paced round trip  | Preparation median | Tile commit median | Authority tick p95 |
| ---------------------------- | -----------------: | -----------------: | -----------------: |
| Fresh baseline at `aa6f258`  |              85 ms |             279 ms |             297 ms |
| Reused installed keys, run 1 |              79 ms |             257 ms |             274 ms |
| Reused installed keys, run 2 |              79 ms |             264 ms |             281 ms |

Both replays matched all 65 crossings, the landing positions and the audio
transitions. Median tile-commit work fell by 5–8%. The production replay
used both temple entrances and restored the checkpoint and audio on a
fresh server. The 50 ms tick target remains open.

The comparison used `installed-handle-keys.cjs` and the same paced world.
Local receipts are under
`local-data/test-results/2026-11-21-alpha-allocation-word-read/`.

### Plain-data pose checks during same-sector moves

An ordinary same-sector movement audit can use one live allocation read
for the pose and ordering checks. The path verifies the defining allocation
and pool readers, a genuine Manager lease and the plain fields consumed by
the pose check. Callback-backed poses keep their separate allocation check
before ordering facts are read. Each transaction phase reviews the live
world. The regression changes a component during a pose getter and verifies
that preparation rejects it and accepts an honest retry.

| Unprofiled paced round trip | Tile commit median | Tile commit p95 | Authority tick p95 |
| --------------------------- | -----------------: | --------------: | -----------------: |
| Fresh baseline at `40d52f1` |             256 ms |          287 ms |             273 ms |
| One allocation read, run 1  |             244 ms |          281 ms |             259 ms |
| One allocation read, run 2  |             248 ms |          284 ms |             264 ms |

Both replays matched all 65 crossings, both landings and the audio
transitions. The production build used both entrances and restored the
temple checkpoint and audio on a fresh server. The 50 ms tick target
remains open.

The frozen-region serialization variant was dropped after tile-commit p95
rose from 287 ms to 297–307 ms in two unprofiled replays.
The 2026-11-26 retry stored signatures by immutable region identity and
continued to check live map bindings and serializers. The 235 ms baseline
tile median moved to 223 ms and 262 ms with the candidate across two runs.
The retry was withdrawn after the improvement failed to repeat.

The comparison used `plain-pose-final.cjs` and the same paced world.
Local receipts are under `local-data/test-results/2026-11-22-alpha-ground-pose/`.

The apply-time roster experiment kept all 65 crossings, landings and sound
transitions. In two fresh unprofiled repeats, its median tile commit
increased from 245 ms to 247–248 ms and tick p95 went from 262 ms to
263–265 ms. The experiment was withdrawn. Local comparison receipts are
under `local-data/test-results/2026-11-22-alpha-allocation-roster/`.

### Pool-issued handle validation

The original object pool recognizes the exact records it froze at
construction and reuses their shape validation. It still checks the
receiving pool's current slot and generation on every lookup. External
records and handles passed through an overridden freeze use the full
own-DWORD reader. Focused tests cover foreign pool bounds, a released slot
reused with a new generation, malformed records and the freeze receiver.
[Original object pool](re/ORIGINAL_OBJECT_POOL.md)

| Unprofiled checkout benchmark | Tile commit median | Authority tick p95 |
| ----------------------------- | -----------------: | -----------------: |
| Baseline at `d98b2d9`, run 1  |             252 ms |             268 ms |
| Baseline at `d98b2d9`, run 2  |             245 ms |             263 ms |
| Issued handles, trial 1       |             241 ms |             258 ms |
| Issued handles, trial 2       |             236 ms |             252 ms |
| Issued handles, final build   |             235 ms |             253 ms |

All five runs matched the world manifest, movement recordings, accepted
paths, both landings and sound transitions. Median tile work fell 4–7%
in the final build, and the town approach stayed near 37.2 seconds.
The production authority restored the temple checkpoint on a fresh server
and used both entrance objects and the return object without logged errors.
Authority tick p95 still exceeds the 50 ms target. Local receipts are under
`local-data/test-results/2026-11-22-alpha-validation/`.

### Terrain snapshot publication

Public terrain snapshots check every registered object's live identity and
terrain state. The Manager now performs immediate registration checks
without minting leases, and the projection sorts only the published critter
IDs. Checkpoints still serialize all admitted objects in canonical order.

| Unprofiled paced round trip  | Publication median | Authority tick median | Authority tick p95 |
| ---------------------------- | -----------------: | --------------------: | -----------------: |
| Baseline at `780de13`, run 1 |           13.09 ms |              13.58 ms |             257 ms |
| Terrain projection, run 1    |            9.72 ms |              10.17 ms |             253 ms |
| Baseline at `780de13`, run 2 |           13.15 ms |              13.63 ms |             250 ms |
| Terrain projection, run 2    |            9.74 ms |              10.18 ms |             228 ms |

Median publication fell by 26%. Both candidate runs matched the baseline
world, accepted paths, all 65 crossings, both landings and audio.
The checkout benchmark recorded 9.36 ms median publication and 241 ms tick
p95. The production authority restored the temple checkpoint in a fresh
server and used both entrances and the return object without logged errors.
Authority tick p95 still exceeds the 50 ms target. Local receipts are under
`local-data/test-results/2026-11-22-alpha-ground-audit/`.

### Movement tick budget

The 2026-11-26 checkout benchmark reproduced both landings and all 65
crossings with the same authority bundle as the fresh baseline. It recorded
510 ticks at 251 ms p95 overall.

| Tick activity            | Ticks | Over 50 ms |      p50 |  Maximum |
| ------------------------ | ----: | ---------: | -------: | -------: |
| No tile step             |   445 |          0 |    10 ms |    18 ms |
| Movement within a sector |    61 |         61 |   247 ms |   296 ms |
| Sector crossing          |     2 |          2 |   313 ms |   326 ms |
| Scripted travel          |     2 |          2 | 1,173 ms | 1,201 ms |

Both scripted travel ticks included a final step within a sector. The Use
completion itself took 938 and 950 ms. All 65 over-budget ticks included a
tile step. The local receipt is
`local-data/test-results/2026-11-26-alpha-movement/tick-activity.json`.

### Isolated tile placement

Use the same assembled world and a new receipt filename.

```sh
npm run benchmark:alpha -- \
  --data local-tmp/scratch/shrouded-hills-world \
  --out local-data/test-results/alpha-tile-new.json --tile-cpu
```

The benchmark loads the authority world and alternates between the spawn
and its first neighboring tile on the scripted route. It verifies positions
before and after each real placement, warms up for 10 steps and reports
process CPU and wall time for the next 20. The normal route benchmark covers
the live clock, socket publication, sector crossings and scripted arrivals.

The lease experiment tried reusing the immediate stock lease validation
during a same-sector audit. Median tile time across the live runs overlapped
at 228–243 ms on the baseline and 233–236 ms with the change. Two isolated
repeats measured 226–228 ms CPU at baseline and 228–235 ms CPU with the change.
The experiment was withdrawn. The checkout command measured 233 ms median
CPU on the restored baseline. Local receipts are under
`local-data/test-results/alpha-single-lease-review/`.

### Executable pose checks

The alpha checkpoint contains 10,415 ground rows, including 7,001
metadata-only rows. Movement audits now check eligibility for the
callback-free pose shortcut only on rows with an executable actor. The
audit still checks allocation identity and ground membership on every row.

| Isolated placement                       | Median CPU |  CPU p95 |
| ---------------------------------------- | ---------: | -------: |
| Baseline at `8e08d4d`, run 1             |   241.7 ms | 248.4 ms |
| Skip pose eligibility on metadata, run 1 |   236.9 ms | 263.1 ms |
| Baseline at `8e08d4d`, run 2             |   237.7 ms | 243.3 ms |
| Skip pose eligibility on metadata, run 2 |   232.7 ms | 234.5 ms |

Median CPU fell by about 5 ms in both comparisons. The p95 results varied.
The live replay matched all 65 crossings and both landings and audio
transitions. Its tick p95 was 249 ms against the 50 ms target. The
production authority restored the temple checkpoint and completed the
travel checks without logged errors. Local receipts are under
`local-data/test-results/alpha-placement-audit/`.

### Permanent ID cache keys

Permanent ID cache entries now retain the lookup key when both raw handle
words are frozen own data. Other handles are read again at lookup time.
Population audits still resolve the current target and validate its live
pool slot and exact handle words.

| Isolated placement           | Median CPU |  CPU p95 |
| ---------------------------- | ---------: | -------: |
| Baseline at `df5fada`, run 1 |   235.4 ms | 240.7 ms |
| Cached keys, run 1           |   233.4 ms | 238.1 ms |
| Baseline at `df5fada`, run 2 |   236.6 ms | 247.3 ms |
| Cached keys, run 2           |   234.1 ms | 240.6 ms |

Both comparisons used the isolated benchmark with the paced original-data
world, a 512 MiB Node old-space limit and an 8 MiB semi-space limit. A packed
numeric index measured 238.2 ms median CPU and was dropped.

The live round trip matched all 65 crossings, both path hashes, both landings
and both sound transitions. Tick p95 was 247.1 ms against the 50 ms target.
Live tile commit median moved from 236.6 to 233.9 ms, and its p95 rose from
253.8 to 264.2 ms in the single round-trip comparison. A fresh production
authority restored the temple checkpoint and completed the travel and sound
checks with zero logged errors.
Local receipts are under `local-data/test-results/alpha-reference-cache-keys/`.

### Live tile-placement p95

The live CPU profile sampled all 63 same-sector placements, including the
last step in each travel tick. Ground validation accounted for 81% of the
sampled time in the ten slowest same-sector placements. Live allocation
reads accounted for 44%, within that validation total.

Ground now reuses the signature of admitted frozen sector bounds. Each
audit still checks live map identity, dimensions, region identity and source
lifetime. Mutable regions and replacement serializers or `toJSON` hooks
still use live serialization. Across the ten slowest same-sector placements
in each profile, the repeated Ground scope checks fell from 206 to 61 ms of
sampled time. Live allocation reads accounted for 48% of the follow-up profile
in those placements, including 34% in actor binding review.

| Unprofiled live route        | Tick p95 | Same-sector tick p95 | Tile commit p95 |
| ---------------------------- | -------: | -------------------: | --------------: |
| Baseline at `0a2258a`, run 1 | 254.3 ms |             265.2 ms |        257.6 ms |
| Reused signatures, run 1     | 233.0 ms |             242.9 ms |        251.9 ms |
| Baseline at `0a2258a`, run 2 | 245.8 ms |             255.1 ms |        263.4 ms |
| Reused signatures, run 2     | 240.1 ms |             248.8 ms |        239.6 ms |

All comparisons used the paced original-data world at the configured
50 ms interval, with a 512 MiB Node old-space limit and an 8 MiB semi-space
limit. Live tick p95 fell by 5.7–21.3 ms across the paired runs, with all 65
movement ticks still above budget. All runs matched the 65 crossings, both
path hashes, landings and sound transitions. A fresh production authority
restored the temple checkpoint and completed the travel and sound checks
without logged errors. Local receipts and sampled stacks are under
`local-data/test-results/alpha-live-placement/`.

### Registry reads during allocation review

Allocation checks and actor binding reviews frequently read the sealed
entity registry. Its getter now resolves the exact receiver to the current
slot in one weak lookup. The getter and writer observe the same slot across
installs and rollbacks. Retaining the getter leaves the owner and its actor
graph collectible.

| Unprofiled live route         | Tick p95 | Same-sector tick p95 | Tile commit p95 |
| ----------------------------- | -------: | -------------------: | --------------: |
| Baseline at `d196997`, run 1  | 237.4 ms |             248.0 ms |        245.4 ms |
| Direct registry lookup, run 1 | 234.0 ms |             243.8 ms |        257.9 ms |
| Baseline at `d196997`, run 2  | 235.1 ms |             244.6 ms |        248.4 ms |
| Direct registry lookup, run 2 | 230.9 ms |             240.0 ms |        234.2 ms |

Live tick p95 fell by 3.4–4.2 ms. The tile commit tail varied, and all 65
movement ticks remained above 50 ms. The live profiles recorded 87 ms in
the registry getter before the change and 5 ms afterward across the ten
slowest same-sector placements in each run. Actor binding still took 34%
of the sampled time in those placements.

The routes matched all crossings, path hashes, landings and sound changes
with the paced original-data world and the existing 512 MiB old-space and
8 MiB semi-space limits. A fresh production server restored the temple
checkpoint and completed the sound checks without logged errors. Local
receipts are under
`local-data/test-results/alpha-live-binding/`.

Sharing a component's native weak dereference and checking registration
eligibility earlier produced mixed same-sector results. Combining the
earlier eligibility check with the registry change yielded 232.2–238.6 ms
overall. Only the registry change repeated its same-sector p95 improvement.

### Actor component and lease checks

Ordinary actor binding reviews iterate component slots directly. Each
present slot still checks the component token, object identity and prototype
alias.
Custom iteration and component readers still run with their original
receivers. Native component proxies use the standard property read when
`Reflect.get` is unchanged.

Lease admission uses the provenance of the Manager's frozen lease and
native weak references. It checks the current `deref` dispatch, allocation
token, owner, ID and live registry membership. Sealed registries supply
their current view directly. Replacement weak references retain their
original admission path.

| Unprofiled live route           | Tick p95 | Same-sector tick p95 | Tile commit p95 |
| ------------------------------- | -------: | -------------------: | --------------: |
| Baseline at `308e17a`, run 1    | 230.2 ms |             239.2 ms |        244.8 ms |
| Indexed component review, run 1 | 224.4 ms |             235.5 ms |        224.8 ms |
| Baseline at `308e17a`, run 2    | 228.5 ms |             238.7 ms |        229.5 ms |
| Indexed component review, run 2 | 218.5 ms |             228.1 ms |        240.4 ms |

Live tick p95 fell by 5.8–10.0 ms across the paired runs. Tile commit p95
varied, and all 65 movement ticks remained above the 50 ms budget. The
version with just the lease and proxy changes measured
228.4–228.5 ms tick p95. Across the ten slowest same-sector placements in
each profile, sampled lease admission time fell from 87 to 41 ms and
actor binding review fell from 793 to 709 ms.

The runs used the same original-data world and 512 MiB old-space and 8 MiB
semi-space limits. All crossings, paths, landings and audio transitions
matched. A fresh production authority restored the temple checkpoint and
completed the travel and audio checks without logged errors. Local receipts
are under
`local-data/test-results/alpha-live-actor-review/`.

### Player step preparation and preflight

An ordinary same-sector player step now reviews the moving actor and the
destination bucket during preparation. The complete Ground before-state
audit runs at the required preflight, after preparation and before physical
movement. Apply still audits the installed reference population and the
physical after-state. Cross-sector movement and general spatial journals
retain their existing validation phases.

| Unprofiled live route               | Tick p95 | Same-sector tick p95 | Preparation p95 |
| ----------------------------------- | -------: | -------------------: | --------------: |
| Baseline at `f6eac9a`, run 1        | 224.2 ms |             234.2 ms |         67.5 ms |
| Destination-only preparation, run 1 | 165.8 ms |             171.5 ms |          5.9 ms |
| Baseline at `f6eac9a`, run 2        | 224.5 ms |             234.2 ms |         67.3 ms |
| Destination-only preparation, run 2 | 160.9 ms |             170.2 ms |          5.7 ms |

Live tick p95 fell by 58.3–63.6 ms across the paired runs. All 65 movement
ticks still exceeded 50 ms. The comparison used the original-data route
with a 512 MiB Node old-space limit and an 8 MiB semi-space limit. Across
the ten slowest same-sector placements in each profile, sampled actor
binding time fell from 709 to 494 ms.

All crossings, recorded paths, landings and audio transitions matched. A
fresh production authority restored the temple checkpoint and completed
the travel and sound checks without logged errors. Local receipts are under
`local-data/test-results/alpha-ground-validation/`.

### Player step apply and reference population

For a same-sector player step that retains its sealed registry, the Ground
after-state audit supplies the live actor binding checks for the reference
population review. The combined audit checks the exact Source roster and
ordered registry, validates current-ID cache coverage, and verifies that
the Ground scan reviewed every installed actor. The reader expires when
the audit returns. Ground still checks the physical pose, ordering and
current lease, including the fresh allocation read for callback-backed poses.
Other registry and journal paths use the separate reviews.

| Unprofiled live route        | Tick p95 | Same-sector tick p95 | Tile commit p95 |
| ---------------------------- | -------: | -------------------: | --------------: |
| Baseline at `2959761`, run 1 | 165.0 ms |             170.8 ms |        159.9 ms |
| Shared apply review, run 1   | 147.9 ms |             156.3 ms |        145.5 ms |
| Baseline at `2959761`, run 2 | 165.3 ms |             171.1 ms |        161.0 ms |
| Shared apply review, run 2   | 149.2 ms |             160.9 ms |        159.9 ms |

Live tick p95 fell by 16.1–17.1 ms with the same original-data world,
512 MiB Node old-space limit and 8 MiB semi-space limit. All 65 movement
ticks still exceeded 50 ms. Across the ten slowest same-sector placements
in each profile, sampled allocation member review time fell from 275 to
153 ms.

All crossings, recorded paths, landings and audio transitions matched. A
fresh production authority restored the temple checkpoint and completed
the travel and audio checks without logged errors. Local receipts are under
`local-data/test-results/alpha-ground-apply/`.

### Ground preflight and physical player placement

For a same-sector player tile step with an exact, reversible physical
placement and a sealed registry, Ground verifies the mover at preflight.
Preparation still reviews the destination ordering. After geometry callbacks
return, placement rechecks the coordinate and occupancy write targets before
installing them. Ground then uses the shared after-state audit to review every
actor binding and lease. If the audit detects a change, the world commit
discards the uninstalled Ground journal and restores the player's pose and
occupancy. Cross-sector and unverified placements use the existing preflight.

| Unprofiled live route                         | Tick p95 | Same-sector tick p95 | Tile commit p95 |
| --------------------------------------------- | -------: | -------------------: | --------------: |
| Baseline at `8fae2c3`, run 1                  | 139.1 ms |             144.3 ms |        138.2 ms |
| Ground preflight checks only the mover, run 1 |  86.7 ms |              94.6 ms |         93.5 ms |
| Baseline at `8fae2c3`, run 2                  | 146.9 ms |             156.0 ms |        164.5 ms |
| Ground preflight checks only the mover, run 2 |  84.6 ms |              93.0 ms |         83.1 ms |

Live tick p95 fell by 52.3–62.2 ms in the paired runs. All 65 movement ticks
in each run exceeded the 50 ms target. The comparison used the same
original-data world, with a 512 MiB Node old-space limit, an 8 MiB semi-space
limit and the standard 8 GiB process data cap. Across the ten slowest
same-sector placements in each CPU profile, sampled time in actor binding
checks fell from 468 ms to 248 ms.

This command reruns the route from the checkout with a separate receipt.

```sh
npm run benchmark:alpha -- \
  --data local-tmp/scratch/alpha-world-walk-pace-v1 \
  --out local-data/test-results/alpha-ground-placement-window/recheck-live.json
```

All runs matched the recorded crossings, paths, landings and audio.
A fresh production authority restored the temple checkpoint and completed
the return trip with no errors on stderr. Local receipts are under
`local-data/test-results/alpha-ground-placement-window/`.

### Allocation leases during the Ground after-state audit

Ground uses one fresh read to verify callback-free Manager leases. The read
checks the allocator token, actor identity, weak-reference dispatch, and
current registry membership. Custom leases and callback-backed fields retain
the original `isCurrent()` call. Ground still repeats the allocation read
after a callback-backed pose and verifies the current binding and lineage.

| Unprofiled live route        | Tick p95 | Same-sector tick p95 | Tile commit p95 |
| ---------------------------- | -------: | -------------------: | --------------: |
| Baseline at `851f932`, run 1 |  86.7 ms |              94.6 ms |         93.5 ms |
| Baseline at `851f932`, run 2 |  89.0 ms |              98.5 ms |         87.5 ms |
| Single lease read, run 1     |  85.0 ms |              90.8 ms |         84.7 ms |
| Single lease read, run 2     |  86.9 ms |              91.2 ms |         80.7 ms |
| Single lease read, run 3     |  87.6 ms |              94.5 ms |         83.9 ms |

Tile commit p95 was lower in all three runs. Overall live tick p95 ranges
overlapped, and all 65 movement ticks in each run exceeded 50 ms. In the
same-sector CPU samples, Ground's direct lease work fell from 166 ms to
131 ms across the route. Actor binding review accounted for 31% of the
updated same-sector profile.
The component loop experiment measured 87.1–89.3 ms live tick p95
and was withdrawn. All measurements used the same original-data world, with
512 MiB Node old-space, 8 MiB semi-space and the standard 8 GiB process
data cap.

Use a fresh receipt to rerun the live route from the checkout.

```sh
npm run benchmark:alpha -- \
  --data local-tmp/scratch/alpha-world-walk-pace-v1 \
  --out local-data/test-results/alpha-ground-after-state/recheck-live.json
```

The engine build, test type checks and 19 focused tests passed, including
in-flight component changes, an expiring custom lease and pooled actor reuse.
The live reports matched crossings, paths, landings and audio. A fresh
production authority restored the temple checkpoint and completed the return
trip with no errors on stderr. Local receipts are under
`local-data/test-results/alpha-ground-after-state/`.

### Sealed membership in RuntimeReferences and Universe

During a retained Ground audit, Universe can reuse membership admitted
against the exact sealed registry also used by RuntimeReferences. The
member must still resolve to the specific entity captured in that
generation. If a supplier switches the live registry, the member checks
membership in the current registry. Prototype and component bindings,
lineage, and allocation leases still run their live checks.

| Unprofiled live route           | Tick p95 | Same-sector tick p95 | Tile commit p95 |
| ------------------------------- | -------: | -------------------: | --------------: |
| Baseline at `1d80cda`, run 1    |  86.9 ms |              91.2 ms |         80.7 ms |
| Reused sealed membership, run 1 |  87.8 ms |              94.6 ms |         87.0 ms |
| Baseline at `1d80cda`, run 2    |  87.6 ms |              94.5 ms |         83.9 ms |
| Reused sealed membership, run 2 |  86.8 ms |              92.8 ms |         81.4 ms |

The change removes two registry lookups per eligible member. Live p95
was comparable in these runs, and all 65 movement ticks in each run exceeded
50 ms. The broader experiment that checked for callback-free component and
lease access measured 90.6–95.5 ms live p95 and was withdrawn. The runs used
the same original-data world, 512 MiB Node old-space, 8 MiB semi-space and
the standard 8 GiB process data cap.

Across the same-sector CPU samples, Universe allocation review fell from
471 ms to 441 ms while the encompassing RuntimeReferences binding review
rose from 1,452 ms to 1,679 ms. The live repeats are the latency measure.

Use a fresh receipt to repeat the route from the checkout.

```sh
npm run benchmark:alpha -- \
  --data local-tmp/scratch/alpha-world-walk-pace-v1 \
  --out local-data/test-results/alpha-shared-member-binding/recheck-live.json
```

The engine build, type checks and 24 focused tests passed. The new
regressions replace a component and install a different sealed registry
from inside the Universe lookup. Both changes reject the Ground apply.
The real-data runs matched paths, landings and audio. A fresh authority
restored the temple checkpoint and completed the route with no errors on
stderr. Local receipts are under
`local-data/test-results/alpha-shared-member-binding/`.

### Desktop performance on the clean import

The desktop benchmark starts the Linux Electron client through the Start
button and uses the client's ordinary Use commands for the temple round trip.
It records loopback acknowledgements, elapsed authority tick work while the
route is active, and renderer `requestAnimationFrame` intervals. It verifies
all 65 tile placements, the two landings and their sound selections, and
checks for renderer errors. The Linux reference was an AMD Ryzen 9 5900XT
with Electron 44.7.0 and a private 1280×900 Xvfb display. The authority used
512 MiB Node old-space, 8 MiB semi-space and an 8 GiB process data cap.
Renderer intervals describe this display setup, including loading.

Terrain publication now reads each object's type once per pass. Inventory
validation also reads the owner type once and skips competing claims when
the owner's list is empty. It still checks for unlisted items pointing at
that owner. Both reads stay live on each pass. In separate CPU-profiled
replays, direct samples in terrain publication fell from 1.82 to 1.61 s
across the route. Inventory component classification fell from 1.19 to 0.55 s.

| Metric                                | Baseline at `5720b94` |        Updated |
| ------------------------------------- | --------------------: | -------------: |
| All authority ticks, p95              |          66.7–69.0 ms |   65.6–66.4 ms |
| Same-sector ticks without travel, p95 |          72.7–78.5 ms |   72.0–74.3 ms |
| Active authority ticks, p95           |        240.2–248.1 ms | 236.2–242.3 ms |
| Tile placements, p95                  |          66.1–75.3 ms |   66.4–72.0 ms |
| Use acknowledgements, p95             |          79.0–80.7 ms |   79.5–83.3 ms |
| Renderer frame intervals, p95         |               83.4 ms |        83.4 ms |

The ranges cover three unprofiled runs per build, with identical paths,
landings, sound selections, and desktop/UI bundles. The 61 ordinary movement
ticks improved modestly. Every active tick exceeded 50 ms. The two sector
crossings per updated run took 236–255 ms and the two door transition ticks
took 882–1,163 ms. Those four ticks dominate active p95. Each run issued two
Use commands and reported no renderer console errors. The engine and tooling
type checks and 56 focused tests passed, including reciprocal inventory,
collision and strike-frame checks. A fresh authority restored the temple
checkpoint and returned to town with the correct sound selection. Local
receipts are under `local-data/test-results/2026-11-26-alpha-desktop/`.

The standard travel preset starts PC16086 with movement enabled. The opt-in
melee preset starts the same imported world beside the verified opponent and
enables the existing native unarmed attack path. [Melee import and startup](ALPHA_SOURCE_IMPORT.md#add-the-verified-shrouded-hills-melee-encounter)

After building the engine, UI and desktop host, run the benchmark against
the import's `world/` directory. Use a new receipt name on every run. Add
`--profile` for a separate authority CPU profile.

```sh
npm run benchmark:alpha-desktop -- --xvfb \
  --data local-data/alpha-import/world \
  --out local-data/test-results/alpha-desktop-recheck.json
```

### Native melee on the clean import

The native melee preset uses the installed town and temple sectors, the
verified NPC17190 opponent, and the source-backed PC16086 movement and
attack owners. The Ground order reads the current PC animation word during
stationary stance and strike transitions. The adjacent preset and the
temple-travel preset use separate desktop launches.

Three Electron runs used the normal Ready fists and Attack controls. Each
observed attack poses and a hit that reduced the opponent's HP and fatigue.
The profiled run observed frames 0–8 and reduced HP from 55 to 51 and fatigue
from 50 to 48. Both unprofiled runs missed once before landing a hit.

| Run          | Active melee ticks | Melee tick p95 | Attack acknowledgement p95 | Renderer frame interval p95 |
| ------------ | -----------------: | -------------: | -------------------------: | --------------------------: |
| CPU profile  |                 11 |       4,853 ms |                   2,448 ms |                    416.7 ms |
| Unprofiled 1 |                 23 |       3,160 ms |                   2,208 ms |                    366.7 ms |
| Unprofiled 2 |                 22 |       3,212 ms |                   2,255 ms |                    366.7 ms |

Every sampled melee tick exceeded 50 ms. The bench measures completed
authority frames with an active attack before or after the frame. Timer callbacks
coalesced behind the same frame are counted separately in the receipt.
The CPU profile shows substantial time in garbage collection, permanent ID
cache coverage and fixed allocation checks. The runs used 512 MiB old-space,
8 MiB semi-space and an 8 GiB process data limit. Renderer measurements use
Xvfb with SwiftShader WebGL.

Two clean imports produced identical receipts and both payload manifests.
The engine build, type checks and nine focused tests passed. The standard world
retained its previous manifest identity and the desktop temple round trip.
Local receipts are under `local-data/test-results/2026-11-26-alpha-melee/`.

### Permanent ID and allocation checks during melee

Ordinary RuntimeReferences population reviews reuse the parsed identity of
each current ObjectID while its raw bytes stay unchanged. Every review still
checks the current cache target and pool generation. Protected initial
allocations with an own map ID value need one lifetime check per population
row. Accessor-backed maps, dynamic lineage and joined capture keep their
existing checks.

To compare the same strike on the qualified import, seed the benchmark's
original RNG at wind-up frame 2, before measuring that tick. The seed applies
only to this benchmark and gives one attack that removes 4 HP and 3 fatigue.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-cache-recheck.json
```

The four unprofiled runs used Electron 44.7.0 with Xvfb and SwiftShader WebGL,
the same imported world and the same 512 MiB old-space, 8 MiB semi-space and
8 GiB per-process data limits. Each showed attack frames 0–8 and the same HP
and fatigue damage on the first click.

| Run                       | Active melee ticks | Melee tick p95 | Attack acknowledgement | Renderer frame interval p95 |
| ------------------------- | -----------------: | -------------: | ---------------------: | --------------------------: |
| Baseline `4aa3493`, run 1 |                 11 |       3,862 ms |               2,078 ms |                    366.6 ms |
| Baseline `4aa3493`, run 2 |                 12 |       3,942 ms |               1,995 ms |                    366.7 ms |
| Updated, run 1            |                 12 |       3,410 ms |               1,942 ms |                    366.7 ms |
| Updated, run 2            |                 12 |       3,537 ms |               1,857 ms |                    366.6 ms |

The average of the two live p95 values dropped by 11%. Every sampled tick
still exceeded the 50 ms target. In the separate CPU profiles, sampled time
for cache coverage within population review fell from 1,543 to 503 ms.
Fixed allocation identity checks in the same review fell from 290 to 258 ms.
The profiled p95 was 3,540 ms on the baseline and 3,715 ms with the change.
The separate travel regression placed 65 tiles, crossed sectors and completed
both temple transitions with the expected sound selection.
Local receipts and CPU profiles are under
`local-data/test-results/2026-11-26-alpha-melee-cache/`.

### Component names and reference members during melee

Fixed allocations validate live component and class name descriptors using
the canonical constructors captured at registration. The normal Lodash
selector checks the direct inheritance link and data slot. Other layouts
still go through the general prototype-chain review. Committed fixed rows
in a sealed registry can reuse their immutable member projection and initial
lineage classification. Each read still checks the current registry, map,
allocation lifetime, names and source lineage. Dynamic and supplier-backed
reads retain their existing review path. A custom freeze function still
receives a fresh projection.

Electron 44.7.0 used the same Shrouded Hills import, Xvfb with SwiftShader,
and 512 MiB old-space, 8 MiB semi-space and 8 GiB per-process data limits.
Each run used benchmark seed 92, recorded attack frames 0–8 and observed the
first hit reducing the opponent's HP from 55 to 51 and fatigue from 50 to 47.

| Unprofiled melee tick p95 |    Run 1 |    Run 2 |    Run 3 |   Median |
| ------------------------- | -------: | -------: | -------: | -------: |
| Baseline `9d710e1`        | 4,665 ms | 3,593 ms | 3,443 ms | 3,593 ms |
| Updated                   | 3,207 ms | 3,225 ms | 3,377 ms | 3,225 ms |

The median live p95 fell by 10.2%. Each run recorded 11–12 active ticks, all
above the 50 ms target.

In separate CPU profiles, sampled component-name validation fell from 929
to 680 ms and complete member review, including its callees, fell from
4,117 to 3,671 ms. The profiled tick p95 was 3,555 ms on `9d710e1` and
3,421 ms with the change. The engine build, test type checks and ten
focused test cases passed. Local receipts and profiles are under
`local-data/test-results/2026-11-26-alpha-melee-members/`.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-members-recheck.json
```

### Generated NPC source lineage during melee

Ordinary copied-NPC lineage checks reuse the component keys and expected
record fields from the captured source document. They still read live ECS
values, serializers, prototype coverage and registry membership before and
after the source callback. Supplier-fenced reviews retain their own live
reads, and Ammo-backed projections continue to obtain their current fields
from the owning services.

The runs used Electron 44.7.0 with Xvfb and SwiftShader, the same Shrouded
Hills import and the same 512 MiB old-space, 8 MiB semi-space and 8 GiB
per-process data limits. Seed 92 produced the same first-click hit in each
run, with attack frames 0–8 and damage of 4 HP and 3 fatigue.

| Unprofiled melee tick p95 |    Run 1 |    Run 2 |    Run 3 |   Median |
| ------------------------- | -------: | -------: | -------: | -------: |
| Baseline `2c298c8`        | 3,740 ms | 3,024 ms | 3,568 ms | 3,568 ms |
| Updated                   | 2,954 ms | 3,066 ms | 3,026 ms | 3,026 ms |

The median live p95 fell by 15.2%. Each run recorded 11–12 active melee
ticks, all above the 50 ms target.

Separate CPU profiles sampled 1,495 ms in source closure validation on
the baseline and 1,130 ms on the updated build. Document comparison within
that work fell from 1,011 to 751 ms. The baseline profile from the preceding
benchmark used the same authority bundle as the three live baseline runs.
The engine build, test type checks and ten focused cases passed, including
a nested inventory mutation from inside the source callback. The new
receipts and profile are under `local-data/test-results/2026-11-26-alpha-melee-lineage/`.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-lineage-recheck.json
```

### Source document and prototype checks during melee

The ordinary copy and source-admission paths compare equal scalar fields
directly while preserving their point and Set projection rules. Empty
ordinary flag lists avoid constructing a temporary Set. Prototype coverage
snapshots each live record before walking it. Scalar prototype values need
the expected field to exist, while nested records still require a coverage
check. The source callback still sits between two live reviews.

The same Shrouded Hills import ran in Electron 44.7.0 under Xvfb with
SwiftShader and the existing 512 MiB old-space, 8 MiB semi-space and 8 GiB
per-process data limits. Seed 92 produced the same first-click hit for 4 HP
and 3 fatigue, with attack frames 0–8, in each run.

| Interleaved unprofiled run | Active ticks | Tick p50 | Tick p95 |
| -------------------------- | -----------: | -------: | -------: |
| Baseline `6fbb0e7`, pair 1 |           11 |   953 ms | 3,436 ms |
| Updated, pair 1            |           11 |   903 ms | 3,731 ms |
| Baseline `6fbb0e7`, pair 2 |           11 |   768 ms | 3,289 ms |
| Updated, pair 2            |           12 |   753 ms | 3,159 ms |

Live p50 fell in both pairs. The live p95 results were mixed, and every
sampled tick exceeded 50 ms. The two earlier experiments that shared a
matcher or also shared a captured layout had median live p95 of 3,360 ms
and 3,905 ms. Their three preceding baseline runs had a median of 3,055 ms.

In the matched CPU profiles, sampled copied-document comparison fell from
852 to 796 ms, ordinary source comparison from 746 to 619 ms, and prototype
coverage from 389 to 371 ms. The engine build, test type checks and fourteen
focused tests passed. One regression injects prototype fields during the
source callback and verifies that source and retained-lineage reviews catch
them. Local receipts and profiles are under
`local-data/test-results/2026-11-27-alpha-melee-documents/`.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-documents-recheck.json
```

### Ground audit during stationary melee

Stationary Ground journals that change only ordering facts can use the
retained-roster audit when the installed allocation table is sealed. The
Ground scan reviews actor bindings, physical poses and ordering, while
RuntimeReferences checks membership and current-ID cache coverage around
that scan. The fallback keeps its separate reviews for changes to the
allocation table or when the ordinary Ground reader is unavailable.

Electron 44.7.0 ran the same imported Shrouded Hills encounter under Xvfb
with SwiftShader. The authority used the same 512 MiB old-space, 8 MiB
semi-space and 8 GiB per-process data limits. Benchmark seed 92 reproduced
attack frames 0–8 and a first-click hit for 4 HP and 3 fatigue in each run.

| Unprofiled run            | Active melee ticks | Tick p95 |
| ------------------------- | -----------------: | -------: |
| Baseline `f7d1915`, run 1 |                 11 | 3,045 ms |
| Baseline `f7d1915`, run 2 |                 11 | 3,012 ms |
| Updated, run 1            |                 11 | 2,861 ms |
| Updated, run 2            |                 11 | 2,931 ms |
| Updated, run 3            |                 12 | 2,799 ms |

The median live p95 fell from 3,028 to 2,861 ms. All sampled melee ticks
still exceeded the 50 ms target.

Profiled desktop receipts record each tick's offset from the profiler
start. In the baseline, committed animation boundaries accounted for
2,657 ms of the slowest melee tick's 3,047 ms. The separate Ground reference
population check accounted for 94 ms of that tick and 523 ms across the run.
The updated profile sampled the combined audit and recorded no samples in
the separate pass. Its slowest melee tick was 2,868 ms. The engine build,
type checks and nine focused tests passed. The new regression checks fewer
map reads and rejection of a physical change made after preflight. Local
receipts and profiles are under `local-data/test-results/2026-11-27-alpha-melee-strike/`.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-strike-recheck.json
```

Add `--profile` to capture aligned CPU samples in a separate run.

### Ground pose check experiment during stationary melee

The tested variant reused the actor binding across plain-data pose reads
at seal, preflight and apply for facts-only Ground journals. The engine
retains the `90601c6` path because the variant raised live p95. A regression
now checks that all three phases reject movement by an untouched NPC, and
that apply still detects player movement when the map reader is wrapped.

Electron 44.7.0 used the same Shrouded Hills import, Xvfb and SwiftShader.
The memory caps remained 512 MiB old-space, 8 MiB semi-space and 8 GiB
per-process data. Each run landed the first click for 4 HP and 3 fatigue
with seed 92 and rendered attack frames 0–8.

| Unprofiled build | Run 1 p95 | Run 2 p95 | Run 3 p95 | Median p95 |
| ---------------- | --------: | --------: | --------: | ---------: |
| `90601c6`        |  2,828 ms |  2,917 ms |  2,743 ms |   2,828 ms |
| Pose variant     |  2,992 ms |  3,027 ms |  2,745 ms |   2,992 ms |

Median live p50 decreased from 723 to 684 ms. All sampled melee ticks
exceeded 50 ms in both builds.

On the same Shrouded Hills import, the aligned profiles sampled 2,805 ms
in those three Ground audits on `90601c6` and 2,446 ms with the change.
The baseline spent 632 ms of that time repeating allocation checks after
pose reads. The updated profile had no samples in those repeat checks.
The profiled slowest tick contained 558 ms and 458 ms in the same audits,
respectively.

The largest remaining cost in the retained profile was the source-frame
light population review. It accounted for 846 ms of the slowest tick,
including 776 ms in the Reference population assertion. Local receipts,
the tested patch and its profile are under
`local-data/test-results/2026-11-27-alpha-melee-facts/`.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-pose-recheck.json
```

### Fixed actor membership experiment during the light population review

This variant used the Manager's sealed registry getter in fixed-actor reviews
and leases. It read the installed registry generation on each call and kept
the ordinary Map path for unsealed registries. The regression verifies that
a same-ID replacement makes both the old actor's fixed review and retained
lease fail, even while the prior generation still holds the old actor.

In an isolated single-actor benchmark, the median lookup fell from 91 to
68 ns across three fresh processes per build. The Electron profile showed
132 ms sampled under the old registry descriptor lookup and zero under that
lookup with the variant. The full light population review accounted for
846 ms of the slowest tick in the baseline profile and 1,135 ms in the variant.

| Unprofiled build      | Run 1 p95 | Run 2 p95 | Run 3 p95 | Median p95 |
| --------------------- | --------: | --------: | --------: | ---------: |
| `3b0fd52`             |  3,090 ms |  2,942 ms |  2,766 ms |   2,942 ms |
| Sealed getter variant |  3,641 ms |  2,676 ms |  3,249 ms |   3,249 ms |

The engine retains the `3b0fd52` lookup after the variant raised median
live p95. Every sampled melee tick exceeded 50 ms. Each run used the same
Shrouded Hills import in Electron 44.7.0 with Xvfb and SwiftShader, 512 MiB
old-space, 8 MiB semi-space and an 8 GiB per-process data limit. Seed 92
landed the first click for 4 HP and 3 fatigue on each run, with rendered
attack frames 0–8.

Receipts, the isolated benchmark timings and the tested patch are under
`local-data/test-results/2026-11-27-alpha-melee-light-roster/`.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-light-roster-recheck.json
```

### Reusing the sealed roster during source-frame light review

Each light phase still reviews the installed Universe, live actor allocations,
lineage, current-ID cache and allocation handles. For a sealed registry the
Reference owner can reuse the roster order and scalar keys admitted when it
created the review recipe. Fresh audits compare each member with that recipe
without rebuilding its member view or running another duplicate-key scan.
The second membership and Source checks still follow the complete traversal,
where they can catch changes made by a later member's supplier. Draft and
registration rosters use the complete generic reader.

| Unprofiled build     | Run 1 p95 | Run 2 p95 | Run 3 p95 | Median p95 |
| -------------------- | --------: | --------: | --------: | ---------: |
| `85a12d6`            |  2,814 ms |  3,238 ms |  2,801 ms |   2,814 ms |
| Sealed roster review |  2,799 ms |  2,717 ms |  2,679 ms |   2,717 ms |

Median live melee p95 fell by 3.4%. Median live p50 moved from 729 to
734 ms. Every sampled melee tick exceeded the 50 ms target. All six runs
used the same Shrouded Hills import in Electron 44.7.0 with Xvfb and
SwiftShader, 512 MiB old-space, 8 MiB semi-space and an 8 GiB per-process
data limit. Seed 92 produced the same first-click hit for 4 HP and 3
fatigue with rendered attack frames 0–8.

In the aligned CPU profiles, sampled Reference population and cache work
inside the light review fell from 557 to 508 ms in the slowest melee tick.
The full light population review accounted for 846 ms in the baseline and
802 ms with the change. Local receipts and the updated CPU profile are under
`local-data/test-results/2026-11-27-alpha-melee-population/`.

Thirteen focused tests, the test and tooling type checks and the engine
build passed. The new regressions cover an unrelated NPC's component-name
change between Light phases and an earlier actor's ID changed during a
later member's review.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-population-recheck.json
```

### Shared fixed allocation membership in light reviews

When Light and RuntimeReferences have the same fixed allocation, their
opening and closing checks share the membership verified for the installed
sealed registry generation. Each use checks the current generation, the
live allocation token, retirement and the canonical prototype. If the
generation has changed, the check uses the ordinary allocation reader.
The intervening Universe, lineage and current-ID cache reviews still run.

| Unprofiled build         | Run 1 p95 | Run 2 p95 | Run 3 p95 | Run 4 p95 | Median p95 |
| ------------------------ | --------: | --------: | --------: | --------: | ---------: |
| `3706ea6`                |  2,693 ms |  3,068 ms |  2,925 ms |  2,583 ms |   2,809 ms |
| Shared allocation checks |  3,182 ms |  2,544 ms |  2,503 ms |           |   2,544 ms |

Median live melee p95 fell by 9.4%, with one updated run above the baseline
range. Every sampled melee tick exceeded 50 ms. All runs used the same
Shrouded Hills import in Electron 44.7.0 with Xvfb and SwiftShader, 512 MiB
old-space, 8 MiB semi-space and an 8 GiB per-process data limit. Seed 92
reproduced the first-click hit for 4 HP and 3 fatigue with rendered attack
frames 0–8.

The aligned profiles sampled 802 ms in the light population review of the
slowest baseline tick and 768 ms with the change. The updated profile had
no samples in the old fixed-identity reader under Light's opening check,
which accounted for 41 ms in the baseline's slowest tick. An earlier
experiment shared the opening check alone and measured a median p95 of
2,835 ms. Its receipts use the `candidate` prefix and the committed version's
receipts use `shared` under `local-data/test-results/2026-11-27-alpha-melee-light-allocation/`.

Twelve focused tests, test and tooling type checks, and the engine build
passed. The regressions cover same-ID replacement and prototype changes both
between preflights and during the Reference cache audit.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-light-allocation-recheck.json
```

### Fixed-actor membership in the retained Universe review

The retained Universe scan uses one lookup to check both the live fixed
allocation and its membership in the exact installed sealed registry. The
actor and prototype lifetimes, component names, map binding and lineage are
checked on each review. Ordinary and staged rosters use their existing
allocation checks.

| Unprofiled build       | Run 1 p95 | Run 2 p95 | Run 3 p95 | Median p95 |
| ---------------------- | --------: | --------: | --------: | ---------: |
| `e3d357b`              |  2,582 ms |  3,490 ms |  2,707 ms |   2,707 ms |
| Single registry lookup |  2,659 ms |  2,607 ms |  2,842 ms |   2,659 ms |

The median live melee p95 decreased by 1.7%, with mixed results across
individual pairs. Median p50 fell from 740 to 714 ms. Every melee tick
exceeded 50 ms. The same Shrouded Hills import ran in Electron 44.7.0
with Xvfb and SwiftShader, 512 MiB old-space, 8 MiB semi-space and an 8 GiB
per-process data limit. Each run reproduced the seed-92 first-click hit
for 4 HP and 3 fatigue with rendered attack frames 0–8.

The aligned CPU profiles attributed 399 ms to the Universe's fixed
allocation review over the baseline replay and 360 ms with the change.
Sampled time in its registry lookups fell from 41 to 23 ms. The separate
profiled runs measured whole-tick p95 of 2,751 and 3,117 ms, respectively.
Local receipts and the updated CPU profile are under
`local-data/test-results/2026-11-27-alpha-melee-universe-allocation/`.

Seventeen focused tests, the test and tooling type checks, and the engine
build passed. The retained-roster regression covers map and prototype
drift and a registry replacement partway through the scan.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-universe-allocation-recheck.json
```

### Component-name review experiments

Two variants batched descriptor-kind checks within each actor's review.
The first rechecked native array iteration each time. The second verified
the layout of frozen name records at capture and used indexed reads. Both
still read each constructor's current component name and class name.

| Unprofiled build           | Runs | Live melee p95 range | Median p95 |
| -------------------------- | ---: | -------------------: | ---------: |
| `12c9955`                  |    6 |       2,577–3,428 ms |   2,800 ms |
| Per-actor iteration checks |    3 |       2,629–4,741 ms |   3,390 ms |
| Indexed name records       |    5 |       2,745–3,811 ms |   3,194 ms |

Both variants raised median live p95, so the engine uses the `12c9955`
review. Every sampled melee tick exceeded 50 ms. Electron 44.7.0 used the
same Shrouded Hills import, Xvfb and SwiftShader, with 512 MiB old-space,
8 MiB semi-space and an 8 GiB per-process data limit. Each replay landed
the same first-click hit for 4 HP and 3 fatigue and rendered attack frames
0–8 with seed 92.

The aligned profiles attributed 200 ms to Universe name checks over the
baseline replay, 236 ms to per-actor iteration checks and 178 ms to indexed
name records. An isolated fixed-allocation review in three fresh Node
processes per build measured median time of 767 ns on the baseline and
752 ns with indexed name records. The regression covers a changed name
mid-scan and verifies that a name accessor fails even when an inherited
property makes its descriptor appear to have a matching value.

Receipts, profiles and the indexed variant patch are under
`local-data/test-results/2026-11-27-alpha-melee-universe-names/`.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-universe-names-recheck.json
```

### Preparing facts-only melee animation writes

On the baseline, the two slowest profiled melee ticks took 2,639 ms and
2,109 ms. Animation boundary commits accounted for 2,352 ms and 1,503 ms
of sampled time. Light's population review was the largest repeated check,
and Ground scanned the full world twice while preparing facts-only strike
updates.

For a facts-only batch, Ground builds the detached candidate from the
ordered writes, then runs one complete before-state audit. Preflight and
apply each still check the live roster and physical state. Mixed journals
retain the staged path. RuntimeReferences keeps the decoded current-ID
identity on the private allocation row and uses the installed handle when
the live cache returns that exact immutable handle. It still checks the
pool slot, and aliases use the live target and Source lineage checks.

| Sampled work within profiled melee ticks    | Baseline |  Updated |
| ------------------------------------------- | -------: | -------: |
| Animation boundary commits                  | 8,436 ms | 7,478 ms |
| Light population review                     | 2,033 ms | 2,055 ms |
| Current-ID cache coverage across all owners |   454 ms |   387 ms |
| Ground validation during strike preparation | 1,651 ms |   793 ms |

| Unprofiled build                     | Run 1 p95 | Run 2 p95 | Run 3 p95 | Median p95 |
| ------------------------------------ | --------: | --------: | --------: | ---------: |
| `1cfca71`                            |  3,431 ms |  2,651 ms |  2,781 ms |   2,781 ms |
| Batched Ground and current-ID review |  2,394 ms |  2,669 ms |  2,410 ms |   2,410 ms |

Median live melee p95 fell by 13.3%. Each run sampled 11 melee ticks, all
above the 50 ms target. The six runs alternated builds using the same
Shrouded Hills import in Electron 44.7.0 with Xvfb and SwiftShader, 512 MiB
old-space, 8 MiB semi-space and an 8 GiB per-process data limit. Seed 92
landed the first click for 4 HP and 3 fatigue and rendered attack frames
0–8 in every run. The benchmark reported zero gameplay errors.

The new regression injects unrelated actor movement during a callback in
preparation and again before preflight and apply. It also verifies ordered
fact updates and rollback. Thirteen focused regressions, the test and tooling
type checks and the engine build passed. The receipts and CPU profiles are
under `local-data/test-results/2026-11-27-alpha-melee-slowest/`.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-slowest-recheck.json
```

### Light population reviews during melee

The `5415d4c` CPU profile sampled 663 ms in Light population review during
its 2,837 ms slowest tick. RuntimeReferences accounted for 621 ms of the
Light work. The profile shows reviews at preparation, in the Script overlay
and common Light transaction phases, and in the independent advance and
projection paths. Each phase retains a fresh review.

The indexed-roster experiment reused allocation rows selected when the
sealed roster was created. It reduced the time sampled directly in the
Reference assertion from 177 to 133 ms across the profiled melee ticks.
Total sampled Light time rose from 1,809 to 2,022 ms, with 11 and 12
melee ticks in the profiles. Live p95 was higher in two of the three
alternating pairs, so the engine retains the existing roster traversal.

The copied-NPC variant specializes the matching functions when it captures
the immutable expected Source document. Each review still reads live
components, nested fields, flags and serializers before and after the
Source callback. The CPU profiles sampled 151 ms in copied-document
comparison inside Light reviews on the baseline and 121 ms on the updated
build. Total sampled Light review time was about 1,809 ms in both profiles.

| Unprofiled build                     | Run 1 p95 | Run 2 p95 | Run 3 p95 | Run 4 p95 | Median p95 |
| ------------------------------------ | --------: | --------: | --------: | --------: | ---------: |
| `5415d4c`                            |  2,438 ms |  2,413 ms |  2,558 ms |  2,411 ms |   2,426 ms |
| Indexed roster experiment            |  2,936 ms |  2,484 ms |  2,366 ms |           |   2,484 ms |
| Specialized copied-document matching |  2,292 ms |  2,429 ms |  2,303 ms |           |   2,303 ms |

The retained matcher lowered median live melee p95 by 5.1%. Every sampled
melee tick exceeded 50 ms. All runs used the same Shrouded Hills import in
Electron 44.7.0 with Xvfb and SwiftShader, 512 MiB old-space, 8 MiB
semi-space and an 8 GiB per-process data limit. Seed 92 again landed the
first click for 4 HP and 3 fatigue, with attack frames 0–8 and zero
reported gameplay errors.

The regression covers an unrelated actor switched to a same-ID map
alias during the Reference cache review. Focused Source and Light tests,
test and tooling type checks, and the engine build passed. Local receipts,
profiles and the rejected roster patch are under
`local-data/test-results/2026-11-27-alpha-melee-light-phases/`.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --xvfb \
  --data local-data/test-results/2026-11-26-alpha-melee/qualified/melee-world \
  --out local-data/test-results/alpha-melee-light-phases-recheck.json
```

### Native dagger combat

The recovered-dagger replay now records authority frame duration and loopback
command, movement and strike timing. The first sample used engine revision
`defda9a`, Node 24.14.1 and an AMD Ryzen 9 5900XT on Linux x86_64. It loaded the
existing campaign checkpoint on `Arcanum1-024-fixed`, walked one tile with the
dagger stowed and one with it drawn, then landed the first click for 2 HP and 1 fatigue
on strike frame 3. The engine build and test type checks passed.

| Operation                                                 |                 Wall time |
| --------------------------------------------------------- | ------------------------: |
| Stowed walk, command acknowledgement / arrival            |          1.47 s / 16.07 s |
| Armed walk, command acknowledgement / arrival             |          1.39 s / 95.48 s |
| First attack, acknowledgement / strike frame              |          1.76 s / 18.26 s |
| 38 authoritative simulation steps, median / p95 / maximum | 1.57 s / 9.43 s / 17.36 s |

The client timings include loopback and test-driver work. The step timings
measure `advanceSimulationAsync` work with a manually advanced clock and
exclude the fixture's between-frame garbage collection. This single run
establishes a performance blocker even on the short route. Use a fresh profile
to locate the current cost, starting with the reference and ground planning
reviews identified by earlier profiles. Native renderer cadence and packaged
performance remain open. [Replay harness](../@openarcanum/agate/tests/authority-recovered-dagger-walk-client.test.cts) and [previous profiles](re/ORIGINAL_COMBAT_PERFORMANCE.md).

## Proposed first alpha

Target Linux x86_64 single-player play in one bounded Shrouded Hills scenario.
Use a documented preset so testers can reach a conditioned conversation, a
recorded story or follower consequence, a pickup and equipment change, one
reviewed real-time encounter, and one interior transition and return. The normal
desktop client must save the result and continue after a full exit and restart.
Users supply the original game data. The owned inventory workshop provides a
separate smoke test for the packaged application. [Development roadmap](FEATURE_ROADMAP.md#delivery-milestones-and-gates)

## Alpha TODO

- [x] Verify the integrated desktop route with Sogg's recruitment and waiting
      state through a temple round trip and a fresh Electron and authority restart.
- [x] Repeat the integrated route headlessly through a fresh authority reload.
- [x] Compare Sogg's recruitment and waiting behavior with the original-game
      oracle. [Wine and Ghidra verification](ALPHA_SOGG_ORACLE.md)
- [x] Verify the private Fedora RPM from an empty install prefix and RPM
      database through offline import, gameplay, fresh restart and uninstall.
- [x] Qualify the Docker-built AppImage on the same local game route through
      fresh reload and removal. [AppImage setup](LINUX_ALPHA_PACKAGE.md)
- [x] Qualify the GitHub-built AppImage through clean-profile import, the full
      Shrouded Hills route and a fresh restart. [Hosted run](https://github.com/dev-zetta/OpenArcanum/actions/runs/47579428845) · [Package verification](LINUX_ALPHA_PACKAGE.md#scope)
- [x] Address the Electron renderer privilege boundary (`nodeIntegration: false`,
      `contextIsolation: true`, `sandbox: true`, narrow `contextBridge` preload,
      confined main-process `MainAssetHost`/`ClientScriptHost` IPC, and browser-safe
      `@openarcanum/agate/dist/browser.mjs` without `requireNode`).
      [Electron shell](../ember-electron/README.md#renderer-isolation)
- [x] Qualify the Linux release candidate in a separate clean Linux environment
      (Ubuntu 24.04.5 LTS inside an isolated LinuxKit VM container with
      `--network=none`, unprivileged user, zero system `node`/`npm`/`npx`/`git`/`gcc`/`make`/`python3`,
      fresh default XDG profile, and read-only Arcanum 1.0.7.4 + reviewed melee/dagger
      inputs): the GitHub-built AppImage from `f325408` (run
      [48308042039](https://github.com/dev-zetta/OpenArcanum/actions/runs/48308042039),
      SHA-256 `a3133678e0f8887f890ee4fe588c944f2daee51ed9e2d47cd6db313b8807566b`)
      passed `SHA256SUMS` verification, `--help`/`import --help`, offline import
      (12,504 verified `melee-world` files + 8,932 base `world` files, manifest
      SHA-256 `299f93a5933da5e420933c925fd369291a24ef7a54af8f3ceba5148a6a725eb1`,
      byte-identical across all 12,499 non-script files with the 4 route scripts
      updated for `ScriptEngine.nextScheduledAtMs`), the full two-session Shrouded
      Hills campaign save/reload under Xvfb with isolated sandboxed renderer and
      512 MiB / 8 MiB / 8 GiB process caps, and AppImage removal leaving the
      checkpoint (`64d9a558630b53ac954cfb6b191afc3805bc43800b6bd6ea12efdde7e6737def`)
      and 21,440 imported files intact (receipt at
      `local-data/test-results/2026-12-09-clean-ubuntu24-appimage-48308042039/qualification.json`).
      [Package verification](LINUX_ALPHA_PACKAGE.md#scope)
- [x] Resume Walk tail-latency work and meet the 50 ms authority tick p95 gate
      across three matched desktop Shrouded Hills campaign runs under the 512 MiB /
      8 MiB / 8 GiB memory caps (overall ticks p95 45.9–47.3 ms, active ticks p95
      48.8–50.0 ms, native Walk ticks p95 47.0–49.1 ms, active ticks `<= 50 ms`
      95.0–95.2%, command ack p50 123–144 ms under 233 ms Xvfb software rendering;
      receipts at `local-data/test-results/2026-12-09-walk-gate-run{1,2,3}/desktop.json`
      and `headless.json`). [Performance audit](re/ORIGINAL_SECTOR_PERFORMANCE_AUDIT.md#closing-the-50-ms-walk-p95-authority-gate-three-matched-desktop-runs-2026-12-09)

## Alpha route verification history

### Sogg recruitment and waiting across temple reloads (2026-12-05)

The campaign preset assembled 12,504 files from the pinned local stage and
verified content inputs. In Electron 44.7.0 the player picked up and equipped
the dagger, completed William's conversation, reduced his health from 55 to 53
at the dagger strike frame, and stowed the weapon. Sogg refused at Charisma 8.
The Character panel spent one point to reach Charisma 9. Sogg then joined and
agreed to wait in town when asked through dialogue.

The save at temple tile `[83, 98]` was loaded in the original session and in a
fresh Electron and local authority process. Both returns preserved Sogg at
`[84191, 90239]` in Shrouded Hills, his waiting deadline and leader, the
Charisma purchase, the dagger slot, and William's damage and dialogue state.
The fresh load left the checkpoint bytes intact. The replay verified map
overlays and audio and reported zero application errors. The authority used the
established 512 MiB old-space, 8 MiB semi-space and 8 GiB data caps.
[Import and replay instructions](ALPHA_SOURCE_IMPORT.md#run-the-dialogue-dagger-and-temple-route)

Local verification receipt `local-data/test-results/2026-12-05-alpha-party/desktop.json`.
Movement p95 was 424.7 ms on the party-enabled route. The 50 ms performance
target remains open.

#### Headless run and fresh authority reload

The headless replay used the same world manifest and the desktop's Node
24.21.0 authority runtime. Separate client and server processes kept the
512 MiB old-space cap, 8 MiB semi-space cap and 8 GiB data limit. The replay
used the owner protocol for the pickup, equipment, dialogue, melee and temple
round trip. William's health fell from 55 to 53 and fatigue from 50 to 49 at
the dagger strike frame. Fatigue recovered to 50 during the walk, while the
health damage persisted. The temple checkpoint restored the dialogue and
encounter results, the dagger slot, and Sogg's exact waiting state, deadline
and town tile. A second client and authority loaded the same unchanged save
and returned to Shrouded Hills. [Replay instructions](ALPHA_SOURCE_IMPORT.md#run-the-dialogue-dagger-and-temple-route)

Local verification receipt
`local-data/test-results/2026-12-05-alpha-party/headless.json`.

#### Original recruitment and waiting behavior

The Wine oracle and the alpha import use the same pinned `Arcanum.exe`.
Rechecking the existing Ghidra export against that executable verified 12
functions and 20 instruction witnesses. Ordinary `JO` checks admission before
adding the follower. `WA` at `0x4AA7A0` removes the NPC from the active party,
keeps the leader handle and sets `WaitHere` (`0x08`). The original travel
routine at `0x4D3760` skips waiting followers. Sogg's prototype selects index 2
in the duration table at `0x5B5088`, which schedules two game hours of waiting
for an untrained player.
All six fields of the 22 compared dialogue rows agree between the alpha ZIP
and the original DAT. Other dialogue rows differ between those versions.
[Dialogue and party evidence](re/ORIGINAL_DIALOGUE_AND_PARTY.md#mutable-party-ledger)

Local executable receipt
`local-data/test-results/2026-12-05-alpha-party/ghidra/executable-proof.json`.
The travel check is recorded in `ghidra-teleport/executable-proof.json` beside
it. The cross-run checks are recorded in `comparison.json` in the same results
directory. [Wine run and native save comparison](ALPHA_SOGG_ORACLE.md)

### Original temple import and replay

Milestone 1 has a clean import command that runs the raw-source stage, region
converter, scripting build and world assembler. The result records the
fingerprinted source, region and world identities and includes the development
player preset. Two clean imports from the supported installation produced
identical output, and the new world passed the 65-tile route and fresh-authority
reload. Its live tick p95 was 86.8 ms. A separate replay used both temple entrances
and the return object, and restored the interior checkpoint in a fresh
authority process. The paced build reduced the first approach and Use to
about 38 seconds from the development spawn. The authority selects verified
ambient audio for the town and silence for the interior, including after
reload. A Linux Electron smoke started directly from the assembled world and
rendered the temple round trip, with both town audio loops restored on return.
The performance gate, remaining route interactions, and the packaged
clean-machine run remain open.
[Alpha source import](ALPHA_SOURCE_IMPORT.md)

### Desktop travel and checkpoint restart

The normal desktop launcher now gives each imported alpha world a saved
checkpoint slot keyed by the SHA-256 of its world manifest. The travel and
melee imports get separate slots.

On the clean Shrouded Hills import, native mouse input opened the temple
through its world sprite. The public Save checkpoint control wrote the
checkpoint at `[83, 98]`. After Electron and its local authority exited,
a second launch loaded the same checkpoint through the public control,
restored the tile and silent temple sound scheme, and accepted a sprite
click to return to Shrouded Hills at `[84178, 90220]` with sound schemes
`[4, 30]`. Both authority processes shut down and the saved file hash
survived Load.

The replay used Electron 44.7.0 with a private Xvfb display, a 512 MiB
old-space cap, an 8 MiB semi-space cap and an 8 GiB per-process data limit.
It recorded 65 tile placements and no renderer console errors. Active
movement and travel tick p95 was 241 ms, and Use acknowledgement p95 was
145 ms across two clicks. The full responsiveness gate remains open.
That build also passed the separate seeded melee replay, which recorded
3,827 ms p95 across 12 melee ticks.
Local receipts are under
`local-data/test-results/2026-11-27-alpha-desktop-restart/`.
[Reproduction command](ALPHA_SOURCE_IMPORT.md#save-and-restart-the-desktop-travel-route)

The imported melee world now supports same-map script relocation for the idle
native PC. The headless replay verifies the installed pose and Ground order,
transaction rollback, refusal during walking or a queued attack, and a
subsequent walk through the network client. Local verification is under
`local-data/test-results/2026-11-27-alpha-native-relocation/`.
[Same-map relocation replay](TRAVEL.md#same-map-scripts-with-native-pc-movement)

The imported melee world now commits native movement state, map activation
and map-scoped overlay publication together when travelling to the Panarii
temple. The authority replay verifies rollback, a temple checkpoint loaded
from town, and returning to the town encounter.

An Electron 44.7.0 replay landed one native melee hit, clicked the temple
entrance, saved at `[83, 98]`, and clicked the exit to return to Shrouded
Hills. A fresh Electron and authority process loaded the same checkpoint
through the UI and returned to `[84178, 90220]` again. Both launches bound
overlay playback to the active map and restored the correct sound
selection. The defender's saved resource state and checkpoint hash matched
on reload. The game produced no renderer console errors. The 33,622,113-byte
checkpoint fits the revised 40 MiB file limit.

The combined replay used private Xvfb with SwiftShader, a 512 MiB old-space
cap, an 8 MiB semi-space cap and an 8 GiB process data limit. It measured
2,574 ms p95 over 11 melee ticks and 4,768 ms p95 over three travel
completion ticks. Local verification is under
`local-data/test-results/2026-11-27-alpha-native-temple/`.
[Reproduction command](ALPHA_SOURCE_IMPORT.md#save-and-restart-the-desktop-travel-route)

### Integrated dialogue and equipment

The dagger preset uses the same source manifest. A clean reimport reproduced
the exact 12,500-file manifest used in the desktop replay. In Electron 44.7.0 the
player picked up the original ground dagger, equipped it, and approached
William Radcliffe through the game’s Talk control. The replay followed
dialogue nodes 1, 13, 17 and 38, then closed with reply 39. The seeded
dagger attack showed strike frame 3 and dealt 2 HP and 1 fatigue damage.

The player stowed the dagger, clicked into the temple, and saved at
`[83, 98]`. After returning to town and closing both processes, a fresh
Electron and authority pair loaded the same file and returned to
`[84178, 90220]`. The dialogue completion flag, attachment flags, reaction
state, equipped dagger, and defender’s saved resources matched. Both
launches verified overlay playback and sound selection on each map and
recorded no renderer console errors.

The run kept the 512 MiB old-space, 8 MiB semi-space and 8 GiB per-process
data limits. Overall authority tick p95 was 3,686 ms across 302 samples.
Melee tick p95 was 2,363 ms over seven samples. The 50 ms performance gate
and the integrated original-game comparison remain open. Local verification
is under `local-data/test-results/2026-11-27-alpha-dialogue-equipment/`.
[Reproduction command](ALPHA_SOURCE_IMPORT.md#run-the-dialogue-dagger-and-temple-route)

### Full-route authority tick profile

With CPU sampling enabled, the 15 slowest ticks took 5,383 to 8,060 ms.
Native Walk commits accounted for about 77,671 ms of sampled time across
those ticks, including 30,959 ms in Light population reviews. References
spent about 3,166 ms in separate allocation population audits. Across the
three travel completion ticks, native Walk commits accounted for 7,871 ms
and pending Use accounted for 5,658 ms. The profile covers both desktop
launches and records every sampled tick's starting map and profile window.

The experiment shared Ground's after-state audit with the reference
population review for single loaded moves, including native offset-only
frames. The regression observed fewer live map lookups and verified that the
shared audit caught an unrelated actor's offset change after preflight.

| Unprofiled full route          | Ticks | Overall p95 | Native Walk p95 | Same-sector crossing p95 | Melee p95 | Travel p95 |
| ------------------------------ | ----: | ----------: | --------------: | -----------------------: | --------: | ---------: |
| Original Ground audit          |   310 |    3,731 ms |        3,973 ms |                 3,723 ms |  2,387 ms |   4,826 ms |
| Shared Ground audit experiment |   322 |    4,927 ms |        5,694 ms |                 4,728 ms |  3,240 ms |   6,180 ms |

Each build had one unprofiled run with the same instrumentation, world
manifest, Electron 44.7.0 binary, desktop bundle and 512 MiB old-space,
8 MiB semi-space and 8 GiB per-process data limits. Both passed dagger
equipment, dialogue, the seeded strike, temple travel and fresh-process
reload with zero renderer errors. The experiment's higher p95 leaves
the original Ground path in use. The 50 ms gate remains open.

The profiling receipt, live comparison and experimental patch are under
`local-data/test-results/2026-11-27-alpha-route-performance/`.
[Reproduction command](ALPHA_SOURCE_IMPORT.md#run-the-dialogue-dagger-and-temple-route)

### Light population lookups during native Walk

Light's last owner pass during apply can use the fixed-allocation checks
from the same roster and binding table. Each check reads the current
registry generation, allocation lifetime, prototype and owner map. The
Reference review uses the prepared handle key after checking both live
handle words, then validates the live pool slot. Initial Source reviews
look up the frozen source row and its allocation lease together and still
review the live lease and provenance fields.

The focused regressions exercised component-name drift, prototype removal,
a same-ID map alias, registry changes before physical apply, transaction
rollback, publication failure and restore under the current checkpoint
schema. The engine and tooling type checks and the engine build passed.

| Unprofiled full route |     Overall tick p95 |      Native Walk p95 |
| --------------------- | -------------------: | -------------------: |
| `61548ef` control     | 3,731 ms (310 ticks) | 3,973 ms (193 ticks) |
| Updated Light reviews | 3,768 ms (307 ticks) | 3,932 ms (193 ticks) |

The updated build completed the full dialogue, dagger and temple route
in Electron 44.7.0 and loaded the checkpoint in fresh Electron and
authority processes. The rerun used the same world manifest, desktop
and renderer builds, and 512 MiB old-space, 8 MiB semi-space and 8 GiB
per-process data limits. It recorded zero renderer errors. One run per
build showed about a 1% difference in each direction, and the 50 ms gate
remains open. The replay receipt is under
`local-data/test-results/2026-11-27-alpha-walk-light/`.

### Duplicate roster scans during native Walk

Source-frame Light preparation relies on canonical render writes to
validate the installed owner roster. This removes the separate render
membership pass and the temporary owner-to-map lookup used for admission.
The earlier full-route CPU capture sampled about 3,861 ms in the membership
pass across 190 native Walk ticks outside map transitions. RuntimeReferences
also counts active actors when it builds a new allocation table. A Light
review checks that count and still validates each expected actor against
the live binding, handle, pool generation, map, and Source lineage.

The new regression omits a genuine render owner, checks rejection before
physical motion, and verifies that a retry needs no separate render
membership pass. Seventeen focused tests covered missing owners, late
registry drift, component and prototype changes, same-ID map aliases,
incomplete and stale rosters, generated and inactive allocation lifetimes,
rollback, and publication. The engine and tooling type checks and engine
build passed.

| Unprofiled full route    |     Overall tick p95 |      Native Walk p95 |
| ------------------------ | -------------------: | -------------------: |
| Updated build, first run | 4,026 ms (313 ticks) | 4,220 ms (193 ticks) |
| Fresh `cb1b5da` control  | 3,682 ms (306 ticks) | 3,812 ms (193 ticks) |
| Updated build, repeat    | 3,675 ms (319 ticks) | 3,803 ms (193 ticks) |

All three runs finished the same dialogue, dagger strike, temple round
trip and fresh-process reload in Electron 44.7.0 with zero renderer
errors. They used the same world manifest, desktop and renderer builds,
512 MiB old-space, 8 MiB semi-space and 8 GiB per-process data limits.
The repeat came within 1% of the control for both p95 measures. The
first run was slower, so the comparison gives no clear live p95 gain.
The 50 ms gate remains open. Receipts are under
`local-data/test-results/2026-11-27-alpha-walk-light-roster/`.

### Fixed render owners across preflight and apply

The experiment used the installed registry generation for fixed Light
owners during both preflight and apply. It joined the actor membership
and allocation lifetime checks after reading the live map. Other
registries and staged registration used their existing checks.

A regression changes an unrelated owner's map to a same-ID alias after
preflight, then repeats with its prototype removed. Both apply attempts
reject the change. Restoring the bindings allows the original candidate
to apply and undo. All 34 focused Light and render tests, engine and
tooling type checks, and the engine build passed.

| Unprofiled full route    |     Overall tick p95 |      Native Walk p95 |
| ------------------------ | -------------------: | -------------------: |
| Joined checks, first run | 4,317 ms (295 ticks) | 4,650 ms (193 ticks) |
| Joined checks, repeat    | 4,594 ms (317 ticks) | 4,882 ms (193 ticks) |
| Fresh `0845f98` control  | 3,917 ms (306 ticks) | 4,082 ms (193 ticks) |

All three runs completed the full route and fresh-process reload in
Electron 44.7.0 with zero renderer errors. The world manifest, desktop
and renderer builds, 512 MiB old-space, 8 MiB semi-space and 8 GiB
per-process data limits matched. Both experimental runs had higher
p95 than the fresh control. The engine retains the existing runtime
checks and the new regression covers changes between the two phases.
The 50 ms gate remains open. The receipts and experiment patch are
under `local-data/test-results/2026-11-27-alpha-walk-light-render-joins/`.

### Reuse the prepared render owner index

The render participant carries the actor index built for a write batch
through preflight into apply. Apply counts admitted colors as it reviews
each live owner, then installs the prepared index. This removes the extra
passes that rebuilt the actor index and counted colors at installation.
Preflight and apply each still validate the live roster.

After apply reviews the roster, it checks the current registry and render
epoch again before installing the candidate. The new regression writes a
newer canonical word from a later owner's review and verifies that the
candidate rejects the change without overwriting the word. A fresh
candidate can install and undo its word and color together. The 36
focused tests, engine and tooling type checks, and engine build passed.

| Unprofiled full route |     Overall tick p95 |      Native Walk p95 |
| --------------------- | -------------------: | -------------------: |
| Previous control      | 3,917 ms (306 ticks) | 4,082 ms (193 ticks) |
| Prepared render index | 3,965 ms (304 ticks) | 4,114 ms (193 ticks) |

The updated build completed dialogue, dagger combat, the temple round
trip and fresh-process reload in Electron 44.7.0 with zero renderer
errors. The world manifest, desktop and renderer builds, and 512 MiB
old-space, 8 MiB semi-space and 8 GiB per-process data limits matched the
control. Overall and Walk p95 were respectively 1.2% and 0.8% higher
in this comparison. The 50 ms gate remains open. The replay receipt is at
`local-data/test-results/2026-11-28-alpha-walk-render-index/live.json`.

### Compare registry revisions and Effect TxRef for Walk

The benchmark can put the live PC motion record in either an owned registry
generation or Effect 4.1.7's `TxRef`. Both stores validate the expected revision
when installing the next record. They advance the store revision on undo as
well, so restoring an old pose cannot make an old write current again. The
outer world transaction still owns physical placement and rolls it back if a
later participant fails. Walk still rechecks the destination, diagonal corners,
and blockers at commit because the ECS still owns those mutable tiles.

The offset-only frame, late tile and reservation changes, crossing retry,
and rollback of an installed crossing passed under both stores. Store tests
also rejected a stale write after the original pose was restored. The two
stores are selectable only in the benchmark. Normal builds use the direct
motion record and do not bundle Effect.

| Unprofiled full route            |     Overall tick p95 |      Native Walk p95 |
| -------------------------------- | -------------------: | -------------------: |
| Direct record, `6dabda3` control | 3,649 ms (308 ticks) | 3,784 ms (193 ticks) |
| Owned registry generation        | 5,050 ms (305 ticks) | 5,414 ms (193 ticks) |
| Effect TxRef                     | 3,860 ms (317 ticks) | 3,999 ms (193 ticks) |

Each variant completed one full run and a fresh-process reload with zero
renderer errors. The runs matched the world manifest, desktop and renderer
builds, Electron 44.7.0, seed 92, 512 MiB old-space, 8 MiB semi-space and
8 GiB per-process data limits. They reached the same dialogue nodes, dealt the
same dagger damage, loaded at the same temple tile and returned with the same
equipment and opponent vitals. Receipts are under
`local-data/test-results/2026-11-28-alpha-walk-txref/`.

TxRef was faster than the registry prototype in these runs. Its Walk p95 fell
between the two measurements of the unchanged control build, 3,784 ms and
4,114 ms. There is no demonstrated speedup over the direct record, and the
50 ms gate remains open. This experiment changes one record's storage. Ground
and Light still review the loaded population during Walk.

```sh
mkdir -p local-data/test-results/alpha-walk-stores
for store in registry txref; do
  npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --travel-restart --campaign --xvfb \
    --walk-store "$store" \
    --data local-data/test-results/2026-11-27-alpha-dialogue-equipment/melee-world \
    --out "local-data/test-results/alpha-walk-stores/$store.json"
done
```

### Reuse the committed render words during Walk

Light uses the words from its last committed source frame if the canonical
render revision still matches the exact receipt that installed them. This
removes a full pass of render-word reads during preparation. An independent
render write invalidates the snapshot. A write during preparation rejects the
stale candidate before installation. The existing live allocation, position,
prefix, and publication reviews still run.

A regression counts fewer map reads when preparing the same frame with a
current snapshot. It checks that an independent NPC word write survives the
next step, then writes again while Light reads source offsets. The frame
rejects the stale image, leaves the newer canonical word intact, and can be
retried. Fourteen focused tests, the engine and tooling type checks, and the
engine build passed.

| Unprofiled full route        |     Overall tick p95 |      Native Walk p95 |
| ---------------------------- | -------------------: | -------------------: |
| Prior direct-record control  | 3,649 ms (308 ticks) | 3,784 ms (193 ticks) |
| Reuse committed render words | 3,738 ms (313 ticks) | 3,866 ms (193 ticks) |

The changed build completed dagger equipment, dialogue, the seeded strike,
temple travel, and fresh-process reload with zero renderer errors. It used
the same world manifest, desktop and renderer builds, Electron 44.7.0,
512 MiB old-space, 8 MiB semi-space, and 8 GiB per-process data limits.
The Walk result was 2.2% above the prior control and within the two earlier
direct-record measurements. The reduced work is observable in the regression.
The available full-route samples show no live p95 gain, and the 50 ms gate
remains open. [Reproduction command](ALPHA_SOURCE_IMPORT.md#run-the-dialogue-dagger-and-temple-route)

The receipt is at `local-data/test-results/2026-11-28-alpha-walk-render-image/live.json`.

### Versioned offset-only Walk

A due Walk frame that only changes the controlled actor's offset can commit
against the installed roster and Reference epochs. Ground reviews the actor's
current tile and its occupants and uses the existing native insertion order.
Light updates that actor's nodes with their existing placement rules, and
Render updates the single canonical word. The current AID and overlay receipts
still commit and undo with the frame. Crossings, mixed effects, and frames with
admitted object colors take the general path.

The regression compares the versioned and full frames through the same
Ground, Light, and render state projections. It also checks rollback and
retry after an independent render write. The sealed-registry test checks
that restoring the same roster after a registration does not revive the
old version. The engine build, type checks, and 18 focused cases passed.

The desktop receipt counts active movement and melee even when a tick has no
tile crossing. It records selected versioned drafts, time between authority
starts, and estimated skipped start slots. Start intervals are scoped to each
recorded process. The slot estimate counts whole missed periods between
observed starts, separately from callbacks that arrive while work is active.

| Authority work in the unprofiled Electron replay |            Prior p95 |   Versioned Walk p95 |
| ------------------------------------------------ | -------------------: | -------------------: |
| Full route                                       | 3,738 ms (313 ticks) | 1,826 ms (318 ticks) |
| Native movement                                  | 3,866 ms (193 ticks) | 1,888 ms (193 ticks) |
| Seeded melee                                     |   2,648 ms (7 ticks) |   2,346 ms (7 ticks) |

The replay selected the versioned path for 746 of 912 native motion drafts.
The 108 ticks with versioned work and no tile arrival or travel had a p95 of
1,753 ms. This measures whole ticks, which can process several drafts. All
202 active ticks exceeded 50 ms. The p95 interval between starts was 1,876 ms,
with 5,520 estimated missed slots and 32 overlapping callback attempts.

The run used the same imported world, Electron 44.7.0, and memory limits
(512 MiB old-space, 8 MiB semi-space, and 8 GiB data per process). It completed
dagger pickup and equipment, William Radcliffe's dialogue, a seeded hit that
took the target from 55 to 53 health, and the temple round trip. Fresh Electron
and authority processes loaded the temple checkpoint at `[83, 98]`, restored
the overlays, and returned to town with the saved equipment and damage.
The renderer reported zero errors.
[Reproduction command](ALPHA_SOURCE_IMPORT.md#run-the-dialogue-dagger-and-temple-route)

The receipt is at `local-data/test-results/2026-11-28-alpha-versioned-walk/live.json`.

### Read carrying state without opening an ownership transaction during Walk

A V8 CPU profile on the imported town measured about 2.2 seconds in PC motion
input reads across ten ticks with four or five motion drafts each. Those reads
validated the actor's carrying weight at several transaction phases. The
first read in each draft also cloned and validated the ownership ledger and
enlisted it, even when the Walk frame made no inventory writes.
[Node Inspector CPU profiler](https://nodejs.org/download/release/v25.6.0/docs/api/inspector.html#cpu-profiler)

A due ordinary Walk frame now reads the verified live inventory if the
draft has no ownership candidate and the actor carries no ammunition. The
existing candidate still supplies staged items, and ammunition keeps its
draft-aware weight read. The frame still checks changes in carrying weight,
life, fatigue, and motion inputs before apply and at publication. The
regression exercises a late invalid inventory count, rollback and retry
with a real ownership candidate.

In a controlled headless run with 250 ms supplied per tick, both builds
processed the same 47 motion drafts and six tile arrivals across ten ticks.
Median tick wall time fell from 1,137 to 641 ms. Median CPU time fell from
1,218 to 726 ms. Across the two CPU profiles, sampling attributed 2.16 seconds
to stacks containing PC motion input reads before the change and 0.76 seconds
after it. Generator and Light population reviews still took about 1.9 and
1.8 seconds, respectively, across the ten ticks. Profiler and control receipts are in
`local-data/test-results/2026-11-28-alpha-walk-multiple-drafts/`.

| Authority work in the unprofiled Electron replay           |        `9f2e7a3` p95 | Read-only carrying p95 |
| ---------------------------------------------------------- | -------------------: | ---------------------: |
| Full route                                                 | 1,826 ms (318 ticks) |   1,352 ms (310 ticks) |
| Native Walk                                                | 1,888 ms (193 ticks) |   1,403 ms (193 ticks) |
| Walk with at least four drafts, excluding travel and melee | 1,837 ms (190 ticks) |   1,384 ms (190 ticks) |

Both runs processed 912 motion drafts and 746 versioned offsets. All 202
active ticks still exceeded 50 ms. The estimated missed tick starts fell
from 5,520 to 3,689.

The replay used the same imported world, desktop and UI builds, Electron
44.7.0, and memory caps (512 MiB old-space, 8 MiB semi-space and 8 GiB data
per process). It passed equipment, dialogue, the seeded dagger strike, temple
travel and a fresh-process save reload with zero renderer errors. The engine
build, engine and tooling type checks, and seven focused cases passed.
[Reproduction command](ALPHA_SOURCE_IMPORT.md#run-the-dialogue-dagger-and-temple-route)

The live receipt is at `local-data/test-results/2026-11-28-alpha-walk-multiple-drafts/live.json`.

### Versioned word-only Walk continuations

The original engine's animation speed dirty bit and local light invalidation
motivated a narrower word-only continuation. When a selected PC Walk draft has
no physical move, one genuine mask-render operation, no admitted object colors,
and the fixed published roster, Light now prepares just the controlled render
word. The same versioned registry and allocation guards used by ordinary
offset-only frames still run at preparation, apply and publication. A changed
canonical render word rejects the pending receipt, and rollback leaves the
accepted pose intact. General light operations retain the full population path.

The full Electron campaign replay used the same imported world hash
`36ebd2dfe6c899009738993dcca268d74c0c2dd13f10544489744ebba138f5f3`,
512 MiB old-space, 8 MiB semi-space and 8 GiB data ceiling per process.
It completed dagger pickup/equipment, William Radcliffe's dialogue, a seeded
2 HP/1 fatigue strike, the temple round trip and a fresh-process checkpoint
reload with zero recorded renderer errors. The word-only path handled 70 of
912 motion drafts; 746 used the existing versioned offset path.

| One unprofiled full Electron route per build |     Overall tick p95 |      Native Walk p95 | Active ticks above 50 ms |
| -------------------------------------------- | -------------------: | -------------------: | -----------------------: |
| Previous carrying-read build                 | 1,352 ms (310 ticks) | 1,403 ms (193 ticks) |               202 of 202 |
| Versioned word-only build                    | 1,097 ms (321 ticks) | 1,195 ms (193 ticks) |               202 of 202 |

The runs show a useful reduction for this route, but one run per build and
the different tick distributions do not establish a stable speedup. A separate
ten-tick, 3,416-actor headless comparison exercised the new path twice in 47
motion drafts. Both variants had a roughly nine-second outlier, so its p95
does not qualify the 50 ms target. The full Electron receipt is at
`local-data/test-results/2026-11-28-alpha-walk-word-only/live-final.json`;
the headless control and candidate receipts are in the same directory and
`local-data/test-results/2026-11-28-alpha-walk-multiple-drafts/`.

### Versioned same-sector Walk crossings

The selected PC's genuine one-tile crossing can now use the local Light owner
and Ground splice when both tiles are in the same loaded sector. Ground reviews
the source and destination tile buckets at preflight, apply and rollback, and
rechecks the roster and allocation version at publication. Light owner and
canonical render revisions also fence the candidate. A cross-sector move,
object color, mixed overlay or
unmatched source operation keeps the full path. The focused tests compare the
selected crossing with the full candidate, rewind both states, reject a late
destination occupant mutation and reject a late render-word change.

Two full Electron campaign runs on the same imported world hash and 512 MiB / 8
MiB / 8 GiB process caps completed the dagger pickup/equipment, original
dialogue, seeded 55→53 HP and 50→49 fatigue strike, temple round trip and
fresh-process reload. It recorded zero errors. The selected paths handled
759 offset, 70 word-only and 83 same-sector tile drafts out of 912 motion
drafts in each run. The previous and new runs each include 82 same-sector ticks
and 193 native movement ticks.

| Full Electron route                          | Overall tick p95 | Native Walk p95 | Same-sector p95 | Active ticks above 50 ms |
| -------------------------------------------- | ---------------: | --------------: | --------------: | -----------------------: |
| Word-only build                              |         1,097 ms |        1,195 ms |        1,219 ms |               202 of 202 |
| Same-sector build, first run                 |           790 ms |          790 ms |          689 ms |               202 of 202 |
| Same-sector build, final adjacent-tile guard |           855 ms |          816 ms |          729 ms |               202 of 202 |

The observed improvement has a single earlier control run and two candidate
runs; a controlled repeated comparison is still needed for a stable speedup
claim. The release responsiveness gate remains open. Receipts:
`local-data/test-results/2026-11-28-alpha-walk-tile-local/live.json` and
`local-data/test-results/2026-11-28-alpha-walk-tile-local/live-final.json`.
Versioned mutation boundaries for carrying, stats/effects and all Light owner
changes remain the next substantial performance work.

### Remaining release gates

The Electron renderer now runs with `nodeIntegration: false`,
`contextIsolation: true`, `sandbox: true`, and `webSecurity: true`, using a
sandboxed `contextBridge` preload and confined main-process IPC services
(`MainAssetHost`, `ClientScriptHost`, and main-evaluated `DataStatus`) with no
`requireNode` bridge in the page. On December 8, 2026, the isolated build
passed full TypeScript checks, 267 `ember-electron` unit tests, 309 focused
`@openarcanum/agate` Node tests, Electron startup smoke, all 189 runnable
Electron QUnit UI tests, `smoke:renderer`, and the full Shrouded Hills campaign
route + fresh Electron and authority restart under the existing 512 MiB
old-space, 8 MiB semi-space, and 8 GiB data limits (zero renderer errors;
movement p95 383.7 ms; receipt at
`local-data/test-results/2026-12-08-renderer-isolation/desktop.json`).

On December 9, 2026, GitHub Actions CI (`Build and smoke test` run
[48205898053](https://github.com/dev-zetta/OpenArcanum/actions/runs/48205898053))
and the hosted `Linux alpha AppImage` build (run
[48205897951](https://github.com/dev-zetta/OpenArcanum/actions/runs/48205897951))
both passed on commit `36e607f`. The downloaded AppImage (SHA-256
`cab0ea5687acbfcfc8a7688240f6507a5f28333d8b8fdce182729baa61f3ea70`) passed
clean-profile offline import (12,504-file `melee-world`, manifest SHA-256
`f309af1ef31b8231a63277204e5ec733a8c6ffb20cd2901443a8bb347f512fd4`) and the
full two-session Shrouded Hills save/reload desktop verification on Fedora 45
under Xvfb with `compatibilityMode: false`, no `requireNode` or Node `process`
in the renderer, zero renderer errors, and preserved 512 MiB / 8 MiB / 8 GiB
process caps (receipt at
`local-data/test-results/2026-12-09-github-appimage-48205897951/qualification.json`).

On December 9, 2026, three matched Electron Shrouded Hills campaign runs
(`--melee --melee-seed 92 --travel-restart --campaign --xvfb`) passed the 50 ms
authority tick p95 gate on `f325408` (all ticks p95 45.9–47.3 ms, active ticks
p95 48.8–50.0 ms, native Walk p95 47.0–49.1 ms, 95.0–95.2% of active ticks
`<= 50 ms`, zero errors; receipts under
`local-data/test-results/2026-12-09-walk-gate-run{1,2,3}/desktop.json` and
`headless.json`). On the same commit `f325408`, GitHub Actions CI (`Build and
smoke test` run [48308042114](https://github.com/dev-zetta/OpenArcanum/actions/runs/48308042114))
and `Linux alpha AppImage` (run [48308042039](https://github.com/dev-zetta/OpenArcanum/actions/runs/48308042039),
artifact SHA-256 `f64bd741482eab899eedfcd3554a5ea1898b4cdfec90e81bc6dd0e3c2b9b0f7c`,
AppImage SHA-256 `a3133678e0f8887f890ee4fe588c944f2daee51ed9e2d47cd6db313b8807566b`)
both passed. That hosted AppImage then passed clean-environment qualification in
an isolated Ubuntu 24.04.5 LTS LinuxKit VM container (`--network=none`,
unprivileged user `player`, zero system `node`/`npm`/`npx`/`git`/`gcc`/`make`/`python3`,
fresh default XDG profile, read-only pinned retail inputs), completing offline
import, the full two-session Shrouded Hills campaign save/reload under Xvfb with
verified renderer isolation and 512 MiB / 8 MiB / 8 GiB limits, and AppImage
removal leaving the saved checkpoint and all 21,440 imported files intact
(receipt at
`local-data/test-results/2026-12-09-clean-ubuntu24-appimage-48308042039/qualification.json`).
All first-alpha Linux release gates are now satisfied.
[Linux alpha package](LINUX_ALPHA_PACKAGE.md) · [Electron host](../ember-electron/main.cts) · [CI workflow](../.github/workflows/build.yml)

| Milestone                                   | Exit criteria                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Freeze the route and its inputs**      | Name the supported original game build and patch, map start, preset and required files. Run a documented import and validation from a clean install with no existing converted files. Preserve a manifest of input and output identities and diagnose missing or unsupported input clearly. Keep the Bates rendering smoke as a regression.                                                                                                                 |
| **2. Make the route responsive (verified)** | Profile the authority during movement and melee, then optimize the confirmed hot paths while preserving collision, transaction and strike outcomes. On a declared Linux reference machine, record command acknowledgement, active tick duration and renderer frame times in three desktop runs. Start with p95 input acknowledgement at or below 150 ms and p95 authority tick work within the configured interval. Measure rendered cadence separately.    |
| **3. Pass the integrated campaign run**     | Play the agreed route from the normal UI without debug actions. Check visuals and audio, dialogue consequence, item and equipment state, encounter results, travel and an exact fresh-process reload. Repeat the route with a headless regression and compare the consequential behavior against the original-game oracle.                                                                                                                                  |
| **4. Qualify one release candidate**        | Freeze a commit and import manifest. Review the Electron renderer privilege boundary and move required privileged work into a narrow preload and main-process interface. Pass the build, focused automated checks and native Desktop run on the same candidate. Install on a clean Linux machine, import local game data, play, exit, restart and uninstall. Ship the supported-scenario notes, package checksums and known limitations with the candidate. |

The remaining campaign, full character creation, turn-based coverage, supported
mod tooling, Windows and macOS qualification, co-op and persistent hosting
follow the first alpha scope. Keep those goals on the existing roadmap. [Feature roadmap](FEATURE_ROADMAP.md)
