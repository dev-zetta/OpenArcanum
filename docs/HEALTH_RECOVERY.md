# Scripted health and fatigue recovery

Scripts read and heal the same authoritative health/fatigue ledger used by
combat, public vitals and checkpoints. `Base.health` and original object data
are immutable seed data. `AuthorityResources` owns mutable damage, recovery
deadlines, life and ordered vitals changes; `AuthorityCombat` owns actions,
encounters and its deterministic RNG. Both scripts and combat use that same
resource owner. Retail resource admission is separate from owned combat.

```ts
const adventurer = ctx.triggerer
const health = ctx.game.hitPoints(adventurer)
const fatigue = ctx.game.fatiguePoints(adventurer)
ctx.game.healHp(adventurer, health.maximum - health.current)
ctx.game.healFatigue(adventurer, fatigue.maximum - fatigue.current)
```

These server APIs map to original SCR operations 107, 108, 75 and 76. Returned
views are detached and frozen. Numeric operands/results must be signed 32-bit
integers. The original quantified healing operations evaluate the amount once,
then process the selected objects in order. Client contexts cannot call them.
Each script operation retains its original instruction and operation identity
in fault reports.

One ScriptTransactionDraft owns all resource writes and nested reads. Later
handlers in that draft see staged changes. Commit includes script state,
resources and other enlisted effects; a later unsupported operation or failed
participant discards the candidate. The service authenticates the engine's
actual draft, rejects copied/foreign/expired capabilities and checks actor and
component bindings again before application. It preserves combat RNG, action
identities and the existing combat clock. Scheduled script invocations can run
ahead of the combat tick; healing must not advance that clock and skip a pending
impact.

Reads consult staged canonical progression. A draft that also changes derived
combat build inputs is rejected atomically when resources are sealed; arbitrary
build/vitals participant ordering needs a later coordinator. Unchanged derived
inputs remain supported.

Ordinary HP healing accepts only positive amounts and cannot resurrect a dead
actor. It subtracts damage and clamps at full health. Fatigue healing follows
its separate signed 32-bit subtraction path: negative amounts can increase
fatigue damage, and a wrapped negative result clamps to zero. The owned combat
ledger has explicit bounded damage admission; values outside that profile fault
atomically rather than silently saturating differently. Fatigue changes update
life and cancel incompatible actions. Existing fatigue recovery deadlines are
preserved, a new positive deficit starts the owned 80-second game-time timer,
and full recovery clears it. This is the existing deterministic owned scheduler
policy. The original timer's reset/coalescing and all native animation/network
side effects are not claimed equivalent.

Null resource reads fault instead of inventing zero. The original dispatcher
does not guard its raw null handle, and its pool lookup is not evidence for a
safe null result. Registered noncritter healing is a no-op; unsupported critter
resources fail closed. Noncritter base-HP reads and native modifiers outside
the declared combat profile remain unimplemented.

The combat workshop includes a free **recovery station at [2,7]**, using
[readable owned TypeScript](../examples/combat-workshop/scripts/recovery.ts).
Use the station after combat to restore both resources. Its private message,
shared use count, health and fatigue commit together. A full-health/full-fatigue
use does not increment that count. Existing interaction gates require a
conscious actor and reject use while paused or busy. Save/load can restore the
healed state or rewind to the damaged state. This is an owned development
facility, not a retail potion, Heal skill or resting implementation.

Current checkpoints use schema 63, rules v89 and protocol 21. The standalone
healing profile now persists active Queue/GenericUses/Render state, including
the native continuation and retained kit. The earlier Source
resource enrollment changed only the rules identity; its save layout and protocol
remained unchanged.
The resource-only verification below used schema45 and rulesv63; those retained
receipts are historical evidence for that increment. Compiled script hashes
also participate in content identity.

## Original executable evidence

The local original executable SHA-256 is
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
The ignored `local-data/research/health-recovery-2026-10-18/` batch verifies
nineteen exact bounded helper functions, their raw PE bytes and reachable
instruction coverage, seven dispatcher table slots/eight selected raw blocks,
and two initialized stat bounds. Ghidra runs on a fresh full byte-copy of the
project. Pre/post guards verify the executable and all nine original project
files are unchanged. This is static executable evidence, not a Wine gameplay
witness or proof of all native callee behavior.

Relevant original addresses include ordinary heal `004B58C0`, HP damage setter
`0043D530`, fatigue damage setter `0045D5A0`, its actual opcode-76 wrapper
`004ED720`, maximum fatigue `0045D670` and current fatigue `0045D700`.
Dispatcher blocks start at `00448FED` (75), `00449094` (76), `00449F7C` (107)
and `00449FDA` (108). These are selected blocks within the dispatcher, not
independent complete functions. Native noncritter HP/FT getters differ; this
modern resource profile does not flatten them into a guessed common default.

