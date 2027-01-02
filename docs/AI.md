# Authoritative NPC AI

The [Native equipment and flee path](re/ORIGINAL_NATIVE_EQUIPMENT.md#flee-request-centered-path-and-first-movement)
now commits an immediate reaction during William Radcliffe's melee release: the archer
clears its equipment dirty bits, changes mode/artwork, registers original goal
25, plans through goal 52 and starts actual ART-driven movement in goal 5.
Continuation from its saved moving state also crosses a logical map tile.
Public save/load during movement and after the crossing restores all 18
compared state views.
This verifies flee startup in the retained encounter; completed arrival,
general pursuit, normal full-frame gameplay and client visual/performance
acceptance remain unfinished. Movement membership and collision share one
validated geometry snapshot and pass under the unchanged diagnostic heap cap.

The declared defender owns an independent Attack18 registration and mutable
Attack18/19 payload, separate from its attacker's Payload/Native writer. Native checkpoint image **7** retains its
initialized DATA, five notification records, operand References, shared Core
identity, mutable execution state and selected-event continuation. An unjoined
preparing registration still cannot publish.

A genuine original-data projectile now commits a nonfatal hit on William Radcliffe:
HP **55 -> 47**, fatigue **50 -> 48** and XP pool **160 -> 140**. Its original
Source damage seeds remain unchanged. The defender registers flags **0x41** and
its own event at native clock +5. Its real target-alive callback **429450** runs
and retains the selected event in the control phase.

The impact can interrupt a standing turn while updating the projectile pose.
The Server/World now join the actual sealed defender word receipt with the
projectile's motion tape before one common light/overlay candidate. Every
additional defender mask must match the actual writer tape. Party views are
retired and recaptured around the original Social enrollment and authorized
flag writes; their detached relationships must remain equal.

The private replay uses a paused host and explicit Native transactions, with
the real combat/resource and Utility AI clock ticks. Public save/load preserves
both the committed hit and the selected defender callback. A genuine callback
commit/apply, undo and retry restores all 13 observed state views exactly.
The defender ray, range and same-frame Attack19 replacement now commit and
survive save/load. The private active-goal count is reconciled and reconstructed
from the validated retained frames. Normal full-frame combat remains separate.

Damage45 may belong to the controlled PC or the genuinely enrolled defender.
Its overlay words require the matching World-owned goal, actor, effect and
content; unrelated FX remain refused. The running NPC damage play now survives
apply/undo/retry and public save/load. Its client pixels remain unverified.

Strict TS7 passes. The regression selection covers the added replacement and
existing authority/control cases. Native image 7 rejects
older Native6 images; outer checkpoint 65, protocol 23 and the script module
format remain unchanged. Defender fallback-path, body, movement and weapon
providers, general combat, client visual parity and real-time performance remain
unfinished. The existing protected-executable exports remain the semantic basis;
this increment adds no Wine or Ghidra acceptance.

The declared native defender now has an independent Resource/recovery owner;
it does not borrow a movement/agenda actor. Its original wound is admitted
without inventing a recovery timer. Partial healing through the ScriptApi
service activates Resting, and 1,800 normal idle server frames witness one game
hour of recovery: HP 56 -> 58. Six successive save/load segments preserve the
same timer and both scheduler clocks. The Source asset's damage seed remains
unchanged. Committed weapon injury is now witnessed by the Native7 transaction replay;
subsequent native Fatigue-event dispatch remains unverified. Kernel,
persistence and rollback coverage remain separate from general combat acceptance.

The [native combat decision bridge](NATIVE_COMBAT_AI.md) now connects the shared
Utility/BT library to the actual native attack graph. An explicit module policy
autonomously acquires the controlled player, honors WillKos22 in the same
transaction, and preserves native execution through save/load. Original-data
scenes witness flight, impact and a repeat shot without test-issued attack
requests. It adds no competing movement writer. Original faction discovery,
general pursuit and client visual acceptance remain separate work.

The selected original-data pickup scenario passes through normal server
movement, insertion, Standing and equipment maintenance. Manager-owned
[immutable entity membership](AUTHORITY_ENTITY_REGISTRY.md), adjacent Reference
validation and synchronous identity reuse are implemented. The last accepted
[original-data performance check](re/ORIGINAL_NPC_PICKUP_INSERTION.md#synchronous-route-identity-reuse)
reduces twelve normal frames accepting 600 milliseconds of input from a fresh
172.490-second baseline to 153.450 seconds, an 11.04% reduction. Agenda work
falls from 106.037 to 88.590 seconds. Every Source, property, membership and
lifetime check remains fresh. This is one seeded scenario after explicit
PC/drop setup; responsive gameplay, unseeded and normal-from-boot coverage
remain unfinished. This status is separate from the authored Utility/BT
workshop behavior below.

The [operation-local equipment projection](re/ORIGINAL_NPC_EQUIPMENT.md#operation-local-selection-projection)
is now a default-off experiment. Runtime 544 retains the fully validated legacy
selector unless `OPENARCANUM_EXPERIMENTAL_NPC_EQUIPMENT_PROJECTION=1` is captured
when the server module loads; a live world cannot toggle it. The measured
runtime 539 / test cut 541 experiment passes five Source controls and matched gameplay,
but frame-call time regresses from 153.450 to 278.632 seconds (81.58% slower).
Runtime 544's genuine Source mode pair passes: default effects/late rollback/retry
with zero projection captures, and explicit opt-in with all nine captures. Its
full-scene default run also passes with zero experimental counters and unchanged
inputs: twelve frame calls take **159.052 seconds** against 153.450 seconds for
accepted 530 (**3.65% higher**). The separate continuous phase takes 162.314 versus
156.356 seconds. This single measurement establishes neither improvement nor
equivalence. The large observed experimental regression is removed from the
default; responsive gameplay remains unfinished. The accepted 530 result above
remains the last successful performance improvement. Production build 68
passes with 4,270 unchanged inputs. Native run 14 passes the bounded default-path
healing/active retained-restore visual check with unchanged inputs, actual paused
H6/restored H6, resumed postrender8 and Standing, no application errors and clean
shutdown. These build/native results make no performance, from-boot or Wine
parity claim.

Runtime 547 adds [fully detached merchant Source document copies](re/ORIGINAL_NPC_EQUIPMENT.md#detached-merchant-source-document-copies-at-runtime-547)
from private immutable templates, while retaining both validation passes and all
current Source/provider checks. All 36 Host cases, current engine/test types and
the genuine default Source8152 equipment/late-rollback/retry check pass. Its
current full-scene run also passes with 121,939 native copies within the observed normal-case interval,
zero experimental projection execution and all 32,276 watched inputs unchanged.
Twelve frame calls take **158.130 seconds**, 0.58% below default 544's 159.052 but
3.05% above accepted 530's 153.450. The separate continuous phase takes 161.246
versus 162.314 seconds for 544 and 156.356 for 530. This is accepted as a current
functional measurement only: one pair establishes no overall improvement,
equivalence or responsiveness, and four qualified Build68 product transitions
prevent an isolated clone-causality claim. The codec primitive's 31.69% result
is separate; prior default clone self time is only 1.942 sampled seconds under
Merchant ancestry in the twelve normal frames. Production build 69 now passes
in 125.021 seconds with all 4,270 inputs unchanged, at built source cut 551 /
runtime 547. Native run 15 passes in 52.775 seconds with all 32,018 inputs
unchanged: actual paused H6, retained Save/Load/restored H6, resumed postrender8
and Standing, exact canonical state and clean role shutdown. Root viewed all
three images. Runtime errors and failed requests are zero; the existing Electron
CSP warning remains. Healthy HP30 and kit9 to8 establish animation/restore/use,
not a new HP gain, normal-from-boot, Wine parity, general equipment visual
completeness or performance improvement. Build68/Native14 above remain historical
default544 evidence; this docs-only update does not change Build69's source cut.

The [world-travel delivery](TRAVEL.md) retains one AI service per loaded map.
Inactive-map patrols and reviewed door actions continue on the world clock;
perception and combat require actors on the same actual map. Following a player
across declared map boundaries now retains its world partition and instance identity. Nested NPC-led follower AI and unconscious travel remain open. Current world checkpoints are schema65 /
rules v90, with protocol23; earlier version references below describe preceding deliveries.

The standalone [original NPC healing sequence](HEALTH_RECOVERY.md#active-original-npc-healing-checkpoints)
now supports paused Save/Load during its animation. It restores the native goal,
independent clocks, retained kit identity and consumed effects together. Actual
Source checks cover retained and fresh worlds, including last-charge destruction;
the native Electron check verifies the retained active action through the UI.

A separate [native event10 NPC kernel/world adapter](re/ORIGINAL_GENERATORS.md#bounded-native-npc-ai)
now implements the reviewed peaceful generated-Gaylin branch, with shared draft
RNG, native recurring deadlines and retained snapshot v2. It does not replace
Sogg FOLLOW or the authored Utility/BT policies described here. Strict source and
world guards fault on unsupported physical behavior. Actual-source headless
checks pass natural birth, distant recurrence, pause and retained restoration;
the earlier near-route receipt is partial. [Verification scope](re/ORIGINAL_GENERATORS.md#current-verification-scope)
separates the passed bounded native run from deferred interior visibility.
Only a kernel-classified distant callback with no Heartbeat and unchanged flags
is scheduling-only: its deadline/count still save, but unrelated dialogue stays
current. All near callbacks and births remain mutations. The post-fix headless
receipt matches 341 current source inputs and confirms distant timer progress
leaves both revisions and RNG unchanged. All 94 final focused cases and the strict
production build pass. Linear metadata preflights preserve the guards and reduce
the separately profiled source restore from about 10.6 to 1.7 seconds. The final
native generator/Sogg run passes four restores with exact saved AI/calendar
state, owner/observer privacy and host cleanup. The source atlas attaches with
correct roof occlusion; a visible interior frame, full merchant dialogue/trading
and Wine parity remain open.

The selected native NPC adapter accepts a living controlled NPC's proved
zero-assistance result when its distant player focus is unconscious. Native21
identified the former server halt at player2HP/0FT with a conscious NPC target.
The reviewed4AE120/4AB460/4AE450 branches return zero for both focus-eligibility
results under the retained observer faction0/class4, no-party and source
conditions. At that delivery, direct unconscious PC/NPC candidates, positive protection branches
and real AI faults remained unsupported. Twelve activity cases and45 existing
AI cases pass; the new regression uses a real selected fight and committed
canonical fatigue-zero transition. Native verification after this correction
remains separate.

A subsequent bounded export verifies the decoy-name, concealment and eligibility
delegates against the actual executable. The adapter now also accepts the
selected controlled PC16086 when canonical Resources reports unconsciousness or
death, provided its native/current NAME remains6000, native flags remain0 and
all reviewed reaction, alignment, no-party and no-KOS conditions hold. It proves
both eligibility results lead to no target; it does not equate native fatigue
with the modern Resource ledger. NPC lifecycle restrictions remain unchanged.
The real canonical prototype/component chain is required; its optional Entity
alias may remain absent. A ScriptEngine-owned absence requirement rejects a
WillKos22 hook added later in the same draft, including dialogue preparation,
before any world effects apply. Live hooks are rechecked through publication.
All17 activity cases,21 ScriptDraft cases and98 related AI, activity and
attachment regressions pass. Native gameplay verification remains a separate
gate; the combined error from Native22 did not identify its target/predicate.

The initial AI slice combines Utility selection with small behavior trees.
Utility chooses an eligible intent and target; a tree executes that intent
through server-owned navigation. The owned workshop supplies patrol and
return-to-post behavior. The separate Combat workshop now adds pursuit/strike execution; full retail combat and original campaign AI remain unfinished.

The companion slice adds owner-only Follow, Wait and Patrol orders to the same
patroller. Companion integration passes automated and native Linux checks. It is an authored
pre-owned companion foundation. The separate original Sogg slice below adds
bounded source recruitment; full original follower rules remain unfinished.

Read-only companion refreshes leave Pause available; pending orders retain
their command guards. Replies must belong to the current player, authority,
world, map and script epoch, with mutation-revision checks before and after
publication. A committed conversation completes independently of its
best-effort background refresh, including errors while starting that refresh.
The delivery passes 23 focused client/session cases and all 173 rendered UI
cases across four fresh processes. The official per-process discovery minimum
remains unchanged; this is complete sharded coverage, not a single-process
test-command pass.

The patrol and companion slices passed automated and native Linux validation.
The separate [Perception workshop](../examples/perception-workshop/README.md) now
adds sampled tile vision and last-seen investigation. Its automated tests and
native Linux checks pass for that delivery. The new door-traversal extension
adds an explicit AI packet capability and shared transactional NPC opening;
automated tests and native Linux checks pass. [Architecture research](AI_RESEARCH.md) records the source comparison
and rationale. This document describes the current code contract, rather than
claiming original-game fidelity or a measured server population.

## Defender ray, range and attack transition

The declared defender executes original continuation4294A0/4294F0 and range
admission429960 against maintained Ground order and current Source facts.
Successful range produces control74000013; the same genuine frame now becomes
Attack19, preserving initialized Attack18 DATA and all operand identities.

Original-data replay verifies both the replacement and native damage45 startup
through apply/undo/retry and public save/load. The active effect is restored
against its actual NPC owner. Full retaliation still needs the defender's
body/weapon writers and later lifecycle paths. See
[the checkpoint evidence and limits](re/ORIGINAL_NATIVE_COMBAT_CHECKPOINTS.md#defender-attack-replacement-and-active-damage-restoration).

## Apprentice training: implementation and pending Source acceptance

The production Source conversation host now joins the apprentice basic-skill
service to the actual Campaign and Gold owners. Gaylin's unchanged `T:10`
responses select Heal and return to dialogue line 82. The adapter preserves the
native tier-1 eligibility probe and reset, effective-skill threshold of 1,
reaction-adjusted base fee of 100, fresh PC-only funds check, payment and final
tier-1 write in the same script draft. It uses the retained generated Gaylin's
current copied Dialog9 binding. This does not admit the hidden initial seed as
a fixed trainer, implement a Healing action, or establish Expert/Master services.

`rules/OriginalDialogueServiceContent.json` captures the declared hash of the
original `mes/skill.mes` bytes. The private loader validates that hash and all
12 basic labels; key 10 is exactly `Heal`. Native initializer `004C5BD0`
and getter `004C62B0` establish the filename/key-to-label binding, recorded in
the [primary evidence](../local-data/research/2026-10-25-apprentice-training/skill-labels-primary-attempt1/report.json).
The private training stage adds only that descriptor and retained MES file to
its unchanged parent data.

Owner-only character responses now include optional
`skills.basicTraining`, read freshly from Campaign's twelve packed training
tiers. The [Character panel](CHARACTER_SKILLS.md#private-training-tier-display)
shows these tiers independently of invested ranks. No second persistent ledger,
public world field or skill-use button is added. Reply/load revision checks and
unchanged-tier checks on Character Point purchases remain in force.

The earlier 58 service/content/client checks pass. The motion correction also
passes 18 owner cases and 35 composed SourceWorld cases; 24 desktop-host cases
and current engine/test type checks pass. The production build passes with the
new motion and desktop changes and all 2,399 converted scripts. That delivery used
checkpoint schema61 / rules v84, with protocol19.

### Experimental desktop entry

After a current production build, the existing Electron entry can select the
private training data and the same explicit Source movement/Agenda composition:

```sh
env -u OPENARCANUM_MODULE \
  OPENARCANUM_DATA_PATH="$PWD/local-data/workshops/source-npc-training-attempt1/data" \
  OPENARCANUM_DEVELOPMENT_MAP=Arcanum1-024-fixed \
  npm run start:built -- --source-pc-walk --source-npc-agenda
```

Choose **Start local map**, then use the ordinary Character, Door and Talk
controls. The Agenda flag requires the selected PC Walk profile and forwards
only the fixed Source Motion/Run/Agenda tuple through private host IPC; default
startup is unchanged. The captured descriptor enables the apprentice service,
not a test-selection environment flag. This command is not rendered gameplay
acceptance or a responsiveness claim.

The original-data run now opens the real entrance after 127 normal movement
frames, reaches Gaylin, and verifies decline, insufficient funds, late-fault
rollback and successful retry. The paid Apprentice Heal reply grants tier 1,
charges the reaction-adjusted fee of 134 gold, and creates the NPC's real Gold
pile: the player retains 266 and Gaylin holds 134. A repeated training request
leaves the earned state unchanged.

That run reached its 1,205-second test deadline before witnessing the next NPC
AI callback or retained/fresh public SaveLoad. It remained below the memory
guard; all 27,417 staged files and eight protected saves passed an independent
post-run integrity check. This is partial original-data behavior evidence,
not a full test pass or acceptable interactive performance. The next work is
reducing repeated world checks in native route queries before repeating the
remaining lifecycle checks. The coordinated
[v9 movement repair](re/ORIGINAL_PLAYER_MOVEMENT.md#state-and-transactions)
preserves the actual native offsets rather than altering the animation clips.

Native Route reads now group the verified allocation, lease and pose prefix,
with fresh complete checks at entry and exit. Unknown providers keep their
original checks. All 75 selected ordering, lifetime, failure and rollback
regressions pass. A separate real-data probe preserved the same NPC, returned
handle order, staged files and protected saves; its five warm queries had a
median of about 85 ms versus 91 ms with the pinned earlier engine. This small
populated-tile measurement does not establish frame-rate or full lifecycle
performance.

A separate profile of two normal movement frames after public Door Use found
that movement commits dominate the sampled time. Source-light population
checks account for about 39% of weighted samples, and full Ground validation
for about 31%. No Route-query samples appeared in this interval; path planning
occurred before profiling began. The next work targets these repeated world
checks. At that profiling point, the post-payment AI and retained/fresh
SaveLoad checks remained open.

A subsequent duplicate-allocation reuse trial reached the real Editor-backed
world, but its admission checks outweighed the saved reads: the two measured
frames took about 29.7 seconds versus 14.4 seconds in the earlier diagnostic.
The trial was removed. These separate runs identify a regression, not a paired
performance benchmark; production retains the earlier implementation.

Published Source animation-word invalidation now stages a mask intent after
checking the real world, draft, target and canonical render allocation. The
common finalizer retains the complete population review before installation;
preflight, application and publication retain their independent reviews.
Unrelated validation therefore occurs at finalization, and a temporary defect
repaired before that boundary need not fail during staging. Standalone owned
lights retain their earlier staging behavior. Equal-word invalidations still
join the transaction and clear the native mask.

In the same two-frame diagnostic, sampled time under mask staging fell from
about 719 ms to 12 ms. Total frame wall time was 13.8 seconds versus the earlier
14.4 seconds, with the same clocks and positions. This modest separate-run
observation does not establish interactive responsiveness; full Light and
Ground reviews remain the main measured costs. All 21 selected Source-frame
and legacy light regressions pass, including rollback and retry.

### Copied Gold recipient checkpoint correction — 26 October 2026

[Source6](../local-data/test-results/2026-10-25-training/attempt1/source-training6.json)
completed the public entrance, Talk and paid T:10 path, late-fault undo/retry,
tier 1, PC/NPC balances of 266/134 and actual AI callbacks 61→62. Public Save
succeeded; retained Load returned CHECKPOINT_INVALID. Its terminal code 1
remains a failed full scenario.

An empty Container restore creates a new owners Map while forwarding the NPC
generated token. Gold had passed that composite to the NPC review, which
correctly rejected the changed Map. Gold now receives the genuine NPC universe
separately for recipient lineage and subsequent currency reviews. It requires
the same generated token and exact selected OwnerRecord in both universes.
Inventory/Container validation keeps the composite; NPC lifetime and lineage
guards remain intact.

A Gold-only diagnostic reproduced the refusal before training or AI. The
[fixed replay](../local-data/test-results/2026-10-26-checkpoint-diagnostic/attempt1/gold-recipient-restore-replay1.json)
publicly loads those exact saved bytes in a fresh world, advances actual AI
0→1, then passes another public Save/Load with the Gold cache and 266/134 balances.

The [combined state diagnostic](../local-data/test-results/2026-10-26-checkpoint-diagnostic/attempt1/source-generated-trained-gold-checkpoint3.json)
passes on rules v85 in 112.398 seconds, TAP 1/1, without a watchdog trigger. It uses public
Heal CP purchase and full-wallet drop/pickup, then genuine same-draft Gold
payment and Social training. Retained public loads before and after actual AI
0→1, and a fresh public load of the exact last saved bytes, preserve the purchased
Heal point, tier 1, 266/134 balances, both born Gold caches, the original wallet
tombstone and seven copied children plus the NPC's Gold tail. Both independently
booted servers also verify the PC's `original-pc64` resource enrollment. The Gold
fix also passed its
[54 focused regressions](../local-data/test-results/2026-10-26-checkpoint-diagnostic/attempt1/gold-recipient-fifty-four1.json),
including restore rollback/retry and invalid-context refusals.

The combined fee/training calls use genuine owner APIs. A complete repeat of
the public T:10 approach/menu scene with retained/fresh SaveLoad remains open.
These results establish no native GUI or interactive-performance acceptance.

## Original Sogg follower slice

The private [original social module](re/ORIGINAL_SOCIAL.md) connects source SCR
1644, override2102 and original DLG replies to admission and AI. CH8 refuses;
a normal Character Point purchase to CH9 enables the source `JO` reply.
The retained NPC uses the explicit `original-follow-v1` policy. Wait, Unwait,
dismissal and rejoining stage membership and AI changes in one script transaction.
Direct companion orders cannot bypass it.

[Original follower movement and orders](re/ORIGINAL_FOLLOWERS.md) documents
Follow acquisition4/7, captured Near2/5, explicit Spread Out/Stay Close scheduling,
typed original edge traversal and native ART frame/offset motion. Source Walk
and Run use recovered clip deltas and reviewed ordinary speed cadence. The
client renders announced source frames; authored NPCs retain their existing
interpolated segments. Conversation suspension and player-route priority are
explicit modern engine policies.

Source followers use AI state6 under schema25/rules v32 and protocol7. The
world wrapper remains2; ordinary authored profiles retain state4 and the earlier
explicit hybrid follower policy retains5. Checkpoints include pending orders,
accepted child paths, native frame deadlines, offsets and tile-crossed phases.
The social ledger separately retains the spread flag, party and reaction memory.

Direct-PC followers travel through exits and source teleports with safe connected
arrivals. Waiting and dismissed migrants stay on their current maps and restore
in fresh hosts. Placement, sector membership and rollback remain atomic;
[travel](TRAVEL.md) records the source evidence and modern transfer policies.
Other recruitment profiles, nested-party AI, unconscious travel, follower combat,
barter, NPC sheets and full campaign AI remain unfinished. Static executable and
source-motion checks do not establish Wine behavior or timing parity.

## Ownership and decision flow

[AuthorityAi](../@openarcanum/agate/src/server/authority/AuthorityAi.ts) owns one
brain per explicitly opted-in NPC. The normal headless authority advances it
after player movement and script scheduling. The client renders committed NPC
positions and interpolated movement segments; it does not choose actions.
Historical ECS AI and combat demonstrations remain disabled.

Each brain keeps a stable object ID, committed tile, waypoint index, selected
intent/target, tree memory, next thinking deadline, navigation cooldown, active
movement segment and fault state. Perception profiles also retain their next
sample deadline, current visibility, last sighting and consumed generation. Shared definitions describe behavior; mutable
progress belongs to that NPC in that world. It is not stored in module-wide
script globals or process-global random state.

The base patrol selector considers return-to-post, patrol and idle. Eligibility is
separate from score: return-to-post applies outside the Manhattan-distance leash
and continues until home is reached; patrol applies within the leash when not
returning; idle remains available during navigation cooldown. The initial owned
profile uses fixed priorities. The generic kernel also supports named weighted
considerations and normalized scores for future behaviors.
Companion Follow and Wait orders constrain execution alongside this patrol
routine; they do not compete as ordinary low-priority patrol preferences.

## Typed kernel

The reusable source API is in
[`shared/ai`](../@openarcanum/agate/src/shared/ai/index.ts). These are internal
typed engine APIs, not a complete external-mod loading contract.

| API                                                   | Contract                                                                                                                                                                                                                                                              |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `evaluateUtility(candidates, facts)`                  | Evaluates named eligibility gates before scoring. Eligible consideration scores lie in `[0, 1]`; positive weights produce a normalized weighted arithmetic mean. Invalid IDs, weights or scores reject. Callbacks must remain pure.                                   |
| `selectUtility(evaluations, previous, nowMs, policy)` | Selects the highest eligible score, using candidate input order for stable ties. It retains a still-eligible selection during minimum commitment or until a challenger exceeds the switching margin. Losing eligibility bypasses retention.                           |
| `compileBehaviorTree(root)`                           | Validates stable unique node IDs and bounded tree structure. Supports sequence, selector, condition, wait and action nodes.                                                                                                                                           |
| `createTreeMemory()`                                  | Creates versioned execution memory without definition callbacks. Each NPC owns its own memory.                                                                                                                                                                        |
| `tickBehaviorTree(tree, memory, context, options)`    | Executes against explicit `nowMs`, facts and a host. Actions return `running`, `success` or `failure`. Sequences/selectors remember their active child rather than restarting earlier children on each update. A node budget yields `running` and reports exhaustion. |
| `abortBehaviorTree(tree, memory, context, reason)`    | Clears active execution memory and calls active action abort hooks for cleanup.                                                                                                                                                                                       |
| `validateTreeMemory` / `validateUtilitySelection`     | Validate detached saved progress against current node/intent identities and simulation time. Action state must be bounded plain JSON, without closures, object instances or ECS references.                                                                           |

Current NPC trees are deliberately small. Return-to-post is one movement action.
Patrol tries a remembered sequence of move then wait, with a retry wait as the
selector fallback. Idle waits until another reconsideration. The authority uses
a 32-node execution budget per NPC tick. Budgeting navigation and sensing at
larger populations remains separate work.

## Authored profile schema

`rules/AiProfiles.json` is optional when no NPC opts into it. Its version-1
catalog has exact keys `format`, `version` and `profiles`. Each profile binds one
object source path to one namespaced profile ID. The NPC instance must declare a
matching `Npc.aiProfile`; an unbound opt-in or missing catalog rejects loading.
Original numeric `Npc.aiData` packet references do not implicitly enable AI.

The workshop's owned profile is:

```json
{
  "format": "openarcanum-ai-profiles",
  "version": 1,
  "profiles": [
    {
      "id": "workshop:patroller",
      "objectId": "Inventory workshop/Sector/0/0/Npc/owned-workshop-patroller.json",
      "home": [12, 10],
      "waypoints": [[11, 10], [11, 9], [12, 9], [12, 10]],
      "stepGameMs": 4000,
      "waypointWaitGameMs": 8000,
      "thinkGameMs": 2000,
      "leash": 3,
      "switchMargin": 0.15,
      "minCommitGameMs": 2000,
      "companion": {
        "ownerId": "0",
        "label": "Workshop patroller",
        "followDistance": 2,
        "commandRange": 32
      }
    }
  ]
}
```

| Field                                           | Validation / meaning                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `objectId`                                | Unique profile ID and unique known NPC source path; the instance opt-in must match. IDs use `module:name` with lowercase names.                                                                                                                                                                                                                                                             |
| `home`, `waypoints`                             | Integer tile pairs on present, nonblocked terrain. There are 1–64 waypoints, each within the home leash. Dynamic occupants can still block a valid destination at runtime.                                                                                                                                                                                                                  |
| `waypointArrivalRadius`, `initialWaypointIndex` | Optional integer radius in `[0, 3]` (Chebyshev), default 0, and initial route index, default 0. Exact authored routes keep their prior behavior. Nonzero-radius routes may have a blocked exact goal but require a present reachable approach tile within the home leash.                                                                                                                   |
| `stepGameMs`                                    | Integer game milliseconds per tile, 80–600,000, divisible by 8.                                                                                                                                                                                                                                                                                                                             |
| `waypointWaitGameMs`, `minCommitGameMs`         | Integer game milliseconds in `[0, 600000]`.                                                                                                                                                                                                                                                                                                                                                 |
| `thinkGameMs`                                   | Integer game milliseconds in `[80, 600000]` between ordinary reconsiderations/retries.                                                                                                                                                                                                                                                                                                      |
| `leash`                                         | Manhattan tile distance in `[1, 32]`. Initial placement may be outside the leash but must be within 32 tiles of home.                                                                                                                                                                                                                                                                       |
| `switchMargin`                                  | Finite score difference in `[0, 1]` required to replace a still-eligible intention after its commitment period.                                                                                                                                                                                                                                                                             |
| `perception`                                    | Optional owned sensing declaration with exact keys `targetIds`, `range`, `senseGameMs`, `lastSeenGameMs` and `investigateWaitGameMs`; see the policy below.                                                                                                                                                                                                                                 |
| `companion`                                     | Optional authored ownership/control declaration with exact keys `ownerId`, `label`, `followDistance` and `commandRange`. The owner must be a registered server actor; labels are nonempty and at most 80 characters; spacing is an integer in `[1, 3]` and command range in `[1, 32]`. The workshop binds actor `0`, spacing 2 and command range 32. Ordinary patrol-only profiles omit it. |

The catalog currently permits at most 128 profiles. This is an input bound,
not a tested concurrent-NPC capacity. Profile JSON participates in authoritative
content identity. Behavior definitions live in checked engine TS; changing
simulation semantics requires a corresponding rules/content-version decision.

## Clock, movement and cancellation

AI consumes the same logical game clock as
[ScriptEngine](SCRIPTING.md). It advances at 8× elapsed monotonic time with a
250 ms elapsed cap, and freezes during local pause and checkpoint IO. There is
no offline catch-up. The profile's 4,000 game ms tile duration is therefore
nominally 500 real ms; its 8,000 game ms waypoint wait is nominally one real
second. The player movement clock remains a separate development rule. The
optional [source module calendar](re/ORIGINAL_GENERATORS.md#saved-module-calendar)
now follows this same saved game clock; the authored AI profile does not thereby
gain original speeds, fatigue costs, sleep agendas or rest.

Navigation reserves its next destination tile, validates collision again before
arrival and respects another NPC's reservation and the player's next movement
tile. Diagonal steps also check both adjacent orthogonal tiles. Agents are
processed in stable source-path order, with at most one committed tile per NPC
per tick. This avoids catching up through newly occupied space; it is not a
complete crowd, fairness or cooperative-pathfinding algorithm.

NPC tile-bucket and location writes are preflighted and applied together. Task
work first updates a detached working brain; a task fault discards that work,
releases its reservation and stops that NPC with a diagnostic. Navigation
failure enters a bounded retry/cooldown path. Cancellation runs action cleanup
and removes pending movement rather than retaining an invisible reservation.

An NPC cannot continue while Off, DontDraw, Destroyed, inventory-owned, faulted, outside
the current map or actively owned by the current conversation. These authority
gates cancel its current tree and segment. A later permitted tick can reconsider
nonfaulted behavior. Pool reuse clears instance-only `aiProfile` declarations,
so a previous occupant cannot opt another NPC into autonomy.

## Owned companion orders

The optional `companion` profile block declares a pre-owned relationship;
it does not recruit an NPC. The controlling actor may request a private
`companions` view and issue `companion-order` with the target ID, one of
`follow`, `wait` or `patrol`, and the cached view's `expectedRevision`.
Commands retain protocol 3. The server derives ownership/leader from the
authenticated actor and authored profile; clients cannot supply a different
leader, destination coordinates, a profile or an arbitrary task.

The private view identifies owned companions, their labels/current orders and
per-order availability/reasons. The server rechecks ownership, range, pause,
script permission, Off/Destroyed state and active dialogue before accepting an
order. The workshop's command range is 32 Manhattan tiles. Repeated requests
still obey the ordinary command ID and revision rules. Public observers see NPC
poses rather than leader identity, order details, action capabilities or scores.

An order is distinct from its current Utility intent and tree. `follow` selects
reachable unoccupied goals near the moving owner, using spacing 2 in this
profile; it does not path onto the owner's occupied tile. Current collision,
reservations and blocked-route retries still apply. `wait` immediately cancels
the active task/reservation and anchors the committed tile. `patrol` resumes
the existing home/leash/waypoint routine. The initial order remains patrol.
Script/Off/dialogue gates cancel execution while retaining the order, so a
temporary gate does not silently change a follow order into patrol.

Each follow-step search tries at most eight deterministic spacing goals. A failed
batch advances a saved per-NPC search offset, so retries eventually consider the
remaining goals, including all twelve possibilities at spacing 3. Successful
steps and new orders reset the offset. The offset is validated on restore;
transient goal coordinates are rebuilt from the committed leader position.

Leader and companion references must still match the world's entity manager.
Companions must also retain their bound source path and profile. Removal,
replacement or pool reuse cancels the old task and reservation without writing
to the replacement's coordinates or tile occupancy. Restore rejects stale
instance identities before preparing placement writes.

The ownership declaration participates in content identity. Schema 11 stores
the selected order and wait anchor separately from transient intent, segment
and tree progress; the AI subdocument uses version 4. Restore validates them
against the current profile and world before applying any placement. This
foundation does not implement recruitment, Charisma/alignment checks, leaving,
party membership, equipment/XP sharing, cross-map following or combat commands.

## Owned perception and investigation

[LineOfSight](../@openarcanum/agate/src/shared/ai/LineOfSight.ts) traces a bounded,
conservative center-to-center tile ray. At exact corner crossings it checks both
side tiles, preventing corner leaks. Its opacity provider is independent of
movement blocking. [AuthorityPerception](../@openarcanum/agate/src/server/authority/AuthorityPerception.ts)
treats missing or explicitly opaque terrain as opaque. Active walls occlude;
Off, Destroyed and inventory-owned walls do not. Managed doors use their
server-owned open pose; unknown portals or unsupported open-state artwork fail closed. Actors,
containers and ordinary scenery do not occlude. `NoBlock` does not make a wall
transparent. This is an owned policy, not original `objCanSee` semantics.

An optional `perception` profile contains:

```json
{
  "targetIds": ["0"],
  "range": 8,
  "senseGameMs": 1000,
  "lastSeenGameMs": 96000,
  "investigateWaitGameMs": 16000
}
```

The target list contains 1–8 unique registered actor IDs, in authored evaluation
order. Range is an integer Manhattan distance in `[1, 16]`; sensing intervals
are integer game milliseconds in `[80, 60000]`, memory duration in `[80, 600000]`
and inspection wait in `[0, 600000]`. Enabling this block also requires an
explicit host opacity provider. It grants no client API for selecting targets
or replacing sight results.

Sampling records only the first currently visible eligible target's committed
tile and logical time. A visible sample refreshes its expiry; a changed observed
tile or target advances the sighting identity. Unseen movement cannot rewrite
that remembered position. Investigation is eligible only after a sample loses
sight, while the last sighting remains unconsumed, unexpired and within the home
leash. The small execution tree navigates toward the remembered area and waits
to inspect it. Collision, reservations and retries still apply. A completed
inspection consumes that sighting, preventing an immediate repeated search.
In this owned policy, reacquiring the same target on the same tile retains its
generation, including consumption. A changed observed tile/target or an expired
memory permits a new inspection; repeated same-point alert episodes are not yet modeled.
Reacquisition, target invalidation or expiry interrupts an obsolete search;
a displaced sentinel then returns to its post. Follow and Wait orders retain
priority over this patrol-mode investigation.

The [Perception workshop](../examples/perception-workshop/README.md) supplies
one initially stationary sentinel at `(9, 5)`, a wall/door screen at `x = 6`, and a second
cover screen at `x = 3`. It samples every 1,000 game ms, remembers a sighting for
96,000, and moves/inspects at 16,000. At the 8× clock these are nominally 125 ms,
12 seconds and two seconds respectively. A long blocked-door bypass may outlast
memory, producing a return before the search reaches its target. The sentinel also opts into owner-only companion orders and an authored
packet-0 door capability. Its initial order remains Patrol at home. It has no
guide quest or original script attachment; the Inventory workshop's 135
generated files remain unchanged.

The preceding perception delivery used checkpoint schema **11**, rules
`movement-doors-ownership-attributes-weight-scripts-ai-waypoints-v16`, and AI
subdocument version **4**. Sightings, generations and sensing deadlines share
the saved logical clock. Restore validates target identities, bounded times and
memory against current profiles before applying placement. Diagnostics and saved
AI memory remain server-side; ordinary snapshots expose NPC poses and movement
segments without sightings or remembered target coordinates. Public NPC
replication is still not filtered by sight: this feature is NPC decision input,
not client fog of war or interest management.

This does not implement original Perception/lighting/facing, invisibility,
prowling, hearing, hostility, attack behavior, original script visibility
conditions or campaign AI. Wine/Ghidra comparisons are required before treating
any of those as recreated rules. Automated tests and native Linux checks pass; prior patrol/companion results below remain historical evidence.

## NPC door traversal

The optional `rules/AiPackets.json` catalog projects one reviewed original AI
packet capability. Its exact version-1 keys are `format`, `version` and
`packets`; each entry has only a unique nonnegative int32 `id` and boolean
`canOpenDoors`. At most 4,096 entries are accepted. An instance's numeric
`Npc.aiData` resolves through its loaded prototype/override; an absent catalog,
missing packet or denied capability cannot open a closed door. Original data
calls packet 0 the default, but the authority does not grant its permissions to
unknown IDs. Autonomy requires an explicit authored profile or reviewed dynamic
source-follower binding; a numeric packet alone never opts an NPC in.

The owned sentinel declares `aiData: 0` and uses this authored sample:

```json
{
  "format": "openarcanum-ai-packets",
  "version": 1,
  "packets": [{ "id": 0, "canOpenDoors": true }]
}
```

[AiDoorPath](../@openarcanum/agate/src/server/authority/AiDoorPath.ts) performs a
bounded, read-only path query. A potentially usable closed door is a cardinal
edge, not a removal of actual collision. Planning neither opens it nor runs
scripts. Void, blocked terrain, colocated walls/occupants and diagonals through
closed-door corners remain blocked. The current query bounds its grid at 16,384
cells and a returned route at 128 positions; these are deterministic input/work
limits, not a population benchmark.

[AiDoorActions](../@openarcanum/agate/src/server/authority/AiDoorActions.ts) owns the
actual opening. A nearby eligible NPC rechecks packet permission, door identity,
ordinary unlocked policy, actor state and current occupancy. It prepares
**Unlock attachment 3, then Use attachment 1** in one script transaction.
The triggerer is the acting NPC's stable source ID and the attachee is the door;
Unlock has null extra, Use has the NPC as extra. The invocation retains the NPC
identity instead of impersonating the controlled player. Implicit `ctx.player`
state remains PC-only; NPC hooks can keep instance data in `ctx.attachment`.
Presentation audience follows invocation provenance, separately from an object
anchor in `targetId`, including nested calls and delayed effects. SkipDefault retains permitted
script effects and suppresses opening. A fault rolls back the sequence and
default pose change. Opening is idempotent; another NPC opening first cannot
cause an accidental close. Permitted effects and opening publish through the
ordinary mutation revision, so cached gameplay interactions must refresh.

Every movement intent can use the same door action. A brain saves its pending
door identity/location and intent target separately from movement. It replans
before execution; cancellation, script/Off/dialogue gates and changed goals
clear the pending action. It does not walk through a closed portal or reserve a
movement segment through one. Schema 11 / AI state version 4 validates pending
door work against the saved world before restoration; protocol 3 is unchanged.

The original supplied executable's packet/can-open and attempt-open branches
were checked statically against fixed CE source addresses `0x4AAA60`,
`0x4AEB10` and `0x4AEB70`. The original animation path invokes Use with the same
NPC triggerer/extra identities after Unlock permission. Source:
[AI opening policy](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/ai.c#L3725-L3790)
and [door goal sequence](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/anim.c#L592-L607).
This static comparison is not an original-game runtime parity witness.
Original autonomous-NPC lock bypass, AlwaysLocked/directional access, party
keys/keyrings, jams, magic, damage, windows, animation and automatic closing
remain outside this bounded ordinary unlocked-door slice.

To import the reviewed permission projection privately:

```sh
npm run build:converter
node scripts/import/import-ai-packets.mts
```

The CLI reads `local-data/unpacked_data.zip` / `rules/ai_params.mes`, validates all
17 signed fields through the existing converter and writes only original ID and
D17 permission to ignored `local-data/rules/AiPackets.json`. Its private report
records archive/entry/output hashes. Identical reimports leave the catalog
untouched. When existing output differs, a deterministic separate candidate
preserves edited content for review. `--archive`, `--output` and `--report`
override those paths. The local original sample has 41 packets, of which 39
permit portals; the retail-derived catalog and binary evidence remain private.
The catalog contributes to content identity; other original packet fields are
not executed by this delivery.

The existing Perception workshop now exposes **Workshop sentinel** in
**Companions**, with Follow/Wait/Patrol, spacing 2 and range 32. Follow and
remembered-point investigation can open its ordinary door; Patrol remains the
initial home routine. The module has 99 generated files and the same 35 PNG
sheets. Automated tests and native Linux checks pass.

## Script compatibility boundary

A live original Heartbeat attachment controls permission for default AI.
An enabled hook initially blocks autonomy until a successful invocation returns
`RunDefault`. `SkipDefault` blocks it until a later permitting heartbeat;
an empty or removed slot permits it. Unsupported hooks and script-scheduler
faults fail closed. Saved permission records the ID of the hook that produced
it. Replacing that hook invalidates its previous permission immediately; a
reviewed replacement must return its own `RunDefault`, and an unreviewed
replacement remains inactive.

This is the initial compatibility boundary, not complete event fidelity.
FirstHeartbeat, WillKOS, combat events, authored movement overrides and the
remaining AI-related script operations need their own verified integration.
Original attack/follow/walk/run operations must eventually use authoritative
services rather than bypassing them through direct ECS writes. The existing
Bates guard heartbeat remains a scripting witness; it does not enable retail
patrol, hostility or combat AI.

## Replication, checkpoints and diagnostics

Protocol **3** adds committed opted-in NPC poses and movement segments for
presentation. AI selection, score tables, private memory and faults are available
through the server-side `AuthorityAi.diagnostics()` method, not ordinary public
snapshots. No client command selects a profile, writes an intent or replaces a
tree.

Snapshots retain an ordered `revision` and add `mutationRevision`, an integer
floor no greater than `revision`. NPC pose/interpolation publications advance
the ordered revision without advancing this floor. Ordinary world, inventory,
script and pause mutations advance both. Cached interaction revisions are
accepted within `[mutationRevision, revision]`, so idle NPC motion alone does
not constantly invalidate private inventory or dialogue views. Actions still
recheck their actual range, target, possession and other current preconditions;
this revision window is not permission to use stale gameplay facts.

Current checkpoint schema **26**, rules **v32**, saves NPC positions,
intent/target, waypoint progress, tree memory, movement segments, perception
memory and due times alongside the shared script clock and existing script RNG/timers. The first AI
slice uses stable ties and no random selection; it introduces no separate AI RNG.
Reservations derive from saved movement segments. Restoration checks matching
clock/content, stable identities, current tree definitions, valid progress and
candidate NPC/player occupancy and reservations before applying state.
Older development saves are incompatible.

Pause is a host capability rather than saved AI state. Teardown disposes brains
and the script runtime. Checkpoint loading advances the presentation epoch so
old client events do not revive an earlier session's behavior.

## Owned scenario and limits

The [workshop patroller](../examples/inventory-workshop/README.md) starts at
`(8, 10)`, four Manhattan tiles from its `(12, 10)` home. It first returns to its
post, then visits the four authored waypoints with waits. It has separate teal
Stand/Walk artwork. The ochre guide remains stationary and retains its existing
quest and scripted-door visibility scenario. Only the patroller opts into AI;
retail NPCs remain outside this profile.

Original AI packet conversion now validates 17 signed int32 fields and explicit
0/1 portal permission. Tests compare all 41 locally supplied packets when the
private archive is present. These repairs preserve data; they do not implement
those packets' fleeing, recruitment, reaction or spell behavior. The explicit
D17 projection now supplies only the bounded door capability described above.

Full combat and follower rules, original sight/hearing, stealth, faction/reaction rules,
day/night schedules, multi-map agendas, general mod loading and measured MMO
scalability remain unfinished. Original Wine/Ghidra behavior comparisons are
still needed before claiming parity for any recreated AI rule.

## Verification

The previous October 14 patrol delivery passed **685 Node tests**, **87 native UI tests / 755
assertions**, strict TS7 checks across **468 authored source/declaration files**
plus **2,399 private converted scripts**, and the production build.

Native checks witness return-to-post, animated walking, waypoint waits while the
player is idle, pause, mid-segment save/load, correct tile occupancy, owner/observer
convergence, private AI state and clean session teardown. Existing workshop/Bates
gameplay and original/owned scripting regressions, startup and renderer pixel
checks also pass, with no application errors or failed resource requests.
The renderer reports `glError: 0`. Local evidence and a machine-readable summary
are under ignored `local-data/test-results/2026-10-14-ai/`.

Run the owned module with `npm run start:workshop`. To run the focused native
scenario on a graphical desktop after building:

```sh
node scripts/launch/workshop-launch.cts --smoke-game --smoke-ai --show --game-lifecycle
```

These checks establish the owned behavior and tested Linux desktop boundary;
they do not establish original campaign AI, other platforms or an MMO population.

## Companion verification

The companion delivery passes **712 Node tests**, **90 native UI tests / 773
assertions**, strict TS7 checks across **476 authored source/declaration files**
plus **2,399 private converted scripts**, and the production build. The earlier
counts above describe the preceding patrol slice.

Native controls exercise Follow, Wait during movement, stationary spacing,
moving leaders, pause, schema 9 save/load with restored order and private view,
patrol resumption, observer privacy, collision and teardown. The full owned
workshop/Bates gameplay and scripting regressions also pass with no application
errors or failed resource requests. Renderer pixel checks report `glError: 0`.
Reports and `verification-summary.json` are private under
`local-data/test-results/2026-10-14-companions/`.

After building, run the focused scenario on a graphical desktop with:

```sh
node scripts/launch/workshop-launch.cts --smoke-game --smoke-follow --show --game-lifecycle
```

For normal play, run `npm run start:workshop` and use the **Companions** panel.

## Perception verification

The October 14, 2026 delivery passes **735 Node tests**, **93 native UI cases /
793 assertions**, strict TypeScript 7 checks across **484 authored sources** and
all **2,399 private converted scripts**, and the production build. All 98 owned
Perception files regenerate exactly; all 135 Inventory workshop data files
remain byte-identical.

The production Electron witness uses ordinary door controls and movement. It
checks initial closed-door occlusion, visible acquisition, loss-only movement
toward a remembered point, hidden relocation without a new observation,
pause/save/load with exact retained memory and segment progress, idle expiry,
return to post, collision/occupancy, animation and observer convergence. The
separate wall-only sight test is verified in the real headless content fixture.
Kernel tests additionally cover corner/end-point rays, target ordering, world
isolation, completed inspection/consumption, changed sightings, execution gates,
route cooldown/leash and hostile checkpoint data.

Native companion, patrol, scripted-door, complete Workshop/Bates, desktop
startup/lifecycle and renderer regression checks also pass. Reports record zero
application errors and failed requests; the renderer pixel check reports
`glError: 0`. Private reports, screenshot and `verification-summary.json` are
under `local-data/test-results/2026-10-14-perception/`. These checks establish the
owned policy and listed slices, not original stealth, combat or campaign fidelity.

## NPC door verification

The October 14, 2026 extension passes **766 Node tests**, **94 native UI cases /
804 assertions**, strict TypeScript 7 checks across **492 authored sources** and
**2,399 private converted scripts**, and the production build. Supplemental
component checks verify that pooled NPCs clear packet identities before reuse;
an unconfigured NPC cannot inherit another instance's opening permission.

The production `smoke:npc-doors` witness uses existing Follow/Wait controls and
normal player movement in the same Perception map. It checks autonomous opening
without a new player command, door art/collision before doorway entry, occupied
close rejection, ordinary closing after the NPC clears the tile, paused
checkpoint restoration, a new script epoch, reopening, safe crossing and
observer convergence. The displayed door status follows authoritative changes
without rewriting the stored player action response. The 99 generated module
files reproduce exactly; all 135 Inventory workshop data files remain unchanged.

Focused engine tests verify explicit packet denial and revocation, stale actor
and door identities, pending-task cancellation/retargeting, competing NPCs,
corner blocking, and restoration against saved rather than live actor Off
state. Script tests verify Unlock-before-Use, fresh invocation locals, veto
retention, whole-sequence fault rollback, shared limits, attachment changes,
NPC identities, PC-only state, presentation recipients and idempotent commit/
flush. Restoring completed work cannot replay its hooks.

Native perception, companion, patrol, scripted-door, complete Workshop/Bates,
desktop/lifecycle and renderer regressions pass. Application error and failed
request lists are empty; the pixel check reports `glError: 0`. Reports,
screenshot and `verification-summary.json` are private under
`local-data/test-results/2026-10-14-npc-doors/`. Static original binary evidence
supports the reviewed permission and hook branches; original lock exceptions,
party keys, full animations and campaign parity still need reference witnesses.

## Reviewed original waypoint patrols

`rules/OriginalWaypointProfiles.json` is an optional private opt-in catalog.
The adapter reads the loaded NPC's original waypoint list, current index and
standpoints; it does not rewrite converted assets or assign `Npc.aiProfile`.
An absent catalog activates no original NPCs. A binding names one known NPC,
with modern engine pacing and a bounded home leash:

```json
{
  "format": "openarcanum-original-waypoint-profiles",
  "version": 1,
  "bindings": [
    {
      "id": "example:guard-route",
      "objectId": "Example map/Sector/0/0/Npc/example-guard.json",
      "stepGameMs": 1600,
      "thinkGameMs": 800,
      "leash": 32
    }
  ]
}
```

The first adapter supports actors with both day and night waypoint flags,
matching day/night standpoints and a current-map route. Unsupported schedules,
cross-map travel, invalid indices and conflicting authored bindings reject
loading. Original waypoint order and duplicate points are preserved. `Npc.wait`
is follower wait/disband data and does not become a patrol dwell time.

The supplied executable at `0x4ACBB0` advances the current index once, wrapping,
when `location_dist` is at most three, then moves toward the next point with
that radius. Executable `location_dist` at `0x4B96F0` returns Chebyshev distance.
Radius patrols therefore advance at most once per reconsideration; they do not
skip every nearby or duplicated point in a loop. A single bounded multi-goal
search finds an approach tile inside the radius and home leash, preserving
normal collision, corner and door checks. The saved logical target remains the
original point, independently of the transient approach tile.

The local reviewed catalog binds only Bates guards ending `E505FDB4` and
`E505FDB5`, using their recovered three-point routes and heartbeat `2894`.
The shared `pcBoughtBatesHouse` flag still turns them Off and removes their
heartbeat; hard gates stop movement and release reservations. Route index,
selected target, tree progress and fractional movement use the existing AI
state version 4 / checkpoint schema 11. Rules v16 and loaded catalogs change
content identity and reject previous-rule checkpoints; protocol 3 still
publishes only poses. The 1,600 game-ms step / 800 game-ms reconsideration values
are explicit development pacing, not recovered original speed.

Run `npm run smoke:original-ai` for the native Linux guard scenario with private
local data. Its checks cover idle movement, original walking artwork, tile
occupancy, observer convergence, pause, save/load and continued patrol. Owned
adapter/kernel tests run without retail content; local original integration
checks require the private catalog and compiled scripts. Source/provenance,
original MOB data and executable excerpts stay ignored in `local-data/`. The
785-test Node regression run and 94 UI cases / 804 assertions pass; nine final
focused waypoint cases cover the reviewed checkpoint wait-stage correction.
Strict TS7/production builds and native original/owned patrol, door, perception,
companion, scripting, Workshop/Bates, desktop and renderer checks pass. Native
reports have no application errors or failed requests. All 497 authored TS
sources/declarations and 2,399 private converted scripts compile.

This delivery does not implement combat despite the guards' original hostility
flags, full NPC calendars, sleep/waking, standpoints/bed wandering, cross-map
travel, recruitment or original path/animation/speed parity. Original first-heartbeat
route repositioning is also unfinished; this slice preserves loaded placements
and begins walking after the reviewed heartbeat permits it. The executable
comparison establishes the implemented arrival/index rule; native OpenArcanum
checks do not constitute a Wine behavior comparison.

## Owned combat pursuit and strikes

A profile can opt into `combat: { targetId: "0" }` only when it also declares
that target in its perception profile and the server supplies a combat
capability. Utility gives a visible conscious enemy within the home leash
priority over patrol. A small `fight` sequence approaches an unoccupied cardinal
neighbor and requests a server strike. It waits while an attack is in progress.
The movement placement must commit before the strike service checks range; an
AI working-copy pose cannot authorize damage.

Sight loss cancels pursuit and falls back to the existing timed last-sighting
investigation. The AI never reads an unseen target's current tile to chase it.
Life and script/dialogue gates stop navigation and release reservations. The
combat service rechecks target availability and range at impact. Pending combat
actions and AI tree memory restore together in schema 13 / rules v18. The
authored workshop's hostility is explicit; this does not recreate original
faction attitudes, aggression rules or party combat. See [combat](COMBAT.md).

## Original immediate combat AI

The original Native archer's immediate recipient AI now runs inside the
defender's release transaction, using its existing primary Source view.
Equipment selection, candidate NPC flags, recovery and the defensive-spell
decision preserve original ordering and roll back together on a fault.
Charged items without an AI record are excluded using the original spell
loader's defaults. The verified empty-pool branch dispatches the original flee
request, registers goals 25/52 and moves using the real path and ART deltas.
The saved encounter continues across tiles and stops through the movement
child's original termination/cleanup branch before its planned endpoint.
Public save/load restores the moving and stopped execution state. Successful
arrival, positive spell selection and other action branches still need runtime
verification. A separate controlled disappearing-threat replay now exercises
the failed-path facing/stop callbacks and mode-2 reset. Numeric
tests cover the new flee-stop and selected-slot interruption operations. This
path is separate from the owned Utility/BT combat profile. See
[Native equipment and current limits](re/ORIGINAL_NATIVE_EQUIPMENT.md).

A real melee hit can now interrupt the Native recipient's active run and
replace it with the original flee goal. Cleanup retains the attacker's selected
event and commits the old movement retirement, recipient flags, standing pose,
lighting effects and new flee request together. The timed original-data replay
witnesses the replacement and subsequent ART-driven flee displacement; its
entry and moving public save/load checks restore all 18 compared state views.
This exercises original immediate AI and its existing interpreter, while the
owned Utility/BT profile remains a separate authored-content path. General
combat AI and the remaining unsupported action branches are still incomplete.

The original standalone flee request also works at an unselected server
boundary without changing the NPC's existing reaction mode. A controlled
ScriptEngine scenario turns its threat Off, then reaches the original
failed-path facing/stop callbacks. Mode 2 resets to mode 0, preserves the combat
bit and focus, clears goal 25 through the executing-slot cancellation path,
and sets AI refresh. Pause and public save/load preserve that result and the
threat's physical Off state. The scenario deliberately invokes an existing
retail handler with a copied header on William Radcliffe; it does not change his campaign
attachment or claim to reproduce that campaign encounter. NPC flag writes and
the NULL-triggerer ExitCombat hook are implemented but still need a positive
runtime witness; this actor's NPC active-combat flag is clear.

Original flee movement also checks the real life state of a creature blocking
its next tile. A living or unconscious creature blocks; a corpse is passable.
The controlled original-data replay now stops before the nearby NPC and returns
to idle, fixing a server halt at that query. Its normal frames and public
save/load pass. The collision reads authoritative HP through a separate
reservation; it does not grant another actor's mutation capability. Real
corpse-passage and remaining Portal/Trap actions still need runtime coverage.

Native collision and near-target queries now use the real door permission and
Unlock-script service. The original-data check covers 12 distinct cases from
78 Portals, including windows, jammed and mandatory locks. A controlled binding
of compiled script 1162 verifies both veto and permission after a same-draft
shared flag change, with rollback and public save/load checks. The script's
original campaign attachment is unchanged. This implements the decision layer;
Native opening animation, doorway crossing and speculative path searches with
bound Unlock hooks remain incomplete. See the
[Native door permission evidence and limits](re/ORIGINAL_NATIVE_EQUIPMENT.md#native-door-permission-and-unlock-scripts).

The moving Native NPC can now push original opening goal11 and obey its
compiled Unlock veto, including the ignored-result feedback check, then clean
up movement and return to idle. A controlled original-data approach and saved
continuation verify that behavior at the real door. The numeric interpreter
also models the opening/closing/automatic-close tables and their frame/flag
primitives. Portal-owned authoritative animation state and client replication
are still required before this becomes animated doorway traversal. See
[opening decisions and animation primitives](re/ORIGINAL_NATIVE_EQUIPMENT.md#native-opening-decisions-and-animation-primitives).

### Completed Native Door use and movement cost — 7 November 2026

The preceding paragraph describes the earlier opening-decision foundation.
The current Rules97 server task now has a complete original-world Door-use
witness: the guard approaches from its untouched NPC pose, stops beside the
Door, opens it, waits, closes it and retires both tasks. Thirteen public
checkpoint roundtrips preserve nineteen state views across six fresh Worlds.
The real player movement handler first clears an authored spawn blocker; no
NPC waypoint or saved-pose edit is used. Admission is still a trusted engine
request, with ordinary player/hybrid-AI admission and crowd yielding unfinished.
See [current Door behavior and limits](re/ORIGINAL_PORTAL_ACTIONS.md#server-npc-approach-and-completed-door-use-2026-11-07-rules97).

A fixed eight-frame movement segment from that genuine saved task took
**19,318 ms** in the unprofiled baseline. Loading, checkpoint operations and
diagnostic snapshot construction are outside this timed segment. An independent
CPU-sampled run took 19,734 ms for the same frames. Garbage collection accounts
for about 23% of its sampled window; `assertAuthorityRawPlanningData` accounts
for about 9% of self samples, with additional work in allocation, Reference and
Ground reviews. These samples locate costs in this declared Native profile;
they do not measure rendered frame rate or the default authored AI path.

Two allocation-focused trials used the same checkpoint, eight async frames,
process limits and nineteen-view save/load gate:

| Implementation                                           | Measured frame time | Checked state                      | Decision |
| -------------------------------------------------------- | ------------------: | ---------------------------------- | -------- |
| Accepted literal API3198 baseline                        |           19,318 ms | Baseline                           | Retained |
| Bound native validation calls instead of argument arrays |           20,026 ms | All nineteen final views identical | Rejected |
| Reused validated frozen flag-name declarations           |           19,886 ms | All nineteen final views identical | Rejected |

Each trial has one unprofiled measurement; neither demonstrates an improvement.
Both runtime edits were removed, and all 720 accepted literal runtime input
hashes match API3198 again. No speedup or interactive-performance acceptance is
claimed. A larger change to repeated whole-world reviews needs its own design
and correctness evidence; these results do not justify skipping those reviews.

Three added owned regressions check shared frozen declaration isolation, fresh
mutable declarations despite a replaced public frozen predicate, and refusal
of frozen duplicate/getter/Proxy inputs before reading flags. The ten comparison
and three execution/lifetime cases pass in fresh processes under the existing
512 MiB heap, 8 MiB semi-space and 1 GiB focused data cap. Strict TS7 checks pass.
Runtime sources are unchanged, so the preceding engine build and complete
Door witness remain the applicable runtime evidence.

Private evidence is retained under
`local-tmp/scratch/npc-native-frame-cost-root-2026-11-07/` and
`local-data/test-results/2026-11-07-npc-native-frame-*`. Profile3203 is diagnostic;
baseline3204, rejected trials3207/3211 and QA3212 have separate guarded receipts.
The prepared larger QA3210 runner was not executed and is not a verification
claim. No transformed executable, forced GC or source instrumentation is used
in the movement measurements; explicit GC is limited to the owned lifetime test.

### Immutable NPC Source membership snapshots — 7 November 2026

NPC birth Source scopes previously rebuilt complete registry pair arrays on
each membership check, including negative queries. They now retain an exact
[immutable membership snapshot](../@openarcanum/agate/src/server/authority/SourceMembershipSnapshot.ts)
when the defining registry supplies a genuine owned generation. The proof
joins that exact registry and the originally captured frozen pairs. It keeps
only a weak registry reference and grants no Source, allocation lifetime,
value-field or transaction approval.

Ordinary mutable registries still take the original full comparison. Copied
snapshots and equal foreign generations cannot borrow the proof. Oversized
registries retain the existing 100,000-entry fenced-reader path, and NaN pairs
retain the original strict-equality comparison. Source projections, graph and
lineage callbacks, owner partitions, scope revocation and disposal remain live
checks. An owned fixture now enables the real Manager registry mode, completes
a genuine birth and tests these joins, rather than substituting a DTO.

The fixed eight-frame design comparison was repeated:

| Run         | Literal baseline | Membership-snapshot candidate |
| ----------- | ---------------: | ----------------------------: |
| First pair  |        19,501 ms |                     18,951 ms |
| Repeat pair |        19,816 ms |                     19,586 ms |

The paired means are 19,659 and 19,268 ms, about 2% apart. The final code also
preserves the entry-count and strict-equality edge cases found in review; its
eight-frame prefix in the full Door holdout takes 19,548 ms. These small-run
timings are variable and establish no substantial overall frame-speed gain.
The retained change removes repeated registry expansion for immutable inputs;
interactive Native performance remains unfinished.

All nineteen final public views match across the four paired measurements.
The final-code holdout continues the genuine moving Use38 checkpoint, opens the
Door from the correct adjacent tile, reaches wait72 and close71, and completes
twelve settled frames. Its three public checkpoint roundtrips are exact, and
its nineteen final views also match the earlier accepted full3198 phase5.
There are no reported runtime diagnostics and teardown is clean. No source
transforms, forced GC, NPC waypoint or saved-pose edit is used in this holdout.

All 143 selected tests pass: seven snapshot cases, thirteen Raw/lifetime cases,
forty-six birth cases in separate processes and seventy-seven related
planning/Use/MoveNear/authority cases. Eight cases are new. TS7 strictly checks
the engine and new tests; the legacy birth test file also compiles under its
existing test configuration. Declaration emission and the production engine
build pass. An obsolete Rules95 expectation in the birth checkpoint test was
updated to the already-existing Rules97; it caused the preserved first QA
failure. Final QA3229 is a complete pass with zero skips.

Runtime sources are now indexed by literal API3228 with 721 inputs. Rules97,
Native9, checkpoint67 and protocol24 remain unchanged because membership
validation preserves gameplay state and saved layouts. No retail-script
compiler invocation or modification is involved. Private baselines, source
copies, guarded timings, QA and the full Door holdout are under
`local-tmp/scratch/npc-native-source-scope-root-2026-11-07/` and
`local-data/test-results/2026-11-07-npc-native-source-scope-*`.

### Scripted Door frame changes alongside NPC tasks — 7 November 2026

Rules98 connects SCR88 `toggleOpenClosed` to the existing instance-owned Door
frame kernel and authoritative script transaction. Executable inspection
confirms an immediate frame toggle rather than NPC Use38 admission. A pending
NPC Use task keeps its payload, deadline and actor pose when a script toggles
the same Door. The original-world run checks that combination through a fresh
checkpoint, in addition to opening, closing, sequential toggles and rollback.
All three public roundtrips preserve nineteen state views exactly, with no
runtime diagnostics. The 62 selected scripting/Portal cases pass.

This adds a concrete script/engine integration without relaxing the repeated
world reviews investigated above. No additional performance improvement or
interactive acceptance is claimed. Container/window script toggles, ordinary
player and hybrid-AI Use admission, active Portal-animation interference and
rendering checks remain unfinished. See
[the operation and evidence](re/ORIGINAL_PORTAL_ACTIONS.md#immediate-scripted-door-toggles-2026-11-07-rules98).

### Queued scripted item-use machinery — 7 November 2026

Rules99 adds the recovered SCR79 operand contract and numeric native goal40
request/table/callback. Its MoveNear8 continuation retains the item, skill and
adjustment. It is separate from Portal Use38 and item-spell casting. The Source
Server still refuses targeted item use, and Native checkpoints explicitly keep
goal40 outside Source admission. The next stage needs genuine registration,
skill effects and saved current lock/jam state with its original timers. See
[the primary findings and open integration](re/ORIGINAL_ITEM_USE.md).
