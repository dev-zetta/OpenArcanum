# Native combat performance

## First-observation review experiment, 2026-11-12

The private PC attack approach captures a complete planning image, immediately
reviews it, then reviews it again when reading the first operand. One candidate
keeps the initial World lifetime/physical-artwork guards and defers only the
duplicate image review to that first operation. Capture still ends with its
full assertion. Every actual operand/query/search still reviews its image, and
the enlisted preflight/apply reviews and rollback/publication disposal remain.
No validation verdict is cached and no supplier/commit check is relaxed.

The candidate passes52 focused boundary/planning checks and strict TS7 checks.
The unchanged workload restores the same public6492 active approach checkpoint
and times two complete250ms production async frames. Load, restore, checkpoint
capture and teardown remain outside timing; original input, RNG and saved state
are unchanged.

| Unprofiled run       | Two-frame wall time | Two-frame CPU time | Peak child RSS |
| -------------------- | ------------------: | -----------------: | -------------: |
| Baseline6631         |              8.842s |            12.724s |      685128KiB |
| Candidate6636        |              8.574s |            12.964s |      683284KiB |
| Baseline repeat6637  |              9.141s |            13.558s |      685264KiB |
| Candidate repeat6638 |              8.890s |            13.993s |      700504KiB |

Mean wall time falls from8.991s to8.732s, about2.9%, while CPU rises about2.6%.
Both paired wall measurements improve slightly, but the ranges overlap and the
small difference does not establish a clear gain against this workload's
variation. The candidate is rejected. The engine source is restored exactly
to state497; no speedup or implementation change is promoted.

