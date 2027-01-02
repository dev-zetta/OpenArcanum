# Original NPC generators

The authority now composes generator state, real eight-object copies, ownership,
script attachments and a public client roster. Current checkpoints use schema
25 / rules v32; protocol 7 requires `generatedNpcs` on every snapshot. Worlds
without a reviewed source opt-in send empty template and object arrays.

**Status: October 16, 2026. The reviewed opt-in passes bounded native acceptance.** The expanded
private map binds installed VFS metadata separately from the archive-editor MOB
profile. Current-source headless checks pass natural birth, distant AI callbacks, pause and
retained restoration, including the timer/dialogue fix. The later linear
restore-preflight fix passes focused tests, current-source profiling, refreshed
headless checks and the strict production build. Native restoration/privacy checks pass.
Unsupported branches report a fault rather than substitute invented idle or
follower behavior. No visible interior frame, complete merchant
dialogue or playable purchase is claimed.

## Source layers and preserved recipes

`archive-editor-mob-v1` identifies the source object records. Installed DAT/MES/
ART lookup metadata is a separate input layer, with its own captured bytes and
hashes. Binding that layer resolves resources absent from the older unpacked
metadata; it does not make archive MOBs byte-identical to packed runtime records.
The private intake retains the known differences and provenance instead of
silently mixing the profiles or rewriting original records.