The later [item-spell work](re/ORIGINAL_ITEM_SPELLS.md#original-resources-and-spell-artwork)
adds detached original maximum-resource/effect arithmetic and an HP-only heal
plan. The plan preserves raw damage writes, conditional Resting scheduling,
mandatory health invalidation and the explicit real-time/turn-based reaction
tail. Eight further bounded native bodies verify the HP-write/notification path;
the turn-based delegates and general Resting execution remain separate work.
The selected source admission now joins that arithmetic to genuine Manager
allocations, the byte-backed social catalog, canonical prototypes, immutable
component inputs and the current character build. Its profiles cover the
neutral PC16086/effect64 and NPC17190/effects82 then68. An absent mutable PC
build uses only its verified source baseline. A source prototype number or a
copied actor record cannot grant resource access.

The server admits retail resources through the existing item-spell opt-in or
an independent controlled-PC declaration below. These resources do not enable
owned encounters. The reviewed realtime HP path clears an existing deficit;
controlled Source PC64 also accepts partial healing when its synchronous
Resting host is bound. Other Source profiles retain the full-heal-only boundary.
Retail fatigue writes, turn-based reaction delegates and broader source effect
profiles remain unsupported. These boundaries apply to restored saves too.

### Standalone Source PC resources

A resource-only world can provide `rules/OriginalSourceResources.json` without
spell, merchant or conversation services:

```json
{
  "format": "openarcanum-original-source-resources",
  "version": 1,
  "profile": "controlled-pc64-v1",
  "actorId": "16086.json",
  "social": {
    "format": "openarcanum-original-social-module",
    "version": 1,
    "catalog": "rules/OriginalSocialCatalog.json",
    "sha256": "<SHA-256 of the exact catalog bytes>"
  }
}
```

Replace the hash placeholder with 64 lowercase hexadecimal digits. The rule
is bounded to 16 KiB. The Server rejects a loose catalog over 32 MiB before
allocation, checks its declared hash and validates the complete actual source-world
roster.
`AuthorityResources` then checks the genuine controlled PC allocation, canonical
prototype, immutable source and component identities, effect64/cause0 and current
build. Simultaneous item-spell, legacy resource-actor or owned-PC enrollment
refuses. Absence preserves the existing resource policy.

The [five actual Server cases](../local-data/test-results/2026-10-26-source-damage/attempt1/standalone-resource-five1.json)
pass, including independent startup, strict refusal, partial-heal rollback and
retained/fresh checkpoint restore. Authored deficit 10 is installed before
capture; 1,800 normal 250 ms Server frames reach the actual one-hour PC timer,
which is consumed without HP/RNG changes or requeue. This verifies the production
Resting hook, not a retail injury writer or public H/Heal scene.

### Source PC Resting timer

The native request `0045EAB0` excludes prototype objects and coalesces type7 by
holder across active and pending events. The current adapter requires the real
controlled PC (`original-pc64`) and schedules exactly **one game hour**
(3,600,000 game milliseconds) through the existing ScriptEngine queue. Repeated
requests retain the event ID, due time, saved game-seconds timestamp and next
sequence. Typed target/timestamp admission still occurs before coalescing.

Partial HP healing stages its damage write and Resting request in the same
ScriptTransactionDraft, before vitals publication. Hook failure or later apply
failure rolls back both resources and queue. Full healing does not cancel an
existing event. The saved typed queue validates holder `0`, native type7,
signed timestamp and one event per holder; configured PC64 resource restores
accept damage from zero through its original deficit under the healing-only
policy. The live nonfatal damage coordinator below additionally admits its
supported saved wounds.

Native due handler `0045EA00` gives a PC no HP regeneration, RNG draw or requeue;
only its separate NPC branch reaches regeneration. The PC event is consumed.
NPC regeneration and positive Source fatigue writes remain unsupported. The
original H/Heal service was added after this Resting increment; see
[original NPC healing](#original-npc-healing-queue-and-idle-checkpoints).
The earlier positive-deficit Resting coverage uses an
independently authored Source-shaped fixture captured before resource binding.
The damage slice below creates a wound from a healthy source instead. The
[focused resource, queue and checkpoint cases](../local-data/test-results/2026-10-26-checkpoint-diagnostic/attempt1/original-resting-thirty-four1.json)
and strict TS7 checks pass.

Resource snapshots are independent of combat action snapshots. Schema61 saves
both in one world checkpoint, restores resources before action validation and
uses the restored life state for placement. Undo preflights the resource barrier
before rewinding other domains. Vitals publication follows the complete commit;
the client receives resources only for actors already in the current public
map projection. Resource epochs permit checkpoint rewind while ordinary updates
retain monotonic clocks and change sequences.

The client validates actual Manager allocations before accepting resource
updates. During initial scene loading it defers only the joined player until
that player exists, then checks the latest snapshot immediately before
readiness. Resource UI is available independently of combat controls. The
current increment passes 215 focused cases across 15 files, 154 UI cases across
four fresh processes, the full production build and the native potion/storage
save/load regression. See [current verification](re/ORIGINAL_ITEM_SPELLS.md#current-verification)
for evidence and limits.

## Current retail potion work

The supplied game binds script **30282_genericmagicpotion** to Food prototypes
10094/10154 (HP) and 10155/10156 (fatigue). Its early full-stat check, destruction
before interference/healing, mutable attachment counters and magick/technology
adjustment matter. The older converted 28000/29000 scripts are not those current
bindings. Healing Salve (prototype 10079) instead binds item spell 150. Its actual installed
records10500–10506 contain an item-used Begin Heal20 and EyeCandy2. Their target
mask excludes dead and mechanical critters; its native Damaged predicate accepts
HP damage or an injury flag. It does not declare an undead exclusion. The earlier
association with Maintain/Damage row7507 used the wrong record offset. Native
loader offset checks correct that association. The source index and initial
item-trigger/target/effect analysis are documented in
[original item spells](re/ORIGINAL_ITEM_SPELLS.md); generic live spell execution
remains unimplemented.

The ignored supplier audit in `local-data/research/healing-2026-10-18/` pins
the actual installed DAT/module/patch suppliers and prototype/script bytes.
The installed SpellList differs from the unpacked ZIP as a whole; module and
patch override checks are part of choosing the actual supplier.

The current increment implements the exact four-Food source profile, held Use
and target lifetimes, immutable complexity after Destroy, admitted stat16 and
operation91, real source-bound EyeCandy120, and saved type25 decay. The earlier
resource-only fixture intentionally still faults at120 without those optional
services. FX core/resource/integration and owned default-GPU pixel checks pass.
The actual private four-potion AuthorityServer/socket pilot and the two-potion
owned-world Electron controls witness passed. A separate real-server pilot
buys technical ranks through owner commands: one raw technology point restores 9 HP
from source 10094, nine points consume it for 0 HP, and ten points consume it with
threshold FX 47 even on a neutral NPC. These outcomes preserve the original
consumption and counter order; they do not grant broader spell/effect support.
The final combined verification passes 428 focused tests and both native
scenarios. See [POTIONS.md](POTIONS.md) for
the receipts, source counter flow, declared owned inventory geometry and current
boundaries. Wine/original-game pixel parity and original four-AP real-time
combat equivalence are not claimed. Poison, resurrection, injuries, NPC resting
regeneration and natural HP recovery remain subsequent work.

## Original damage foundations

The [detached arithmetic cases](../local-data/test-results/2026-10-26-source-damage/attempt1/arithmetic-twelve1.json)
and [action60 SDK cases](../local-data/test-results/2026-10-26-source-damage/attempt1/script-port-eleven1.json)
pass (12 and 11 cases), with engine/test TS7 checks. The live Server now has a
nonfatal ordinary SCRIPT60 coordinator for the actual standalone Source PC64
with its Calendar-backed Resting host. It initializes a null attacker, invokes
TakingDamage23, checks fresh guards, makes five resistance queries and stages
canonical HP damage, Resting and ordered HP/FT0/Poison0 notifications. Nested
hooks share the draft and receive fresh locals; a world-local recursion guard
suppresses repeated TakingDamage hooks. Veto preserves hook effects, while a
fault rolls back pending script effects.

Current worn slots1000..1008 must be empty. Bag contents are allowed and retain
reciprocal ownership. The coordinator checks the actual same-draft inventory,
item allocations and a callback-free ownership image. It refuses reached worn
items, nonzero Poison/Fatigue channels and fatal results. Armor damage/bust,
positive fatigue/poison, Dying/death, NPC damage and combat attacks need their
remaining owners. Armor first-break ART/unequip/drop and Bust30 are distinct
from high-level Destroy2.

Signed HP addition wraps like the native code, then clamps negative damage to
zero. Only the live coordinator enables nonfatal saved injury state; the
healing-only policy remains elsewhere. That damage increment used rules v87,
schema 61 and protocol 19; the current contract is stated above.
Standalone Source scripts now use the original LCG, including hook draws.
Default movement commits a tile crossing before invoking position scripts:
a script fault interrupts the remaining route and rolls back its draft, while
the crossed location remains committed.

The [seven production Server cases](../local-data/test-results/2026-10-26-source-damage/attempt1/source-pc-damage-seven2.json)
create Fire10 injury from a healthy source, preserve it through retained/fresh
restore, heal it through the real resource API and verify hooks, notifications,
rollback, RNG, refusal controls and nonempty unworn inventory. The
[19 related regressions](../local-data/test-results/2026-10-26-source-damage/attempt1/source-pc-damage-regressions-nineteen1.json)
also pass. These are authored source fixtures. The separate retail witness
below runs the unchanged original script through a public movement command.
See [the SDK port](SCRIPTING.md#original-damage60-foundation).

`readAuthorityResourcePc64ResistanceSource` now supplies read-only source terms
for the actual enrolled PC allocation: the original signed resistance cell,
ordered resistance effects, and effective current Constitution for Poison.
Native null or unallocated array cells supply zero. It checks the captured
projection, source/allocation lifetime and canonical progression again after
callback-capable validation. It returns detached frozen data; current worn
Armor and the final resistance fold remain the damage coordinator's job.
Legacy health-only enrollment without the resistance projection stays usable
for healing, but installing a projection later cannot grant the new read.

The private original Firepit scene now runs SCR2752 from its genuine SEC tile
after a public default Move. Five ordinary frames reach the tile and create
10 HP damage: the original healthy template remains unchanged at raw damage0,
while canonical HP becomes20. The real Resting event is queued at arrival clock
8000, due at3608000, with timestamp54008. RNG and the copied tile header remain
unchanged. Public save/load restores the wound on the retained server and a
fresh server. Resource API healing3 then7 reaches23 then30 HP and preserves the
original timer; public load then restores20 HP. This verifies resource healing,
not the original H/Heal interaction.

All 23 missing ART files were converted into a recorded local overlay. The
headless injury run completes in8.186 seconds with31,589 unchanged inputs,
peak aggregate RSS774,119,424 bytes and no watchdog or runtime error. Rendered
visual parity and native PC Walk remain separate gates. Receipts are
`local-data/test-results/2026-10-26-source-damage/attempt1/firepit-injury5.json`
and `firepit-injury5-acceptance.json` in the same directory. The preserved
45,624-byte wound checkpoint has SHA256
`6d06fc9aa26683f627c45d4b4caf0059cabcf278ce91b89d93f368dbb4b73911`.

Native death handling must retain earlier injury when Dying12 vetoes the death
tail. Accepted death has additional animation, cancellation and saved-event
work. The PC inventory helper `00467520` skips its inventory work offline;
multiplayer walks inventory backward and handles locations 2000..2009 through
`00461A70` then `004617F0`, whose additional effects remain to be closed.
Saved event24, Decay Dead Bodies, can destroy
a dead PC, so it cannot be implemented as a no-op. The protected export receipt
is `local-data/research/2026-10-26-source-pc-injury/attempt1/pc-death-attempt2/run-receipt.json`.

## Original Heal skill foundations

`performOriginalHealSkill` implements the ordinary NPC Heal10 calculation and
operation order. Chance and training are read again for the modifier query;
both classification rolls occur even on a master's failure. Success computes
the original trained amount, handles critical/master status operations, heals
HP, then charges the same supplementary kit. Exhaustion invokes real Destroy2
without first writing zero, so a veto retains the previous charge count.

Source readers authenticate NPC17102, its ordered effects82/158/64 and all seven
original inventory children. Heal level20 and success chance95 are separate
results. Kit selection follows the current dense native inventory order and
does not skip an exhausted first match. A separate known-kit identity review
allows the actual Ownership native-item reviewer to compose inside selection;
recursive selection and recursive identity review remain faults.

`AuthorityOriginalGenericUses` owns world-local mutable charges while raw
Source Generic fields retain their immutable import values. Reads and writes
use the retained kit's Source path, even when a preceding hook moved it and
another kit is now first. It joins the real ScriptDraft and ItemLifecycle;
positive writes, destruction, vetoes and native compaction are reversible.
Its Source-keyed state now joins the nullable `originalNpcHealing` Server
checkpoint field with the actual idle Queue and Render owners. Active healing
goals remain outside this first checkpoint profile.

`AuthorityOriginalNpcHealingContext` implements the reviewed unarmed NPC
initialization path. It reads actual current slot1004, proves zero Backstab4
for the native early modifier branch, and authenticates the real SourcePC64
target. A wielded weapon requires its own native context and is refused.
Inventory reads close at the initialization prefix; the sole Ownership
candidate owns later legitimate kit removal in that same transaction.

The optional `OriginalConversationState.originalHealing` adapter connects
original H pages to same-draft service queries, payment and queued requests.
It preserves the existing apprentice adapter and actual party/reaction reads.
Dialogue does not apply HP healing itself. The initial bridge tests used owned
fee and queue ports. The actual Source Server binding, accepted public paid H
route and queue/checkpoint verification are described below.

Thirty new focused cases and 28 existing dialogue/training/catalog regressions
pass. These cover native arithmetic/order, genuine Source readers, retained-kit
charging, actual Destroy2/Remove28, undo/retry, fresh charge-state restore,
Source context lifetime and the service bridge. Protected native exports also
close the remaining goal34 rotation/frame callbacks: action12 is an animation
ID, while the effect boundary comes from actual ART action-frame metadata.
This is foundation verification, not a playable retail healing-service claim.
That foundation increment kept rules v87, schema 61 and protocol 19 unchanged.

## Original NPC healing queue and idle checkpoints

This subsection records the earlier schema62/rules88 delivery. Its idle-only
save restrictions are superseded by the [active profile below](#active-original-npc-healing-checkpoints).

The fixed NPC Gold grid authenticates the five original inventory artwork
footprints, all seven initial held objects, effective ST 9 and carrying capacity
4500, and native inventory placement. Payment creates real Gold (prototype 9076)
under the NPC, updates both cached balances and participates in actual Ownership/Social rollback. A paid
currency tail remains currency; it does not acquire invented equipment metadata.

`AuthorityOriginalNpcHealSkill` joins the reviewed Source readers, initialization,
canonical HP, original LCG and retained kit charge/lifecycle owners. Its focused
backend cases create a real Fire wound through `AuthoritySourcePcScriptDamage`
from a healthy immutable source, then verify HP 20 → 30, both original rolls,
charge decrement, real Destroy 2/Remove 28 and vetoes, next-kit selection and late
undo/retry. The original Resting request survives full healing. Their payment
setup is a preceding transaction, so these backend cases do not prove a later
skill fault refunds an already committed fee.

The original Doc conversation now uses native condition 34 (`objWithinRange`)
and condition 10 (`objMetPcBefore`) through the ScriptEngine and genuine Social
owner. Both conditions select the native FIRST object from each producer rather
than aggregating ANY/ALL. Range retains that identity before reading radius and
coordinates once, left to right. It preserves native packed coordinate order,
unsigned DWORD tile distance and inclusive Chebyshev comparison; it does not add
pixel scaling, line of sight or a map comparison. Empty or NULL location reads,
malformed poses and any pending teleport remain explicit refusals.

Meeting memory retains the left identity before resolving the right. Native
physical identity is checked before the NPC/PC type branch. For distinct handles,
the genuine Reaction owner searches persistent slots 1..9; the pending current
conversation in slot 0 does not count as a previous meeting. Closing the dialogue
promotes its memory, and undo restores the prior history. Missing, asynchronous
or nonboolean meeting capabilities refuse rather than inventing a false answer.
These ports preserve the original SCR1280 rows and selector ordering.

An explicit `rules/OriginalNpcHealing.json` declaration selects hashed inventory
and animation descriptors. Server bootstrap captures genuine NPC equipment and
artwork before Startup, enrolls the fixed Gold recipient/cache owner, and builds
the backend after Resources. The standalone Source host then joins goals 33/34
to one genuine common scheduler with 216 cells, the actual ScriptDraft/finalizer,
Source Reference allocations and a separate canonical AID owner. It excludes competing
SpellWorld, Run and actor-animation writers. The payload's `resultFlags & 1`
records skill roll success and maps to goal flag `0x40000`. Native callback
return `1` alone does not mean the skill roll succeeded; dialogue never applies
HP directly.

The loader reads the actual UniqueNpc Standing 0 and action 12 suppliers, including
all eight rotations, FPS, signed action frame metadata and zero motion. Action 12
is this family's original `Pickpocket` resource: nine frames at 7 FPS with effect
action frame 8. Standing has one frame at 6 FPS. Native helper `45F570` returns false for
family D jumping, so the actual Near query keeps window panes blocking. A reached
portal-permission or chase/path branch still refuses explicitly; no path success
or missing callback is synthesized.

Protocol 20 projects a separate native body with canonical AID, exact frame and
content metadata and the actual Source offset. The clock stays on the Server;
the client displays committed frames without extrapolation. It uses
the existing UniqueNpc body selector; it does not pretend this is Walk/Run or
accept an arbitrary resource-path override. Imported Source visual/offset data
stay immutable. The standalone canonical render word uses the explicit modern
seed 0 policy, separately from ART AID and from native camera buffers. Rendered
GUI parity is not established by this headless body projection.

Schema 62 and rules v88 add nullable `originalNpcHealing` to Server checkpoints.
The selected idle image joins the real Queue, Source-keyed GenericUses and Render
restore participants after Script/Reference activation. The same activation
transaction updates the genuine Server epochs and the host's expected cohort.
Script and native animation clocks, including native pump remainder, are saved
independently rather than required equal. This profile refuses Save/Load with an
active healing goal or an unfinished pump. Started healing owners undo before References and physical
placement rewind; a Source undo barrier stops the whole rewind. Terminal World
retirement can release a blocked queue reservation without claiming rollback.

The earlier [actual Source queue witness](../local-data/test-results/2026-10-26-npc-healing/scene-queued-witness2-observation.json)
uses public default Move to the genuine adjacent tile, then a same-engine queue
request and ordinary 10 ms frames. It observes public action frame 8, kit charges
10 → 9, cleanup to Standing and an empty idle checkpoint. The PC starts and
remains healthy;
this proves neither a public H fee nor positive HP recovery. It also does not
claim native PC Walk or rendered animation parity.

The same-draft fee/queue join now respects actual registration phases. Full
before-world preflights run before Gold changes the Manager registry. Early
queue/body guards retain their actual draft reservation during that physical
transition; they do not use ordinary current References in the temporary mixed
registry interval. The genuine Reference world installs before H queue/body
application, which retains full current Source checks. H undo runs before
Reference and physical registration rewind, and H publication finishes before
its upstream candidate is released. A body write uses the actual item candidate's
registration through Render's prepared-change API.

The [real-scene transaction regression](../local-data/test-results/2026-10-26-npc-healing/source-fee-queue486-1.json)
uses public default Move and a genuine current Dialog 9 invocation. In one actual
ScriptDraft it transfers an authored fee of 25 as real Gold and requests H, commits
without flushing, and resolves the new Gold and retained PC/Doc handles. Explicit
undo restores the original registry object, Gold cache and counted roster,
canonical gameplay state and body. A same-owner retry publishes and accepts one
normal frame. This verifies the payment/admission phase join; it does not establish
the public menu price, a completed healing effect, or a later skill-fault refund.
Private lifetime epochs, diagnostic history and publication revisions are not
compared as gameplay state.

Four real-scene Server checkpoint cases pass: retained/fresh clocks, malformed
image refusal/retry, genuine early/late restore faults, and Source barrier plus
complete teardown. Eleven focused network/desktop/body cases pass separately;
these are scoped gates, not a repository-wide total. Current strict engine/test
TS 7 checks pass. Full production Build 60 on cut 486 passes in 124.495 seconds,
with all 4,255 monitored inputs unchanged and all 2,399 retail modules compiled.
This build result does not establish rendered-client acceptance.

The Source H adapter now supplies captured skill labels, actual college/skill/
permission queries, current Dialog 9 Gold settlement and a same-draft queue
request. It keeps existing apprentice services when Campaign is present; H-only
enrollment does not grant training. A missing supplementary is a genuine nullable
inventory query, never a caught unsupported error. Spell/story services and
technology training remain unsupported. A fee and queue-admission failure roll
back together; a later queued skill outcome is a separate transaction and does
not imply a refund. The public paid route, idle Save and subsequent fresh/retained
public Load now pass as described below. Active Save returns BUSY and preserves
the prior checkpoint bytes; active-goal saving itself remains unsupported.
GUI parity and the reached chase/path and portal branches remain open.

The [actual public paid H witness](../local-data/test-results/2026-10-26-npc-healing/public-paid-wound-save3-acceptance.json)
first creates a genuine Fire 10 wound through the Source damage coordinator:
canonical HP 30 → 20 while raw Source damage stays 0. Public default Move and
unchanged original SCR1280/DLG then reach Talk, H, skill 10, the original price
page and `yes`. The fee is 100: PC Gold 400 → 300 and NPC Gold 0 → 100 through the
real born Gold tail. The native queued effect restores HP 20 → 30, charges the
canonical first kit 10 → 9, exposes action frame 8 and cleans up to Standing.
Raw Source kit uses stay 10. The observed original LCG transitions derive the
unforced rolls 46/84; neither an RNG seed override nor a native result DTO is
used as evidence.

A paused public Save writes the actual idle schema 62 image with the charged
kit and settled Gold balances. The preserved checkpoint is 12,168,000 bytes
(SHA-256 `0a4136bd8f66f23fe9333a3b4d6a139d8e2ce1e9e0283830c5413cb02a61f9ad`),
with a detached observation sidecar pinned by the acceptance receipt. This
headless public-protocol result establishes paid HP recovery and Save, without
claiming public injury input, native PC Walk, observer disclosure or GUI parity.
It uses the unchanged normal resource envelope; no Source pose/HP/stat edit,
clock shortcut, provider override or forced collection supplies the result.
The [public Load follow-up](../local-data/test-results/2026-10-26-npc-healing/public-paid-wound-load3-details.json)
then loads those exact original Save3 bytes into fresh and retained Server owners.
Both public Loads restore HP 30, PC Gold 300, NPC Gold 100, kit count 9, body,
independent Script/native clocks and RNG. A separate genuine internal H request
makes no second public menu or fee claim: its unforced rolls are 17/93 and it
consumes the canonical count 9 → 8. Paused Save while that goal is active returns
`BUSY` without changing the checkpoint file. Retained public Load of the original
image restores count 9 and the saved body, clocks and RNG again.

Two stale Script epochs are refused without changing loaded gameplay state.
Four ordinary post-load frames and a final public Save succeed, with no World or
Script fault. The original Save3 stays unchanged. The final checkpoint has
SHA-256 `95af719da4c06ee8f35bf20193862fe5a3c89b5705b660736e2f7a6191b85199`;
the [final detached observation](../local-data/test-results/2026-10-26-npc-healing/public-paid-wound-load3-final-observation.json)
pins that artifact and restored logical state. The internal follow-up rolls
17/93 are separate from the paid public route's 46/84. GUI parity, observer
disclosure, active-goal saving, reached chase/portal behavior and spell/story
services remain outside this verified slice.

### Native Electron healing presentation

The selected clinic now starts from its complete loose map directory. Startup
accepts the same loose map namespace as the actual loader, while retaining the
required prototype, graphics and tile archives.

The client prepares both genuine Source17102 clips before declaring the NPC
ready: Stand has one frame at 6 FPS; Pickpocket has nine frames at 7 FPS and
action frame 8. Both require all eight original directions. Each shown Sprite
retains the validated metadata and actual canonical sheets for that content
identity, Scene and AssetLoader. Hot switches make no further metadata,
directory or atlas reads. Replaced or destroyed sheets require genuine
preparation again. Source selectors, allocation and world epochs remain checked;
the displayed frame always comes from the authoritative body packet.

A confirmed Close also survives newer simulation updates in the same world.
The pending request still needs its exact retained capability and player/world
identity. An older confirmed ACK can dismiss that panel without applying older
character or journal data. Replacement worlds and unrelated requests remain
invalid.

The [native Electron run](../local-data/test-results/2026-10-26-npc-healing/native-owner-healing10-supervision.json)
passes in 43.175 seconds with the original Save3, unchanged clinic data and native
UI input. It captures an exact paused healing frame 6, verifies a 200 ms hold,
closes dialogue, resumes through a genuine main-stage frame 8 draw, returns to
Standing and performs public Save. The final checkpoint records PC Gold 300 → 200,
NPC Gold 100 → 200 and canonical kit uses 9 → 8. HP starts and stays 30; the
earlier wounded-player witness establishes HP recovery separately.

The [renderer report](../local-data/test-results/2026-10-26-npc-healing/native-owner-healing10-report.json)
pins two actual 1920 × 1350 PNGs: paused healing and paused Standing. Frame 8 is
verified by the bound postrender record, without claiming a frame-8 PNG or Wine
raster parity. It reports no gameplay errors or failed asset requests. All
31,917 monitored inputs stay unchanged; peak aggregate RSS is 1,711,894,528 bytes
under the 2 GiB desktop watchdog, with no forced cleanup or remaining child PIDs.

Seven focused renderer cases and all 21 Close/Talk cases pass, as do strict TS 7
checks and production Build 64, which compiles all 2,399 retail modules. These
are scoped checks. Active-goal Save, reached chase/portal behavior, observer
rendering and original Wine visual comparison remain separate work.

## Active original NPC healing checkpoints

Schema 63/rules v89 uses the version 2 standalone healing envelope and full version 2
queue image. The original Doc Roberts scene (prototype 17102) can pause and Save before or
after the Heal effect, then Load into the same server or a fresh server and
continue. Payment, random draws, HP changes and kit consumption are preserved;
loading does not execute the effect again. Older checkpoint versions are rejected.

The saved image includes the native goal 33/34 stack, current row and continuation,
control/delay and cleanup state, canonical body AID, retained actor/target/kit
handles and lineage, and the complete common216 scheduler. Independent Script,
Calendar, AI and animation clocks retain their accepted values. A last-charge
kit remains destroyed with its original retained allocation and canonical prior
count 1; it is neither resurrected nor replaced inside the saved action.

Restore uses the actual prepared Script, Resources, Ownership and Reference
owners. The map link journal belongs to the same Reference world commit.
Healing undo runs before those owners rewind, and a failed Source guard blocks
the entire unsafe rewind. Normal server frames drain a restored committed pump
before accepting another animation clock. Public UI Save still occurs at a
paused frame boundary; the internal in-flight and freed/post-interrupt tests do
not claim a UI command can interrupt a synchronous callback.

Eight [actual Source cases](../@openarcanum/agate/tests/authority-original-npc-healing-active-checkpoint.test.cts)
pass: pre-effect and post-effect fresh/retained restore, last-use destruction,
early/late restore faults and retry, malformed/foreign owner inputs, Source
revocation, a committed scheduler pump, and the freed/post-interrupt tail with
the destroyed kit in retained and fresh worlds. The four existing idle Source
cases and 57 affected ordinary/small-fixture checkpoint regression selectors
also pass. Strict TS7 engine/test checks and the full production build pass;
all 2,399 converted scripts and 12 owned scripts compile.

The new [public paid wound baseline](../local-data/test-results/2026-10-26-npc-healing/public-paid-wound-save4-root1.json)
uses genuine Fire10 damage (30 → 20 HP), the original dialogue and fee 100, and unforced
original rolls 28/21. Healing restores 30 HP and charges the kit 10 → 9 before a real
public schema63 Save. This is a newly produced image; the historical Save3
checkpoint remains unchanged.

The [native Electron check](../local-data/test-results/2026-10-26-npc-healing/native-owner-healing11-report.json)
loads that exact Save4, repeats the original paid route, pauses at healing
frame 6, closes the conversation and publicly saves the active action. Public
Load restores the same paused body; a second public Save verifies exact canonical
H/common216, Script, Resources, Ownership, Gold, Calendar, actor, AI and Reference
state. A new renderer observer binds to the actual restored epoch. Resume then
produces a real main-stage frame 8 draw and returns to Standing. Gold remains
PC 200/NPC 200, and the kit changes 9 → 8 once. This native run starts healthy at 30 HP;
the wounded HP gain is established by the separate public baseline above.

Three actual 1920×1350 PNGs show paused frame 6, restored paused frame 6 and
Standing. They use the default 1280×900 DIP window at the actual display scale 1.5;
frame 8 has postrender evidence rather than a PNG claim. Root inspected all three
images. The run reports no application errors or failed requests, detaches its
observer and stops the real server. The supervisor records 53,527 ms, peak RSS
1,790,885,888 bytes, no watchdog/forced cleanup/live descendants, and all 31,931
watched inputs unchanged. The 512 MiB old-space and 8 MiB semi-space caps, 1536 MiB per-process data limit and
2 GiB aggregate native limit were retained. This verifies the standalone scene
and retained native Load; fresh native-instance loading and Wine raster parity
are outside this receipt.

## Historical resource-only verification

The increment passes **240 focused tests across 16 files**, including 15 SDK
resource cases, 15 genuine allocation/combat transaction cases and three local
network cases. These cover original operation order, signed fatigue arithmetic,
read-your-writes, nested locals, foreign/copied/revoked drafts, object reuse,
late faults, rollback, clock-ahead invocations and pending impacts, checkpoint
restore, private messages and the explicit mixed-build rejection.

TS7 checks the final test sources and all production stages. The sandbox
blocked the script compiler child with `EPERM`; that final stage passed outside
the sandbox with the same resource limits. All 2,399 converted scripts and 12
owned scripts compile. The owned generator remains deterministic with 1,361
readable data/archive entries; compiled scripts remain separate ignored output.

The final native Electron combat run used 67 mouse inputs, including two normal
station clicks. Combat caused 6 HP and 7 fatigue damage; recovery cleared both
and the fatigue timer. Checkpoint rewind restored the wounds, and replay healed
them with unchanged RNG and exactly one saved service use. The observer saw
public vitals without the private message or state. Saved pending impacts also
replayed with identical RNG and consequences before another autonomous impact.
That run reports no application errors or failed requests and a stopped server.
The existing native Bates scene regression also passes with no application
errors or failed requests and a clean server shutdown.

Durable local evidence is in the ignored
`local-data/test-results/2026-10-18-health-recovery/` directory. All heavy jobs
run sequentially through the project-local temporary launcher. Focused tests
use a 512 MiB Node heap and 1 GiB data limit; failed attempts remain recorded and
no allocation limit was increased. Full-suite, Wine gameplay, native FX pixels
and hardware performance parity are not claimed.

## Original Source fatigue integration (2026-11-03)

Conscious, nonfatal Source PC damage now uses the native absolute Fatigue setter
`45D5A0` for SCRIPT60 and World-authenticated projectile impacts. Both keep the
canonical Resource row separate from immutable Source fields. The setter retains
same-value/zero notifications and signed addition/clamping. Positive damage
schedules native type8, subtype0 after **80,000 game milliseconds**. Repeated
injuries coalesce by actor/subtype without replacing the existing deadline,
stamp or queue sequence. This does not use the owned-combat recovery interval.

The recovered dispatcher is `45E610`; `45E8D0` is only its queue predicate.
Recovery subtracts saved DWORD game seconds, arithmetic-shifts by3, divides by10
and uses at least one interval. HealRate is effective `(Constitution+1)/3`,
followed by stat12 effects and the executable's actual **1..6** bounds. Signed
subtraction and multiplication wrap before clamping negative damage to zero.
Current canonical Constitution purchases feed the genuine Source stat reader.
Healing does not invoke TakingDamage or consume RNG. A zero-damage setter does
not cancel a previously queued terminal event; that event later returns inertly.

The engine authenticates the exact event object during its live dispatch before
reading its payload or granting a setter. Copies and another world's dispatcher
cannot authorize writes. The finalizer and checkpoint reader join the actual
Resource and Script candidates: an injured PC requires one matching saved timer.
Calendar timestamp checks use immutable module origin plus elapsed game time,
so old timers remain valid after ticks or restore without allowing backwards
calendar advances. Scheduler, Resource and script effects commit or undo together.
Pause stops game-time recovery; movement is not the recovery clock source.

Actual Server tests cover positive Fatigue apply/undo/retry, coalescing, idle
recovery, pause, late faults, timer ownership, canonical Constitution changes,
and retained/fresh checkpoint loading. A 7-point wound recovers in native steps
of3 with the neutral fixture's HealRate3, reaching full Fatigue at240 game seconds.
Malformed, duplicate or missing timers and cancellation of the last injured-PC
timer are rejected before installation. Existing Source HP/Poison restrictions
and TakingDamage23's fresh invocation locals remain covered.

The actual original bow scene now stages **HP30 → 28 and FT30 → 27**, then faults
at `433020` native damage-FX allocation. Full Resource/RNG/Script/animation/pose/
Ground/light rollback passes, as do firing, motion and independent projectile
destruction. That is partial hit-path evidence; successful full ranged hits are
still unaccepted. Native unconsciousness/GetUp, death, positive Poison, worn-item
damage and fatigue subtype1 remain explicit unsupported paths.

Private evidence includes the six-root/706-instruction PE-matched Ghidra export
under `local-data/research/2026-11-03-source-fatigue/attempt3`, independent stat
bounds in `source-fatigue-root-2026-11-03/constants1226.json`, and Source scene
`2026-11-03-source-fatigue464.json` plus its run receipt. The raw scene's static
scope sentence has a corrected FT baseline annotation in
`source-fatigue-root-2026-11-03/source-fatigue464-annotation.json`; its scalar
observations are unchanged. See [ranged integration](re/ORIGINAL_RANGED_COMBAT.md#source-fatigue-and-the-next-hit-boundary-2026-11-03).