All four checkpoints match all50 gameplay sections except `savedAt`; frame,
goal and pose traces match except measured `ms`. Every benchmark reports zero
diagnostics, a healthy world and clean teardown. One variant and four of at most
five benchmark scenes were used. No candidate gameplay holdout was run after
rejection. The separate [damage-tail rollback witness](ORIGINAL_PLAYER_COMBAT.md#damage-tail-idle-allocation-rollback-2026-11-12)
uses the retained engine and closes a transaction-lifecycle acceptance gap.

Private receipts use `2026-11-12-pc-first-observation-` under
`local-data/test-results/`: `comparison6639.json` contains the complete timing
and gameplay comparison; `rollback6639.json` records exact restoration. Frozen
programs, before/candidate source archives and budgets are in
`local-tmp/scratch/pc-first-observation-root-2026-11-12/`. Reproduce with private
fixtures and a fresh output stem:

```sh
node scripts/with-local-tmp.mts prlimit --data=8589934592:8589934592 --cpu=285:285 --core=0:0 -- timeout --kill-after=5s 300s env GOMEMLIMIT=256MiB GOMAXPROCS=2 NODE_OPTIONS="--max-old-space-size=512 --max-semi-space-size=8" node --expose-gc local-tmp/scratch/pc-distant-attack-root-2026-11-12/perf6493.cjs local-tmp/scratch/pc-approach-strike-root-2026-11-12/current6580.api.cjs 2026-11-12-pc-first-observation-fresh-baseline plain
```

For the rejected variant, substitute
`local-tmp/scratch/pc-first-observation-root-2026-11-12/current6632.api.cjs` and
a different fresh output stem. Normal builds use the retained engine. The
existing memory/CPU/time caps are unchanged. Native responsiveness, full32-tile
routes, broader combat and desktop/Wine parity remain open.

## Movement geometry review experiment, 2026-11-12

One candidate folds a duplicate complete planning-population review around a
PC movement-geometry operation. The pure query, fresh post-query review,
provider closes, commit/undo barriers and final review remain; the intervening
result check uses captured native metadata operations and rejects accessors,
proxies and mutable result shapes. The candidate passes38 focused planning
checks and strict TS7 checks. This establishes bounded correctness evidence,
separate from deciding whether to retain the implementation.

The unchanged two-frame middle-of-walk control takes9.163s wall/13.527s CPU
on the baseline and9.159s wall/13.591s CPU on the candidate. That control shows
no measurable improvement. To exercise the changed operation explicitly, a
second workload loads the genuine trained idle checkpoint, captures its actual
PC planning image outside timing and measures eight movement-geometry queries:
scenery and blocker for directions0,1,3,5. Applied rollback and full checkpoint
comparison run outside timing.

| Direct eight-query run | Wall time | CPU time | Peak child RSS |
| ---------------------- | --------: | -------: | -------------: |
| Baseline6617           |   10.571s |  19.293s |      694524KiB |
| Candidate6618          |    8.735s |  15.926s |      682096KiB |
| Baseline repeat6619    |    9.188s |  13.271s |      707940KiB |
| Candidate repeat6620   |    9.961s |  21.238s |      709964KiB |

Mean wall time is9.879s baseline versus9.348s candidate, but the ranges overlap
and the repeat reverses the apparent gain. Mean CPU rises14.1%. The candidate
is rejected; the wall-time mean is not promoted as a speedup. Both engine files
and the candidate test additions are restored byte for byte to state496. The
retained planning selection passes35 checks with zero skips.
The retained engine's full production build passes, including2399 converted
retail scripts and12 owned scripts.

All four accepted direct runs match all50 gameplay sections except `savedAt`
and all eight operation results except measured `ms`. They report zero
diagnostics, no remaining planning services and clean teardown. The first
direct harness,6616, completed its state checks but failed on a cleanup-variable
scope error; it is diagnostic evidence and contributes no accepted timing.
The corrected harness passes in fresh processes under the same limits. Seven
benchmark scenes were used for this one variant: six complete and one
incomplete. No candidate holdout was run after rejection.

After rollback, a separate [uninterrupted public encounter](ORIGINAL_PLAYER_COMBAT.md#uninterrupted-approach-to-hit-2026-11-12)
passes approach, a natural miss, a second Attack with outgoing damage/XP,
return damage, Cancel, Save and an exact fresh-world restore. This closes a
functional acceptance gap on the retained engine; it does not make these
slow frames responsive. Complete population review cost, full32-tile routes
and desktop/Wine parity remain open. Node512MiB/semi8,8GiB data,285s CPU/300s
wall and disabled core dumps remain unchanged.

Private receipts use `2026-11-12-native-review-boundary-` under
`local-data/test-results/`. `comparison6621.json` records the four direct runs;
`rollback6621.json` records exact restoration. Programs, source archives and
budgets are in `local-tmp/scratch/native-review-boundary-root-2026-11-12/`.
Reproduce the direct workload from the repository root with a fresh output stem:

```sh
node scripts/with-local-tmp.mts prlimit --data=8589934592:8589934592 --cpu=285:285 --core=0:0 -- timeout --kill-after=5s 300s env GOMEMLIMIT=256MiB GOMAXPROCS=2 NODE_OPTIONS="--max-old-space-size=512 --max-semi-space-size=8" node --expose-gc local-tmp/scratch/native-review-boundary-root-2026-11-12/geometryBench6617.cjs local-tmp/scratch/pc-approach-strike-root-2026-11-12/current6580.api.cjs 2026-11-12-native-review-boundary-fresh-baseline
```

For the rejected variant, substitute
`local-tmp/scratch/native-review-boundary-root-2026-11-12/current6614.api.cjs`
and a different fresh output stem. Normal builds use the retained engine.

## Captured weak-call experiment, 2026-11-12

The current state495 engine restores the same unchanged public6492 active
approach checkpoint used below and advances two complete250ms production async
frames. Load, restore, pause, checkpoint capture and teardown stay outside the
timing window. No position, RNG, original content or checkpoint JSON is edited.

The new profile6593 takes9.236s wall time. CPU samples attribute approximately
2.617s inclusive time to `assertAuthorityRawPlanningData` and0.786s self time to
GC. Call paths locate substantial repeated raw checks inside runtime-reference
population and Source Ground planning-image reviews. These sample totals are
diagnostic attribution, separate from whole-process CPU time.

One candidate replaces42 captured WeakMap/WeakSet/WeakRef calls through
`Reflect.apply` and temporary argument arrays with bound calls to those same
captured native functions. It preserves fresh reads, descriptors, values,
collection order, lifetimes and validation boundaries; it caches no verdict.
Its13 focused raw-data/execution checks and strict TS7 checks pass.

| Unprofiled run             | Two-frame wall time | Two-frame CPU time | Peak child RSS |
| -------------------------- | ------------------: | -----------------: | -------------: |
| Frozen baseline6594        |              9.082s |            13.504s |      695720KiB |
| Candidate6600              |              9.879s |            16.124s |      700072KiB |
| Frozen baseline repeat6601 |              9.140s |            13.291s |      674364KiB |
| Candidate repeat6603       |              8.963s |            13.121s |      687532KiB |

The candidate averages9.421s against9.111s for the baseline:3.4% slower wall
time and9.1% higher CPU time. Its results vary substantially and establish no
repeatable gain. The candidate is rejected, and the raw-planning engine source
is restored byte for byte to state495. No performance change is promoted.
The retained engine also passes the full production build after restoration.

All five saved documents match in all50 gameplay sections after excluding only
`savedAt`. Frame, goal and pose traces match exactly after excluding their
measured `ms` fields. IDs, clocks and RNG are not normalized. Every scene reports
zero diagnostics, a healthy world and clean teardown. This correctness gate
covers the measured approach frames, not general combat or a full32-tile route.

One of at most two variants and five of at most seven benchmark scenes were
used. A holdout is unnecessary after rejecting the candidate. The next useful
investigation is the repeated complete population-review work; this experiment
does not establish that weaker checks, broader caching or a different ownership
model would be correct. Node512MiB/semi8,8GiB data,285s CPU/300s wall and disabled
core dumps remain unchanged. World73, Native18, protocol37 and rules128 remain
unchanged. Desktop/Wine parity and real-time acceptance remain open.

Private receipts use `2026-11-12-native-frame-cost-*` under
`local-data/test-results/`. `comparison6604.json` records the complete comparison;
`rollback6605.json` records exact source restoration. The profile is in
`local-tmp/logs/`; frozen programs, source backups and budget are in
`local-tmp/scratch/native-frame-cost-root-2026-11-12/`.

With the private fixtures available, reproduce from the repository root with a
fresh output stem:

```sh
node scripts/with-local-tmp.mts prlimit --data=8589934592:8589934592 --cpu=285:285 --core=0:0 -- timeout --kill-after=5s 300s env GOMEMLIMIT=256MiB GOMAXPROCS=2 NODE_OPTIONS="--max-old-space-size=512 --max-semi-space-size=8" node local-tmp/scratch/pc-distant-attack-root-2026-11-12/perf6493.cjs local-tmp/scratch/pc-approach-strike-root-2026-11-12/current6580.api.cjs 2026-11-12-native-frame-cost-fresh-baseline plain
```

For the rejected variant, substitute
`local-tmp/scratch/native-frame-cost-root-2026-11-12/candidate6596.api.cjs`
and a different fresh output stem. Outputs are never overwritten.

## Public player approach baseline, 2026-11-12

Rules128 queues public original Attack18 beyond strike range; it retains original
79/61 movement and all authoritative validation. A selected distance2 encounter
passes owner-socket approach-to-animated-strike, mid-step Cancel, active Save/Load
and fresh-world resume. A distance32 run queues and restores correctly but hits
its diagnostic CPU220 stop after about one tile. That run is incomplete route
evidence. It is not described as a completed or responsive journey.

The bounded benchmark restores the unchanged public6492 active-attack checkpoint
and advances two complete250ms production async frames. World load/restore,
pause, final checkpoint capture and teardown are outside the timing window.
The profiled run6493 takes9.746s wall /14.650s CPU; the unprofiled baseline6496
takes8.843s wall /12.963s CPU. The latter is about4.4s wall per simulated frame,
far above a playable frame budget. These are diagnostic measurements, not FPS.

CPU sampling attributes2.948s inclusive time to raw structural assertion and
0.850s self time to garbage collection in the profiled window. Other allocation,
Source and population reviews also contribute. No validation, lane, commit or
async-yield boundary is skipped. No speed improvement is claimed or promoted.
The search budget permits two variants and five bounded scene runs; this
increment records a profile and an unprofiled baseline, with zero optimization
variants. Further work must use the same correctness workload and repeated
timing before promoting a change.

Both final gameplay documents match in every field after excluding only the
top-level wall-clock `savedAt` stamp. IDs, RNG and game clocks are not normalized.
Initial byte comparison correctly exposed that timestamp difference; comparison
6497 records the explicit corrected gate. Profiled/unprofiled timing is not used
to claim a performance delta.

Reproduce with a fresh output stem from the repository root:

```sh
node scripts/with-local-tmp.mts prlimit --cpu=285:285 --core=0:0 -- timeout --kill-after=5s 300s env NODE_OPTIONS="--max-old-space-size=512 --max-semi-space-size=8" node local-tmp/scratch/pc-distant-attack-root-2026-11-12/perf6493.cjs local-tmp/scratch/pc-distant-attack-root-2026-11-12/current6494.api.cjs 2026-11-12-pc-distant-attack-fresh plain
```

Receipts use `2026-11-12-pc-distant-attack-` under `local-data/test-results/`;
the CPU profile is in `local-tmp/logs/`. The original-data fixture and private
manifest are unchanged. Node512MiB/semi8, the standard8GiB data cap and
285CPU/300wall limits stay in force. Run jobs sequentially. Earlier dated
measurements below retain their original scope and version numbers.

The current Source combat scenes establish bounded correctness. They do not
establish playable frame times. The earlier measurements use the private Source10
workshop's owned adjacent actor placement and explicit RNG seed, with a 512 MiB
Node heap, 8 MiB semi-space, single-threaded V8/GC and the existing 8 GiB data
limit. Later sections identify their own fixtures and process settings. These
are not retail new-game or production FPS benchmarks.

## First-hit profile, 2026-11-04

The replay loads the real world and current checkpoint, then profiles the same
111 committed scheduler boundaries through the first ordinary bow hit. Startup
and world teardown lie outside the measured combat window. Every boundary runs
the genuine ScriptEngine draft, authoritative commit and effect publication.
The diagnostic yields between boundaries to release weak targets; it does not
skip a scheduler lane or change the original event ordering.

The accepted baseline takes 43.73 s and 43.38 s in two runs. Median boundary
cost is about 12 ms, but the slow tail dominates. Range/ray checks take several
seconds, and projectile release takes about 12 s in the first profile. Draft
preparation accounts for about 28.16 s, commit 13.83 s and effect publication
0.83 s. CPU samples show about 9.83 s of GC; raw planning assertions, Source
ray/image reviews and complete Reference/Ground validation are prominent costs.

Private evidence: `2026-11-04-native-cost497.json` through
`2026-11-04-native-cost501.json` under `local-data/test-results/`, their run
receipts and CPU profiles. Baseline runs use the frozen accepted API1354;
candidate runs use API1363. Both execute the same original-data inputs and
first-hit result. The benchmark baseline is deliberately distinct from the
current module and is not a current-runtime acceptance claim.

## Flag-word validation

Two implementation variants were measured. Binding the captured native
`Set.has` alone showed no convincing whole-scene gain. The retained variant
also reads the captured native Set size and finishes once every member has a
unique, validated name. Empty Sets finish immediately. Unknown or nonstring
members leave the count below the size and still fail after the full scan.

This shortcut contains no callback. The name list is a private validated copy;
membership and size use captured native operations. Each invocation reads the
current Set. No successful validation result, world state or gameplay permission
is cached. Descriptor, prototype, backing-Set identity, ordered Map and lifetime
checks retain their existing boundaries. Mutable backing-Set recipes retain
their separate semantic policy.

The owned-data benchmark runs full Raw assertions over 1,000 independent flag
owners, 20 assertions per sample, six paired forward/reverse passes. It uses
real opaque recipes and native Sets; it grants no Source or gameplay authority.
The repeat loads hash-checked frozen bundles of all three implementations.

| Case            | Baseline median | Retained median | Repeated gain |
| --------------- | --------------: | --------------: | ------------: |
| Empty flags     |    8.80–9.15 ms |    2.38–2.44 ms |          3.7× |
| Sparse low bits |   9.58–10.01 ms |    3.45–3.55 ms |          2.8× |
| Bit 31          |    9.33–9.76 ms |    8.44–8.85 ms |          1.1× |

The retained whole-scene runs take 43.05 s and 43.57 s. Their difference from
baseline is within observed variation. The local flag-validation benefit is
verified; a material overall combat speedup is not established.

Tests cover all 32 bits, unknown/nonstring flags, mutations after a successful
assertion, empty schemas, substituted public membership/size methods, stale
recipes and nested execution identities. The original gameplay, rollback and
natural-animation completion scenes remain separate acceptance gates.

## Reproduce locally

Run from the repository root. Use a fresh output stem to preserve prior results:

```sh
node scripts/with-local-tmp.mts timeout --kill-after=5s 60s prlimit --data=1073741824:1073741824 --core=0:0 -- node --max-old-space-size=512 --max-semi-space-size=8 local-data/research/2026-11-04-native-combat-cost/attempt1/bench-frozen.mjs flags-repeat-02
```

The frozen owned-code bundles, source snapshots and original benchmark receipt
are in that research directory. The output goes to
`local-data/test-results/flags-repeat-02.json`. This needs no retail assets.

The recorded full-game measurement command, with private game data installed,
is:

```sh
node scripts/with-local-tmp.mts node --max-old-space-size=512 --max-semi-space-size=8 local-tmp/scratch/npc-training-service-root-attempt1/run-current-command.mjs local-tmp/scratch/native-combat-cost-root-2026-11-04/profile501-request.json
```

That frozen request preserves its log/report paths and refuses overwrite. For a
new replay, create a fresh request and probe filename, changing only their
explicit paths. Never replace numeric substrings across original GUID paths.
Keep the same CPU, wall, heap and data limits. Run heavy jobs serially.

## Complete authority-frame profile, 2026-11-04

The later autonomous-AI benchmark measures 12 complete `advanceSimulation`
calls, each accepting another 250 ms of wall input with the existing game-time
scale. It reaches game clock 24000, including Script work, generators, AI,
native continuations, transaction commit and publication. Startup, the final
checkpoint capture and teardown are outside the timing window. It uses the
same Source10 data, owned seed 1337080029 and the limits above. These controlled
frames are not an ordinary-timer or real-time acceptance test.

The initial diagnostic profile stopped at a previously unimplemented weapon HP
query; a second stopped at the missed-projectile critter query. Those failures
led to the gameplay fixes documented in
[original ranged combat](ORIGINAL_RANGED_COMBAT.md#failed-shots-and-continuing-projectiles-2026-11-04).
Their partial timings are excluded from the complete-run comparison below.

The diagnostic CPU samples attribute about 21% to GC, 21% self time to raw
planning validation and 8% self time to runtime references. Full Reference and
Ground validation also have large inclusive costs. Inclusive sample percentages
overlap and must not be added. This profile includes the failing frame and
identifies likely costs rather than certifying a completed workload.

| Run         | Hypothesis                                                                                     | Measured wall time |   Peak RSS | Decision                 |
| ----------- | ---------------------------------------------------------------------------------------------- | -----------------: | ---------: | ------------------------ |
| Baseline575 | Current gameplay implementation                                                                |           68.741 s | 681464 KiB | Retained                 |
| Variant576  | Bind captured raw-validation intrinsics once to avoid transient call arrays                    |           68.815 s | 676652 KiB | Reverted; no useful gain |
| Baseline577 | Repeat unchanged implementation                                                                |           67.833 s | 680000 KiB | Retained                 |
| Variant578  | Extend an existing immutable recipe-identity borrow through one synchronous native transaction |           68.134 s | 691032 KiB | Reverted; no useful gain |

The search budget was two single-hypothesis variants, at most 120 seconds per
scene, with no original-data writes. All four complete runs preserve the
gameplay event trace, RNG, Script state, resource state and clean teardown.
Neither variant is promoted. The whole native checkpoint hash differs across
independently created worlds even for unchanged code: modern runtime object IDs
incorporate a fresh private world namespace. The baseline577/variant578 bounded
snapshot comparison has exactly 64 differing byte leaves, all in the 16-byte ID
payloads of four notification references. All remaining captured state matches.
This source-derived explanation is not a claim that arbitrary checkpoint
differences are harmless; the actual checkpoint IDs are never normalized.

Run receipts and rejected variants remain private under
`local-data/test-results/2026-11-04-authority-*` and
`local-tmp/scratch/authority-profile-root-2026-11-04/`. For a reproducible complete
baseline, use the same API and data with a fresh output path:

```sh
node scripts/with-local-tmp.mts timeout --kill-after=5s 120s prlimit --data=8589934592:8589934592 --cpu=115:115 --core=0:0 -- node --v8-pool-size=1 --single-threaded-gc --single-threaded --max-old-space-size=512 --max-semi-space-size=8 local-tmp/scratch/authority-profile-root-2026-11-04/frames577.cjs local-tmp/scratch/ranged-root-2026-10-27/current1489-projectile-critter-query.api.cjs local-data/workshops/source-ranged-attempt10/data local-data/test-results/authority-replay-fresh.json
```

The probe refuses overwrite. The saved request files additionally pin the
inputs before and after each run. A localhost listener needs the same local
execution permission as the other Source server scenes. Run serially.

## One independent operation close, 2026-11-04

A complete profile of the retained implementation now passes all 12 frames in
68.858 s. Its samples attribute 15.21 s (about 22%) to GC. The call stacks confirm
repeated full Ground reviews and attack planning as major costs. Unlike the
earlier partial diagnostic, this profile includes the complete accepted workload.
Its instrumented timing is excluded from the unprofiled comparison below.

One duplicate boundary is now removed. The native attack-ray action previously
reviewed its complete scene after the pure ray, then the enclosing Editor
operation immediately repeated that review. The enclosing operation now owns
one immediate close on both success and failure. A failure in the action no
longer bypasses already-reached checks; if the close also fails, both errors are
retained. The ray registers its close through captured native Array dispatch,
including its acquired-query count check. Preflight and apply still rerun the
complete review, and all Source, allocation and mutable-state checks remain.
No validation result is cached between calls.

| Unprofiled run                 | Wall time |   Peak RSS |
| ------------------------------ | --------: | ---------: |
| Prior baseline575              |  68.741 s | 681464 KiB |
| Prior baseline577              |  67.833 s | 680000 KiB |
| Independent-close candidate580 |  65.718 s | 679912 KiB |
| Candidate repeat581            |  66.355 s | 679160 KiB |
| Frozen baseline repeat582      |  69.096 s | 681164 KiB |

The three unprofiled baseline runs average 68.557 s; the two candidate runs
average 66.037 s, a measured improvement of about 3.7% in this scene. Both
candidate runs are below all three baseline times. This is a modest improvement;
complete-world validation and GC still dominate, and real-time combat remains
unaccepted. The search used one of its maximum two variants.

All six complete runs, including the profile, retain the same gameplay trace,
saved RNG, Script state and resource state, and release the world on teardown.
Saved native snapshots match outside the same four modern notification ID
payloads described above. Each run's inputs remain hash-checked. The final
focused selection has 63 passes, including late occupancy/Off/registry changes,
fault and disposal behavior, original hit/miss ordering and native AI gates.
The strict engine/formats TS7 check passes at its existing focused limits.

Private evidence is in `local-data/test-results/2026-11-04-structural-*`;
`local-tmp/scratch/authority-structural-root-2026-11-04/comparison582.json`
records the exact timing and native-state comparisons. The frozen pre-change
baseline uses API1489; the retained implementation uses API1498. To replay the
retained implementation with a fresh output path:

```sh
node scripts/with-local-tmp.mts timeout --kill-after=5s 120s prlimit --data=8589934592:8589934592 --cpu=115:115 --core=0:0 -- node --v8-pool-size=1 --single-threaded-gc --single-threaded --max-old-space-size=512 --max-semi-space-size=8 local-tmp/scratch/authority-profile-root-2026-11-04/frames577.cjs local-tmp/scratch/ranged-root-2026-10-27/current1498-editor-independent-close.api.cjs local-data/workshops/source-ranged-attempt10/data local-data/test-results/authority-independent-close-fresh.json
```

## Remaining work

The dominant costs still require work around complete Source ray/image and
Reference/Ground validation. Future changes must preserve fresh mutable DATA,
independent provider-failure closes, real ownership, full undo and stale-capability
rejection. Public revision numbers and copied records do not certify those
invariants. The synchronous scheduler drain also needs bounded scheduling and
memory verification before general real-time combat acceptance.

The selected paused native combat checkpoint is now supported; see
[native checkpoints](ORIGINAL_NATIVE_COMBAT_CHECKPOINTS.md). General public
combat requests, NPC-target reactions, original projectile pixels and audible
sound remain incomplete. Real-time simulation performance is still unaccepted.

## Fresh Native6 movement and flight profile, 2026-11-05

The current experience-pool increment recreates its flight from the genuine
initial Source poses and RNG; it does not relabel an older checkpoint. Two
150-frame attempts reached the short CPU ceiling without completing. Removing
full per-frame native snapshots did not resolve the cost. The accepted route
instead resumes actual 20-frame and 10-frame progress checkpoints, then completes
342 further normal server frames and creates a projectile. Public save/load and
clean teardown pass for each segment.

A bounded ten-frame CPU profile covers 21.651 seconds. Garbage collection has
5.227 seconds self time (about 24.1%); raw planning validation 1.076 seconds,
property-name validation 0.812 seconds, initial Source review 0.691 seconds and
fixed allocation identity 0.513 seconds. Actual simulation takes roughly 1–5
seconds per measured frame; the light status observers take about 0.02ms.
These are self-time samples, not additive inclusive estimates. The profile
identifies simulation/validation/GC costs and does not establish real-time play.

The final 342-frame continuation takes 1,153.829 seconds including startup and
checkpoint work. Its explicitly extended bound is 1,200 seconds wall / 1,150
seconds CPU. Heap 512MiB, semi-space 8MiB and data 8GiB remain unchanged; it runs
serially with event-loop yields between frames. This extends execution time
for measured cost, not memory limits after an allocation failure. No performance
code variant was promoted. The separate older Source10 measurements above
remain separate workloads.

Private evidence: `2026-11-05-npc-experience-profile1989`, `cpu1990` and
`route1991` under `local-data/test-results/`; the search budget and summary
are in `local-tmp/scratch/npc-experience-root-2026-11-05/` and copied into the
private acceptance archive. The subsequent flight replay stops before damage
at unsupported traversal rotation, with exact operation rollback. Movement,
flight creation and persistence do not certify a completed weapon hit or
general combat responsiveness.

## Renderer callback starvation, 2026-11-10

This workload uses the declared unarmed PC16086 encounter and the unchanged
checkpoint produced by real movement. Seventeen native button inputs exercise
Load, lower/ready fists, Attack/Cancel, Save, an animated natural strike, Load
and another Attack/Cancel. It uses the existing private owned timer fixture;
it does not certify the campaign or general actors.

Two fresh isolated Electron runs acquire the original eight-direction Stand
and Attack atlases in 7.2–7.7ms for the cold Attack. Warm changes take
0.3–0.5ms. In the full scene, the renderer instead occupies almost the entire
event loop: baseline draw time averages 255–258ms, with about 99ms in viewport
culling and 146ms of Pixi render work per scene frame. Small asynchronous
file reads consequently take around a second to deliver their callbacks.
These are elapsed wrapper measurements; nested render and asset timings
overlap and must not be added together as CPU self time.

One code variant moves ancestry/geometry preparation inside the existing
roof-input, Wall-side and Critter-wading conditions. Ordinary floor tiles no
longer prepare absent wall/roof effects on every render. Active effects still
read current transforms and flags while paused; disabling an effect still
removes only its owned filter. No effect result is cached, and the viewport
culling admission checks remain unchanged.

| Native run                      | Mean draw time | Complete button sequence | Peak child RSS |
| ------------------------------- | -------------: | -----------------------: | -------------: |
| Baseline6031                    |        258.3ms |                 213.829s |      806640KiB |
| Baseline6034, detailed observer |        254.7ms |                 209.835s |      683476KiB |
| Inactive-geometry variant6052   |        137.2ms |                 156.999s |      680456KiB |
| Variant repeat6054              |        130.0ms |                 148.989s |      736868KiB |

The two-run means improve by about 48% for draw time and 28% for the complete
sequence. Startup, checkpoints and simulation are included only in the latter.
The detailed baseline and both variants use the same observer; the first
baseline has fewer nested wrappers. All observers restore their wrapped methods.
The final repeat explicitly pins the compiled client as well as the server,
desktop and original-data inputs.

All four native runs pass the same gameplay gate, preserve exact actor/frame/
direction/offset placement, retain the same server/socket across Load, and exit
cleanly with zero game errors or failed requests. Their natural strike misses;
this adds no damage or XP witness. The optimized isolated holdout retains the
exact original Stand and Attack pixel hashes. Forty-five focused Node tests
and four real WebGL fixtures cover wading, wall/roof effects, filter removal,
camera pan/zoom, overhang, picking and culling retirement. Two older wall-test
fixtures were updated to supply the client's current lighting/visibility fields.
The production build and all strict TS7 targets pass, including 2,399 converted
retail scripts and 12 owned scripts.

The optional native smoke flag `--smoke-observe-atlas` installs bounded,
presentation-only timing wrappers. It preserves receivers, arguments, return
values and Promise identity, restores methods on teardown and does not write
world state or clocks. Private receipts are
`local-data/test-results/2026-11-10-native-player-desktop{6031,6034,6052,6054}.json`,
with process receipts alongside them. Exact requests, isolated fixtures and
the before-source copy are in
`local-tmp/scratch/combat-atlas-root-2026-11-10/`.

This is a measured rendering improvement, not responsive-combat acceptance.
Viewport culling still costs 98–104ms per frame; original simulation cost and
broader scenes remain separate work. Native wrappers keep their 512MiB heap,
8MiB semi-space, 8GiB data and 300-second process ceilings. Host driver and
MIME-cache warnings remain separate from game diagnostics; Wine, audio and GPU
parity are not established.

## Culling allocation and player artwork readiness, 2026-11-10

The next increment retains culling ownership records while marking membership
in the current traversal directly. It avoids a second weak set, redundant weak
dereferences and a temporary transform array. The frame marker records only
display-tree visitation; eligibility is still checked afresh before geometry
reads and again after them. Detachment, root replacement and failure restore
the original flags, including a caller's pre-existing independent culling.

Three optimization hypotheses were tested. Deferring the first eligibility
check was rejected: an unknown render callback may repair its geometry before
Pixi draws it, so culling must fall back before reading custom effects. A new
regression fails that candidate and passes both the frozen original and retained
implementation. The accepted code keeps both eligibility boundaries and only
the allocation reductions.

The isolated benchmark uses 16,384 owned floor Sprite instances, actual Pixi
transforms/bounds, four camera positions/zooms, two warm-up frames and eight
measured frames per phase. Three fresh baseline processes average 24.7–26.2ms;
two corrected-candidate processes average 19.4–20.1ms, about a 22% improvement
between their combined means. The entire culling-flag vector matches in every
camera phase. This benchmark grants no Source authority and does not draw GPU
pixels; the separate WebGL gate verifies whole-frame output and picking.

The first culling-only native run passes. Its repeat exposes a separate cold
artwork fault: the server reaches Attack frame7 while the client is still
acquiring its last two directions. It has no game error, but fails the existing
15-second visual observation. That incomplete run is not a successful timing
sample, and the observation window was not extended.

Startup now queries the owner's private combat view before starting the render
loop. For the supported Source player profile, it materializes Default Stand,
Attack and AttackLow serially through the ordinary Sprite loader. It requires
all eight directions and consistent frame counts, checks the actual player
allocation, world/manager/map/session/epoch and selected visual throughout
acquisition, and disposes the temporary sprite on success or failure. The shown
sprite and authoritative state stay untouched. The view selects an asset
profile only: ordinary private views are refreshed after startup and still
authorize every attack. No additional loading concurrency or simulation pause
is introduced.

| Complete native run   | Mean culling | Mean draw | Button sequence | Peak child RSS |
| --------------------- | -----------: | --------: | --------------: | -------------: |
| Prior baseline6052    |      103.9ms |   137.2ms |        156.999s |      680456KiB |
| Prior baseline6054    |       98.4ms |   130.0ms |        148.989s |      736868KiB |
| Culling-only6088      |       83.2ms |   116.8ms |        139.871s |      682904KiB |
| Culling + artwork6100 |       83.9ms |   115.8ms |        121.937s |      736876KiB |
| Final repeat6101      |       84.7ms |   117.2ms |        119.570s |      677936KiB |

The two final runs average about 17% less culling time, 13% less draw time and
21% less complete-sequence time than the two prior baselines. The latter
combines both changes and includes startup, checkpoints and simulation. The
longest measured Sprite change falls from 12.5–12.8s to 0.62–0.63s, with the
actual clip acquisition moved before rendering rather than omitted.

Both final runs use all 17 native inputs and confirm all 16 high/low attack
directions are cached before game readiness. Original frame/texture/direction/
offset placement, cancellation, unchanged resources, server/socket continuity
and Save/Load pass. The natural strikes miss, so these runs add no damage/XP
claim. Zero game errors/failed requests and clean process teardown are recorded.
The final WebGL fixture preserves frame pixels, picking, pan/zoom, overhang and
unknown-callback/filter fallbacks. Fifty-four selected Node passes comprise
six culling lifetime tests, five artwork tests, four native client-action tests,
33 combat-client tests and six socket tests. The full rendered UI suite was
not repeated.

The production build passes all strict TS7 targets, 2,399 retail scripts and
12 owned scripts. Its process takes 102.277s with peak child RSS1301388KiB.
Focused cold full-engine type checks reached their 1GiB data cap; a frozen
pre-warm-up engine snapshot does too. Those failed attempts are compiler-budget
diagnostics, not passes. The full production check uses its unchanged standard
budget; focused runtime tests retain 512MiB heap/8MiB semi-space/1GiB data.
No Node or standard process memory ceiling was raised.

Private evidence: native `6100/6101` and failed `6089` desktop/process receipts,
`player-artwork-production6099`, `player-artwork-final-tests6107–6108`,
`player-artwork-regression6102–6104`, and `culling-pixels6106`, under
`local-data/test-results/2026-11-10-*`. Frozen packets, baseline compiler copy,
exact requests and before-source snapshots are in
`local-tmp/scratch/viewport-culling-root-2026-11-10/`.

General actor/equipment coverage, original approach goals, campaign gameplay
and real-time simulation acceptance remain open. The warmed profile is the
declared no-wear unarmed player; it is not general avatar/equipment streaming.

## Player door callback identity scope, 2026-11-10

The current player workload restores an unchanged fresh rules125 checkpoint at
the original closed door cell (84152,90214), clears its saved jam through the
Source lock owner, requests an original unarmed attack and advances two complete
production async frames with 250 ms inputs. It reaches 18/79/61/11 and then the
independent 70 opening task. Setup, cancellation and teardown are outside the
timing window. Every committed native boundary still yields an event-loop job;
there is no yield inside a transaction. This uses the actual Arcanum map and
declared Source PC/opponent, rather than the earlier Source10 owned placement.

Profile 6293 covers 99.459 s. Raw validation accounts for 23.890 s of self time,
the reference helper for 15.679 s, and GC for 7.358 s. Almost all position ticks in the reference helper
land on native `WeakRef.deref`. Player strike callbacks lacked the synchronous
identity scope already used by native NPC callbacks.

The retained change wraps each player strike callback in that existing scope.
Each genuine private recipe keeps only native-dereferenced object identities
until the synchronous callback returns or throws. Every assertion still reads
fresh descriptors, prototypes, values, flags, collection membership/order and
lifetimes. Nested calls use separate stores, disposal retires its recipe, and
all strong scratch references clear before return or an async yield. No world
state, validation verdict or gameplay permission is cached. Commit checks still
run after callback return. No save or protocol fields change; rules125 remains.

| Unprofiled run              | Wall time |  CPU time | Peak child RSS |
| --------------------------- | --------: | --------: | -------------: |
| Frozen baseline 6296        | 104.139 s | 152.933 s |     693180 KiB |
| Scoped callback 6297        |  89.859 s | 130.114 s |     683364 KiB |
| Frozen baseline repeat 6298 |  99.440 s | 136.640 s |     697988 KiB |
| Scoped callback repeat 6299 |  94.089 s | 143.255 s |     705608 KiB |

Mean wall time falls from 101.790 s to 91.974 s, a 9.6% reduction. Both candidate
runs are below both baselines. CPU and RSS ranges overlap; a consistent CPU
or memory reduction is not established. The profile is excluded from this
comparison. All four diagnostic snapshots of 5,006,672 bytes match byte for byte,
without normalizing IDs. The same frame/goal, LOCATION, door and clock trace,
Source/Ground/References, motion, resources, Script state and RNG are retained.
This is a measured callback-workload improvement, not real-time acceptance.

Seventeen separate focused processes pass 220 cases. They include fresh mutation
rejection after successful assertions, nested scopes, wrong/copied recipes,
native dispatch hooks, disposal and actual collection after return, throw and
async return. The existing approach/door, checkpoint and collision cases also
pass on current source.

Replay 6317 starts at the genuine closed-door checkpoint and completes jam
apply/undo, late-failure rollback, original permission refusal and natural
cleanup, clearing the jam, a new opening/crossing, Cancel, independent 70
retirement and fresh checkpoint restoration in one World. It uses production
250 ms frames and the original kernel's committed micro-boundary helper for the
refusal rollback check. It moves to (84152,90215), with no edited Source positions
or checkpoint JSON, zero game diagnostics and clean teardown. The whole process
takes 195.133 s wall and 279.460 s CPU. Earlier combined diagnostics used 2500 ms
inputs during retry and advanced beyond the first observed crossing; they are
not a direct timing baseline for this holdout. The unchanged two-frame workload
above establishes the performance delta.

The search budget was two variants and seven full scene runs, each capped at
300 s wall/285 s CPU, 512 MiB Node heap/8 MiB semi-space and the standard 8 GiB data
ceiling, with core dumps off. One variant and six scenes were used. Tests and
builds run separately, sequentially, under their existing limits. No original
game data is written. Public distant Attack remains gated; longer routes,
moving targets and general responsive simulation still need work. No desktop
or Wine comparison was rerun for this increment.

Private reports are `2026-11-10-pc-cost-profile6293`, `comparison6299`,
`bench6296` through `bench6299`, `matrix6316` and `holdout6317` under
`local-data/test-results/`. Frozen APIs, requests and the search ledger are in
`local-tmp/scratch/pc-authority-cost-root-2026-11-10/`. To repeat the candidate
with those private fixtures, use a fresh output stem from the repository root:

```sh
node scripts/with-local-tmp.mts prlimit --cpu=285:285 --core=0:0 -- timeout --kill-after=5s 300s env NODE_OPTIONS="--max-old-space-size=512 --max-semi-space-size=8" node local-tmp/scratch/pc-authority-cost-root-2026-11-10/benchmark.cjs local-tmp/scratch/pc-authority-cost-root-2026-11-10/current6295.api.cjs 2026-11-10-pc-cost-fresh
```

Use the frozen `pc-attack-obstacle-root-2026-11-10/current6288.api.cjs` for the
baseline and another fresh stem. The harness refuses to overwrite receipts.

## Paired player planning facts, 2026-11-10

This increment uses the same two complete 250 ms attack/door frames and unchanged
rules125 checkpoint as the preceding measurement. Its frozen baseline already
includes the callback identity scope. It tests two observations in sequence:
first defer an unused movement fact projection, then read the approach's player
and target facts as one retained pair.

The image still captures and reviews the actual current artwork. In particular,
Ghidra's `00427640.c` and `004272E0.c` exports show that both original callbacks
read ART before choosing either the common path byte or fallback rotation.
The change removes an extra complete review for an unused projection when the
common path already supplies direction. The movement query still freshly
checks its actual Source, installed Off state and geometry. Fallback rotation
continues to read the retained artwork fact.

The new host-only `readAuthorityOriginalPcPlanningPair` authenticates the same
private image/World/player/draft tuple before reading either supplied handle.
It performs one complete fresh review and projects both immutable scalar facts
without a provider or yield between them. Each operand retains the existing
active-map and installed-Off checks. It grants no movement, mutation, restore
or validation-cache permission. Separate invocations and commit boundaries
retain their complete reviews.

| Unprofiled run                  | Wall time |  CPU time | Peak child RSS |
| ------------------------------- | --------: | --------: | -------------: |
| Frozen baseline 6321            |  95.245 s | 152.795 s |     692224 KiB |
| Deferred projection 6323        |  92.733 s | 150.025 s |     656476 KiB |
| Deferred and paired 6325        |  85.810 s | 126.417 s |     673204 KiB |
| Frozen baseline repeat 6326     |  91.605 s | 134.543 s |     654300 KiB |
| Deferred and paired repeat 6327 |  87.580 s | 125.993 s |     668352 KiB |

The first variant's single 2.6% result is within baseline variation; no separate
speedup is accepted for it. The retained combined variant reduces mean wall
time from 93.425 s to 86.695 s, or 7.2%, and mean CPU time by 12.2%. Both retained
runs are below both baselines for these metrics. RSS ranges overlap. All five
recorded snapshots of 5,006,672 bytes and their frame/goal, LOCATION, door and
clock traces match exactly, without normalizing IDs. This is the measured
workload's gain; it is not a real-time gameplay benchmark.

Real-data check 6328 verifies the pair is identical to both original scalar
observations. Wrong player/draft and disposed images reject before operand
traps. Applied undo and a later participant failure preserve the exact recorded
Source/Ground/References, motion, resources, Script state and RNG. An actual
owned TypeScript invocation then stages the opponent Off in that same draft;
the next paired read freshly refuses the changed candidate. Preparation rolls
back completely. No Source positions or saved JSON are edited.

Seventeen fresh focused processes pass 221 cases, including the new boundary
test plus the existing approach, collision, checkpoint, mutation, disposal and
collection checks. Full-door attempt 6329 ended without a final runtime receipt;
its exact child signal was not captured, so it is incomplete diagnostic evidence.
Observer replay 6350 completes jam apply/undo, late failure, natural refusal,
clearing the jam, opening/crossing, Cancel, independent animation retirement and
fresh checkpoint restoration in one World, with zero diagnostics and clean
teardown. Its observer records exit 0, no signal, 198.910 s wall, 284.667 s CPU and
677564 KiB peak RSS. The inherited CPU limit remains 285 s and data limit 8 GiB.
That near-limit result does not establish a whole-sequence speedup or robust
real-time performance. The unchanged two-frame comparison establishes the gain.

Two variants and eight original-data scenes exhaust the declared search budget.
Each scene retains 300 s wall/285 s CPU, 512 MiB heap/8 MiB semi-space, standard
8 GiB data and disabled core dumps. No limits or original game data are changed.
World73, Native17, protocol36 and rules125 remain unchanged. Longer routes,
locked/window/Trap branches, moving opponents, live-approach saves and public
distant Attack remain unfinished. No desktop or Wine comparison was rerun.

Private receipts use `2026-11-10-pc-facts-*` under `local-data/test-results/`;
`comparison6327.json` records the exact comparison. Frozen programs, original
source backups, requests and the ledger are in
`local-tmp/scratch/pc-planning-facts-root-2026-11-10/`. With those private fixtures,
repeat the retained workload from the repository root using a fresh stem:

```sh
node scripts/with-local-tmp.mts prlimit --cpu=285:285 --core=0:0 -- timeout --kill-after=5s 300s env NODE_OPTIONS="--max-old-space-size=512 --max-semi-space-size=8" node local-tmp/scratch/pc-authority-cost-root-2026-11-10/benchmark.cjs local-tmp/scratch/pc-planning-facts-root-2026-11-10/current6324.api.cjs 2026-11-10-pc-facts-fresh
```

Use `pc-authority-cost-root-2026-11-10/current6295.api.cjs` and another fresh stem
for the baseline. The harness refuses to overwrite prior receipts.

## Complete-review identity experiment, 2026-11-12

The frozen workload restores the same original-data, public distant-Attack
checkpoint and advances two complete 250 ms frames through
`advanceSimulationAsync`. Setup, restoration, saving and teardown are outside
the timed interval. Each run uses a fresh process and the same 3,420-entity
world. This workload measures approach-frame cost; it does not complete the
32-tile approach or certify real-time gameplay.

The candidate lends native-dereferenced object identities across one complete
synchronous planning-image review, reusing an enclosing native identity scope
when present. It retains fresh descriptor, value, collection, ownership and
lifetime checks. No validation result is cached. The earlier profile motivated
this experiment; it does not establish that the wider scope improves runtime.

| Unprofiled run              | Frame wall time | Frame CPU time | Peak child RSS |
| --------------------------- | --------------: | -------------: | -------------: |
| Frozen baseline 6511        |         9.088 s |       13.414 s |     649512 KiB |
| Candidate 6512              |         9.507 s |       14.191 s |     656956 KiB |
| Frozen baseline repeat 6513 |         9.715 s |       15.556 s |     701836 KiB |
| Candidate repeat 6514       |         9.556 s |       15.212 s |     701084 KiB |

The candidate averages 9.532 s against the baseline's 9.402 s: 1.4% slower wall
time and 1.5% slower CPU time. Variation overlaps. There is no repeatable gain,
so the candidate is rejected. Its three engine/test source files are restored
byte for byte to state490. The retained engine remains at World73, Native18,
protocol37 and rules128.

All four checkpoints contain identical gameplay data after excluding only the
top-level wall-clock `savedAt` field. Actor identities, RNG, game clocks,
scheduler, attachments, motion, resources and goal state are not normalized.
Frame/goal/pose traces also match exactly. Each run reports zero diagnostics,
healthy world checks and clean teardown. These are correctness observations
for the experiment, not a performance acceptance.

One variant and four unprofiled scenes exhaust this experiment's search budget.
The additional holdout is unnecessary after rejection. Every scene retains the
512 MiB Node heap, 8 MiB semi-space, 8 GiB data, 285 s CPU and 300 s wall limits;
no original content or resource limits change. Native frame cost and longer
route acceptance remain unresolved. No new desktop or Wine comparison is made.

Private receipts use `2026-11-12-native-review-cost-*` under
`local-data/test-results/`. `comparison6519.json` records the complete comparison
and `rollback6520.json` records exact source restoration. Frozen APIs, candidate
source, requests and budget are under
`local-tmp/scratch/native-review-cost-root-2026-11-12/`. With the private fixtures
available, repeat from the repository root using a fresh output stem:

```sh
node scripts/with-local-tmp.mts prlimit --cpu=285:285 --core=0:0 -- timeout --kill-after=5s 300s env NODE_OPTIONS="--max-old-space-size=512 --max-semi-space-size=8" node local-tmp/scratch/pc-distant-attack-root-2026-11-12/perf6493.cjs local-tmp/scratch/pc-distant-attack-root-2026-11-12/current6494.api.cjs 2026-11-12-native-review-cost-fresh-baseline
```

For the candidate, use
`local-tmp/scratch/native-review-cost-root-2026-11-12/current6510.api.cjs`
and a different fresh stem. Output files are never overwritten.

## Standalone combat-walk raw-batch experiment, 2026-11-18

A fresh profile follows the standalone Source PC through public combat Walk7,
path-turn53 and movement5 on the original Shrouded Hills map. Genuine generators
remain active. Thirty-eight production async frames of 25 ms complete the
one-tile route, pause/resume, generator registry renewal and arrival restoration.
Setup, checkpoint checks and teardown are outside the movement timing window.

In the 33.682-second sampled window, raw recipe assertions account for about
10.0 seconds inclusive; descriptor/identity reviews and garbage collection are
substantial. The experiment batches adjacent callback-free raw recipe checks
in Ground and runtime references. It shares native descriptor, key and
prototype observations only until the batch returns or throws, retaining the
individual comparisons and excluding typed-array observations.

| Unprofiled run      | Movement wall time | Movement CPU time | Peak process RSS |
| ------------------- | -----------------: | ----------------: | ---------------: |
| Frozen baseline     |           85.545 s |         126.871 s |       782520 KiB |
| Raw-batch candidate |           85.957 s |         125.438 s |       773704 KiB |

This single pair shows no meaningful speedup. The candidate is rejected before
repeat or holdout qualification; the three engine files are restored byte for
byte to commit213cf55. Its six new tests, nine existing raw-data test files and
TS7 engine check pass, but that does not establish a performance benefit. The
candidate test source is preserved with the private experiment, not installed
as a test of functionality the engine no longer contains.

Both runs complete the same numeric route, goal transitions and correctness
checks with zero game diagnostics and clean teardown. The proposed exact
checkpoint gate is not satisfied: the fresh-world harness generates different
Reference namespaces and resulting object IDs in each process. Those identities
are not normalized away, and exact cross-run state equivalence is not claimed.
A future experiment must start from the same checkpoint or supply the same
explicit world namespace before timing; it must still retain deterministic
generator births. A repeat would not rescue this candidate without a clear
speedup and a valid correctness comparison.

One variant and three timed scenes were used (profile, baseline, candidate)
within a two-variant/six-scene budget. A sandbox attempt failed at localhost
socket admission before timing and remains recorded. All jobs retain the
512 MiB Node heap, 8 MiB semi-space, 8 GiB original-data ceiling, 285-second CPU
and 300-second wall limits; focused tests retain the 1 GiB data ceiling. No
original content or limits change. Rules207, world90, PC checkpoint3 and
protocol49 remain. Longer-route responsiveness and rendered/Wine comparisons
remain open.

Private evidence is under `local-data/test-results/2026-11-18-pc-walk-perf-*`;
frozen APIs, rejected source, requests and the search budget are under
`local-tmp/scratch/pc-walk-perf-root-2026-11-18/`.