The expanded private fixture declares 13 nonzero recipe-owning containers through
`rules/OriginalInventorySources.json`. The loader reparses MOB/PRO bytes and
checks complete inherited facts, runtime Base/Container aliases, list order and
the loaded source registry. Every loaded source container with a nonzero recipe
must be declared. This preserves recipe identities and existing stock only: it
does not execute recipes, refresh stock, unlock containers or authorize transfers.
See [inventory admission and overlays](../INVENTORY_RECOVERY.md#current-source-admission-and-overlays).

## Saved module calendar

The optional `rules/OriginalCalendar.json` binds hashed `rules/gameinit.mes`
source bytes. The reviewed profile requires the actual module's year 1885 and
starting hour 15, rather than using the executable's pre-module 10 a.m. value or
assuming midnight. A generator opt-in requires this calendar.

The calendar follows the existing saved ScriptEngine clock. That clock already
applies the engine's 8× time scale and elapsed cap; calendar advancement adds its
delta once. Pause and checkpoint IO freeze it, and reads never advance time.
The original hour is the millisecond quotient modulo 24; the day predicate is
06:00 inclusive to 18:00 exclusive. NPC standpoint checks at hours 6 and 21 are
separate rules, not a sleep/calendar agenda implementation.

Native DateTime adds unsigned day/millisecond words and normalizes only when the
millisecond word is **strictly greater than 86,400,000**. Exact midnight can retain
that value rather than zero, depending on prior tick boundaries. Checkpoint
schema 26 therefore saves both raw words, content identity and elapsed game time
as `originalCalendar`, or `null` without the opt-in. Restore checks conservation
against the source origin and commits the calendar with scripts and world state.
Pure arithmetic helpers preserve native wrapping; world advancement rejects
overflow instead of losing elapsed time. Broader calendar effects, rest and NPC
agendas remain unfinished.

## Source behavior

`OriginalGenerator` decodes the packed NPC generator field separately from the
shared group's alive counter. Original flags select day/night, off-screen
activation, Spawn All and Ignore Total. Ignore Total bypasses the lifetime limit
and leaves the source total unchanged. The original eight-entry DateTime table
ranges from one game second to 360 game days. Initial NPC scheduling uses the
native nearest-player distance, clamped to 30, with a 250–5,000 game-ms delay.

The current class admits one isolated reviewed group 14 with maximum concurrent
one. It preserves the exact seed tile, without randomized placement. Every due
check reschedules from the current saved game clock, including gated checks and
ordinary duplication failure. The host must supply time of day, disabled state,
the actual source-art rectangle and visibility bounds. A single viewport follows
the original gate; `approved-interest-regions-v1` is an explicit server policy
extending it to all approved observer regions for the multiplayer architecture.
It does not treat a client-supplied rectangle as authoritative.

State belongs to the world instance. Birth identities derive from source/content
identity and sequence; saved state preserves declarations, counters and deadlines.
Checkpoint validation checks those facts, while the host must additionally
verify actual living copies and retained identities. Killed-copy notifications,
multiple seeds sharing a group and randomized placement remain unfinished.

## Copy transaction

`OriginalNpcCopyEcs` stages a real NPC and all seven immediate children using the
actual pooled Manager. It checks complete resolved source documents, exact
component sets, prototype coverage, source identity and loaded tile/sector
geometry before registration. The caller must separately verify the original
catalog, input hashes and supported initialization branch through `reviewSource`.

The copy preserves these native distinctions:

- Dense inventory list order and native equipped/grid locations are separate.
- Children keep their source world coordinates and signed screen offsets.
- Children receive Dynamic; the NPC receives Dynamic and Generated while losing
  Generator, Off and Invulnerable. Day/night standpoints become the birth tile.
- Inventory entries point to copied children and each copied parent points to
  the new NPC. Cached Arrow identity still points to the seed's original Ammo.
- Substitute stock remains shared. Effects, source art and arrays are copied
  without reapplying effects, selecting guessed equipment art or invoking normal
  insertion/equipment hooks. Attachment slots retain code IDs, flags and counters.
- Wading comes from explicit source tile metadata, rather than an assumed flag.

Registration, reciprocal fields, tile buckets and sector registries form one
reversible participant. Publication follows the enclosing transaction; an
observer error after publication cannot make it reversible. Failed attempts
release their object/component pools and reserved IDs. The caller composes AI
scheduling, attachment installation, ownership and generator state before
publishing. `assertApplied` checks this birth transaction; normal later gameplay
needs separate stable-lineage and mutable-state validation.

The converter now retains four Ammo-cache aliases and the NPC's substitute-stock
reference, preserving omitted versus explicit null fields. Census closure checks
resolve their real paths and target types. An Ammo cache can legitimately target
an object outside the copied inventory; conversion does not repair that target.

## Bounded native NPC AI

`OriginalNpcAi` and `AuthorityOriginalNpcAi` implement the reviewed peaceful
Gaylin-copy branch. They remain separate from original Sogg FOLLOW and the
authored Utility/behavior-tree controller. The source path consumes native
event 10 with parameter 0: it skips FirstHeartbeat10 and the additional
0–5,000 scheduling jitter. Heartbeat19 runs with the NPC as both attachee and triggerer;
the controlled player remains its private audience. The default decision and
lifecycle are read after the hook, including its staged Off changes.

When CheckWield/CheckWeapon is set, an eligible callback proves the existing
reviewed armor/bow selection stays unchanged before clearing the corresponding
maintenance bits. The original Arrow cache still targets the seed's Ammo, not
the copied pile. The native getter reads that cached handle directly; it does
not scan the NPC's inventory or repair the cache. This branch does not authorize
new equipment selection, effects, inventory mutation or appearance changes.

The null-waypoint standpoint branch checks distance on **every processed
callback**, including when WaypointsBed is already set. The bed search runs only
on that bit's first clear-to-set transition. At hours 6 and 21, the native
1–1,000 throttle precedes the standpoint check; a failed draw still continues
the later idle/item-search branch. The host proves the reviewed no-movement,
no-bed result; movement, sleeping or waking would require another native policy.

The remaining supported path proves healthy/nonhostile state, no auto-animation
and no overlap requiring PleaseMove. The native 1–100 pickup draw is preserved.
If it selects a search, the host proves no goal can result from the bounded
ground-item search or basic-prototype 3023 container fallback. The native radius
clamps effective Perception minus five to 1–10; the reviewed profile uses 10.
Unknown actors, ground items, beds, goals or effects fault instead of being
silently ignored. Far callbacks use an explicit loaded-region server policy,
prove native priority-four interruption is a no-op and retain their recurrence.
Off or otherwise gated NPCs do not simply lose their scheduled event.

An actual-source Salve test exposed a boundary between this adapter and owned
Utility AI: the nearby neutral source NPC17102 was enrolled in an authored
controller, and controller membership was treated as navigation. Membership
alone is not a native danger state. The retained `004AAB00` reads explicit
fighting/fleeing/surrender flags and focus; ordinary patrol, return or
investigation does not establish those states.

Fresh bounded Ghidra checks close five additional bodies (759 instruction
bytes and 800 bytes of PE-matched windows) for protection, faction, social class
and dead-target focus propagation. `004AE3A0` distinguishes self, leader,
faction/group and guard-origin protection from no protection. The selected
Gaylin-to-player context can prove no protection only with current source,
leader, faction and class facts. `004AE450` returns no target for a living
critter. Positive protection and general combat-assistance delegates remain
separate implementation work.

The owned activity bridge authenticates current AI, combat and canonical
resource state across callbacks and transaction phases. Provider-bearing
reviews run before the world census and source checks; callback-free AI checks
finish the review. Object reuse, restored services and changed observer or
nearby-object state invalidate the observation.
Its interpretation of an owned NPC's player-focused fight is a modern
compatibility projection; it does not write native fighting flags or reproduce
native goal storage. Imported health fields remain immutable source provenance;
mutable health belongs to `AuthorityResources`. The failed source gameplay
attempt is not a completed Salve or native combat witness. Primary evidence:
`local-data/research/original-npc-ai-2026-10-19/`.

Unmanaged runtime births have no loader-time source document. Their negative
activity observation instead retains the genuine registered allocation and
proves the absence of a declared controller. Managed actors retain their
source-document admission checks.

The adapter binds its owned activity services once, after the genuine combat
service has been constructed. The AI registry may still be empty at that point;
it is populated before simulation callbacks begin. A second binding or a
replacement service is rejected. This fixes the early captured-null combat
owner exposed by the source-world conversation approach, while keeping the
activity checks tied to the current world and actor allocations.

Selected coverage comprises 15 backend cases rerun after the retirement fix
and 151 previous checks of unchanged activity-reader, native-adapter, combat,
AI and private-item paths. Full production build15 passes all TS7 checks and
compiles 2,399 retail plus 12 owned scripts. Native Electron potion/storage
regression25 passed against the preceding build14 with clean application logs,
unchanged inputs and stopped server. The source-world Salve run now reaches
real NPC damage and consumption; its late Save and retirement publication error
remain failed evidence. See [item spells](ORIGINAL_ITEM_SPELLS.md#current-verification).

Heartbeat effects, mutable NPC flags, callback count, next deadline and RNG draws
share one revocable ScriptDraft and reversible commit. Deadlines use the saved
game clock and the native distance-based 250–5,000 game-ms interval. The engine's
saved deterministic RNG supplies original draw ranges/order; original RNG stream
parity is not claimed. No second timer or wall-clock catch-up is introduced.

The kernel exposes a read-only `schedulingOnly` classification for verified
private progress. A nearby physical callback additionally requires the source
adapter's explicit proof that every reached Heartbeat19 and WillKos22 binding
is absent in both live and pending state, no hook ran, and NPC flags are
unchanged. The adapter pins those absences through transaction finalization;
a hook that removes itself cannot erase its earlier effects. Generic hosts
without this proof remain conservative.

All assertions, RNG draws, reversible participants, callback counts and native
deadlines still execute and are saved. Private RNG/scheduling progress can
therefore commit without advancing the player-view mutation revision. Bound
hooks, flag changes and births remain mutations. Five new cases verify this
policy, including real ScriptDraft Gold/shared effects and rollback; all 73
selected activity/adapter/kernel regressions pass. A fresh source-world route
then buys the original Healing Salve for 84 gold and purchases one Dexterity
and two Dodge increases while the world runs. Its next destination is solid
scenery, so the wound and Salve sequence remains a separate unfinished check.

`originalGenerators` now uses nested snapshot version 3, retaining each birth's
version-2 AI schedule alongside its active state. NPC flags belong exclusively
to the shared social ledger; AI reads the current staged flags after Heartbeat.
Rewind resets a retained future
copy to its birth AI/flag baseline and hides it. Rebirth reuses the same objects
with the new branch's birth time and first deadline. Fresh-host restore validates
these states against the same ownership/script registry and schema 26 calendar.
AI state, inventory, caches and script bindings remain absent from the public
generated-NPC roster.

The host additionally checks the pristine reviewed NPC/item projection, allowing
only explicitly modeled flag/Off changes. Current race, gender, statistics,
effects, cache handles, standpoints and geometry cannot drift into an assumed
source profile. Query guards capture positive and negative world facts, ordered
registry identities, relevant physical/lifecycle/navigation/party state and
staged Off outcomes. Late insertion or movement invalidates preparation; guards
after preparation do not reuse the revoked ScriptDraft. The verification scope
below distinguishes current headless/bounded native checks from the earlier
partial near route and deferred interior visibility.

## Flag comparison and replay after an earlier save

Source and copied-ECS admission compare string arrays in `flags` fields as
native bit sets. `CheckWield` may be cleared by AI and restored by loading an
earlier world. Re-adding it changes JavaScript Set insertion order without
changing the native flag word. That difference must not reject the retained
copy as superseded. Source content identities and the actual flag containers
stay unchanged; no flags are sorted or rewritten to make validation succeed.

`OriginalFlagNames.ts` supplies membership comparison to both ordinary and
supplier-fenced matchers in `OriginalNpcCopyEcs.ts` and `OriginalSourceEntity.ts`.
Missing, added, renamed and duplicate projected names still reject. Non-string
arrays retain ordered comparison. Inventory, effects, waypoints and attachment
counters keep their original ordering requirements. Actual source/allocation
identity, component capability checks and fresh callback fences still apply.
Equality of names supplies no Source grant or mutation permission.

An original-data replay loads a later world, restores a save made before its
first generated NPC birth, retains the eight future NPC/item identities as
inactive history, and resumes. The same eight allocations reactivate, the real
first native AI callback runs, and a second public save/load preserves the
joined state. A fresh server also loads that replayed checkpoint and continues
idle execution. Native11/world69 remain unchanged. The ordered Ground snapshot
and genuine Reference/actor identities remain exact; successful restoration
may rebuild the private handle-index insertion order. Failed-transaction undo
still requires the original private storage state.

Focused owned tests reproduce reordered flags across source/copy admission,
reject changed bits and duplicate projections, preserve ordered data, and prove
that a callback cannot mutate a held operand and rely on a later repair provider.
The replay fixes the flag-order failure found during blood persistence work. It
does not certify arbitrary modified retained construction, every generator,
corpse inventory handling or complete campaign AI.

## Earlier generated-social verification

The generated-social delivery used schema 25 / rules calendar-social-v31.
Current campaign checkpoints use schema 26 / rules calendar-social-campaign-v32.
Owned checks cover additive registration, exact seed/Sogg preservation, copied
Dialog9 Talk/Close, same/fresh restoration after native CheckWield clearing,
inactive baseline reset, live flag projection and rollback refusal before any
shared state rewinds. The production build strictly checks 725 authored TS7
files, all 2,399 converted scripts and eight owned modules. Current-source
original-data and native verification receipts are kept separately under
`local-data/test-results/2026-10-16-generated-social/`. All 2,169 Node cases and
118 rendered UI cases / 1,017 assertions pass. The native production run passes
95 inputs, five generator stages, four restores, eight preserved checkpoints
and 829 observer snapshots. Moving, fresh-host waiting and fresh-host dismissal
preserve exact AI/calendar/social/game-clock state; all 166 commands resolve.
Load acknowledgements take 1.63–1.68 seconds. Application, request, privacy and
timing errors are empty, and all child hosts stop cleanly.

The following calendar-delivery receipts retain their original schema and
source hashes; they are preceding evidence, rather than a substitute for the
new generated-social checks.

The private `gaylin-natural-ai-current-guards-attempt7.json` receipt passes against
its 341 captured source inputs, including the scheduling-only and linear metadata
preflight fixes. An ordinary idle
tick births the real eight-object copy at 5,000 game-ms; its distant callback runs
at 10,000: the count advances from zero to one and the next deadline from 10,000
to 15,000, while public revision, mutation revision and shared RNG remain unchanged.
Pause at 12,000 freezes RNG and calendar, and retained rewind/reactivation plus
same/fresh-host schema 24 / calendar-v30 restoration pass. Copied children remain
absent from the public roster. The PC has real 400 Gold, carried suit 8069 and
weight/capacity 40/4,000; all 18,380 fixture files remain unchanged. This accelerated
headless witness does not exercise sockets, native rendering, Wine or purchases.

The preserved `gaylin-natural-ai-final-attempt4.json` is separate partial evidence:
an ordinary 90-node walk reaches `(84132, 90237)` and records 144 callbacks with
NPC flags `0x700202`, then a private assertion compares pause state to a baseline
captured before its acknowledgement and fails. Its host predates the later
PC reaction guard, which is not reached at that distance of 25, and the subsequent
scheduling-only fix. The route/callback
observations remain useful, but this failed receipt is not complete current-host
near-route or pause acceptance.

The final strict production build checks 721 authored TS7 files, 2,399 original
scripts and eight owned modules. All 94 final focused cases pass. The full
2,112-case Node suite passed before the final timer/restore fixes, which the
focused rerun covers; the 118-case UI baseline remains passing.

Native `original-generator-sogg-x11-attempt6.report.json` passes both the Sogg and
generator scenarios: five generator stages, four restores, eight preserved saved
checkpoint copies, 95 inputs and 812 observer snapshots. Application errors,
failed asset requests and privacy errors are empty; the child host stops with no
remaining PID. Saved AI/calendar/game-clock pairs match exactly for moving Sogg
(001/002), fresh-host waiting (005/006) and fresh-host dismissal (007/008), retaining
callback counts 65, 171 and 190. All 166 observed commands resolve. The four actual
load acknowledgements take 1,564.2, 1,533.1, 1,584.2 and 1,599.7 ms; the largest
synchronous snapshot callback takes 12.2 ms, with no dropped timing events/errors.

The exact 35×74 source atlas is loaded and attached at South/frame 0/palette 2.
The roof correctly hides it from the outdoor player. A **visible interior frame
is deferred until ordinary interior entry**; complete merchant dialogue/trading
and original Wine parity remain open.

Failed native receipts 1–5 remain preserved. They distinguish the fixed startup
sprite-position and timer/dialogue defects, the incorrect through-roof visibility
oracle, the restore-preflight delay and the last harness's Pause-after-Load ordering.
The final harness uses ordinary Pause **before** fresh-host Load, preserving the
exact comparisons; it does not suppress legitimate time advancement or extend
client timeouts.

The restore profile isolates a separate actual-source saved checkpoint with
unaffiliated, nonmoving Sogg; it is not the failed moving-Sogg native load. It
identifies quadratic repeated Map spreads in generated-script metadata guards.
The fix takes one fresh ordered snapshot per Map on every preflight, retaining
size/order/value identity, nested binding contents, detached prior/candidate
registries and descriptor checks. All 46 focused script/dynamic regressions and
strict engine/test TS7 checks pass. Private `profile-attempt3.json` matches all
341 current source inputs and leaves all 18,380 fixture files unchanged:

| Restore of the same source checkpoint | Before      | After      | After validation / apply |
| ------------------------------------- | ----------- | ---------- | ------------------------ |
| Fresh host                            | 10,551.7 ms | 1,727.0 ms | 1,683.8 / 43.2 ms        |
| Warm host                             | 10,600.6 ms | 1,720.7 ms | 1,682.7 / 37.9 ms        |

These are headless measurements without network or rendering overhead. Client
timeouts, retries, acknowledgements and engine behavior are unchanged. The
refreshed headless run, final production build and bounded native run above pass.

### Saved deadline and real adapter regression

The owned-world [retained AI regression](../@openarcanum/agate/tests/authority-merchant-idle.test.cts)
now advances complete Server frames to one game millisecond before the saved
first deadline, then exactly to that deadline. The actual retained AI transaction
invokes its bound Heartbeat19 once, schedules a new deadline, and repeats at the
next deadline. Advancing again at the same timestamp does not repeat the callback.
The test retains the same genuine NPC allocation and checks the ScriptEngine and
calendar clocks together. All three merchant/retained-AI cases and configured test
typing pass with the existing memory limits.

This fixture uses the ordinary ScriptEngine clock, including its accepted
fractional real timestamps. It does not exercise the original animation pump or
establish every newborn's physical behavior. The existing saved callback counter
proves a completed retained AI transaction; calling the generator service alone
does not prove that a particular NPC has reached its deadline.

## Client presentation foundation

`ClientGeneratedNpcs` validates a complete retained birth roster containing
`id`, `sourceId`, `templateHash`, `mapId`, `location` and `off`. A rewind retains
the identity with `off: true`; later activation reuses it. The template hash is
checked against a deterministic local Base/Visual whitelist. Inventory, caches,
stock, reactions, scripts and server AI state never enter that presentation copy.
The original source visual is retained literally, including reviewed artwork
fallbacks; gameplay race does not imply a replacement sprite.

`Manager.stageNpcPresentation` allocates only Base/Visual on a standalone
render-only host, without inheriting private components from the source NPC
prototype. Static managed NPCs and generated NPCs share candidate tile buckets
and sector maps, preventing one projection from overwriting the other's moves.
The caller commits static placement, generated placement and item placement as
one accepted snapshot, then publishes. Rejected births dispose their allocations.

ClientEngine now integrates the mandatory roster, validates identities against
the complete candidate registry before acceptance, reconciles sprites through
travel and waits for pending atlas work before returning pooled components.
Unit tests do not establish rendered retail acceptance or Wine parity.

## Evidence and next integration

The private original-source witness creates the actual eight-object graph using
the real Manager and checked original templates/sector surfaces. It verifies
source preservation, exact coordinates/offsets/worn slots, the external Arrow
cache, shared stock, independent arrays, complete publication, rollback/pool
cleanup and deterministic fresh-manager identities. Original MOB/PRO/SEC and
ART facts also establish the same-tile branch, absence of a tile Use binding,
empty lights and the Wading result. Read-only executable exports establish the
corresponding copy, scheduling and initialization branches. These checks do not
establish Wine gameplay parity or a live original merchant.

The optional `rules/OriginalGenerators.json` descriptor requires hashed original
MOB/PRO/SEC/MES/ART inputs plus complete independently checked runtime aliases.
The authority reparses those bytes with the same native readers as the converter.
It verifies actual loaded source entities and hashes only the public Base/Visual
template. A hash alone does not authorize a source or expand capabilities.

The current server's approved interest policy is one fixed 1280×900 screen region
following the controlled actor; observers share it. Its source rectangle uses the
verified original ART frame and hotspot. This explicit multiplayer policy is not
a claim that arbitrary client camera viewports match the original game. Idle ticks
consume the saved, pause-aware script clock. Source day and night gates are both
enabled in this reviewed profile.

Next, complete the current-source near-route witness and observe interior
visibility through ordinary entry. Merchant dialogue and
guarded purchases remain subsequent acceptance steps; see [barter](../BARTER.md).

## World admission boundary

Birth must expand one candidate object universe across all authoritative services.
The current ownership ledger captures its owners and non-Gold items at world
construction; ScriptEngine fixes attachment identities; original script bindings
and heartbeat rosters, AI brains and social/conversation speakers also use
construction-time catalogs. Registering the copied ECS objects alone cannot make
that graph usable or restorable.

`AuthorityNpcBirths` keeps retained birth records separately from active placement.
It prepares the
new NPC, its seven items, reciprocal ownership, attachment state, initial AI
schedule and generator counters against the same candidate registry before any
participant publishes. Snapshot validation must use that registry throughout,
including item/cache targets and timer targets. Restore before a birth must
retain its canonical identities as inactive, while replay reactivates those
identities without allocating duplicates. A stable-lineage check must tolerate
permitted later changes to inventory, health and location; the copy adapter's
birth-time equality check is not that ongoing contract.

The copy participant must expose its exact prepared registry to those services;
the existing AI capability for additive Gold objects is insufficient for an NPC
and seven non-Gold items. Checkpoint preparation also needs the combined candidate
owner/item universe before currency validation. Register copied script slots
without inventing a heartbeat or running creation hooks. Generic NPC initial
scheduling must remain distinct from Sogg's follower controller.

Prepared social registration now joins the same candidate registry and commit,
preserving existing actors and their memory. Retained rewinds and fresh loads
restore party, reaction and shared flags additively. The conversation service has
a prepared target API for complete supported programs and copied Dialog9 slots.
Original merchant dialogue, stock/Gold/grid handling and trade continuation still
require their own admission and acceptance. The isolated source trade-reaction
kernel is documented in [original trade reaction](ORIGINAL_TRADE_REACTION.md).

World saves include `originalGenerators: null` without the opt-in, or the kernel
and retained declarations with it. NPC and Gold restores share one Manager
registration candidate, ownership universe and sector draft. The reviewed AI
registry capability validates the graph without granting it a speculative brain.
Client acceptance merges candidate
static/generated NPC placements before validating combat/script identities,
then reconcile sprites, travel and teardown. Do not bootstrap an eager visible
Gaylin or reinterpret the hidden seed as a live speaker to bypass the original
initial delay and off-screen gate.
