# Native combat decisions

The server can now acquire a native attack autonomously through the shared
Utility AI and behavior-tree library. The native goal graph owns the running
attack, projectile/fidget/damage continuations and movement it supports. The
decision adapter creates no competing placement writer or second action ledger.

The selected player profile supports death playback, corpse expiration, loot
spill, Destroy2 vetoes and checkpoint restoration. See the
[player corpse lifecycle](#selected-player-corpse-expiration-2026-11-09-state445)
for its verified scope and remaining restrictions.

The separately declared unled NPC defender now supports original death playback,
one-day corpse retirement, Destroy2 veto/fault rollback and restored destruction
state. Its native gold supports [private player corpse-loot and ground
pickup](re/ORIGINAL_CORPSE_LOOT.md). General NPC inventory and equipment remain
unfinished.
See the [NPC death lifecycle](re/ORIGINAL_NPC_DEATH.md) for the exact Source profile,
world-time harness, client projection and checkpoint evidence.

The Native owner also supports an explicit [local-location movement request](re/ORIGINAL_NATIVE_LOCAL_MOVEMENT.md)
through goal7, turn53 and walk5, with active and completed checkpoint witnesses.
The policy can now [preempt local movement with combat](re/ORIGINAL_NATIVE_COMBAT_HANDOFF.md)
through the actual native priority/cleanup path.

The module policy declares one authored hostile NPC and the controlled player.
The Native owner also responds to a recorded original fight focus after an
actual provocation. Declaring the owner alone does not create hostility. Original
faction/KOS discovery, threat selection among players and general NPC AI remain
separate work.

## Module configuration

```ts
nativeCombat: {
  profile: 'declared-source-native-combat-v1',
  actorId: 'the actual imported Source NPC path',
},
pcMotion: {profile: 'selected-source-pc16086-private-walk-v1'},
nativeCombatAi: {
  profile: 'module-hostile-player-v1',
  sightRangeTiles: 20,
  thinkGameMs: 250,
},
```

`nativeCombatAi` is optional. Its three fields must be plain own DATA: sight is
an integer1..30 and the interval is100..5000 game milliseconds. Configuration is
detached/frozen per server and participates in content identity. Accessors,
proxies, unsupported profiles and declarations without an actual native startup
profile are rejected before reading their values.

After a production build, the experimental server CLI accepts
`--source-native-combat SOURCE_ACTOR_ID --source-pc-walk --source-native-ai`.
The AI flag selects the20-tile/250-game-ms policy above. A JSON authority config
can select other admitted values. Electron accepts the same explicit options:

```sh
npm run start:built -- --source-pc-walk --source-native-combat "$SOURCE_ACTOR_ID" --source-native-ai
```

`SOURCE_ACTOR_ID` is the actual imported NPC path in the selected converted
dataset. That dataset must contain the admitted Source combat/motion content.
Both `--source-native-combat=PATH` and the separate argument form work. The
desktop validates and freezes its copy, forwards it only through private child
IPC, and rejects combining it with the separate Source NPC agenda/motion owner.
No renderer request or session descriptor can select or change these policies.
This remains a developer opt-in rather than a campaign-wide hostility setting.

### Shared wounded retreat

Set `nativeCombatAi.retreatAtHealthPercent` to an integer from 1 to 99 in
the JSON authority configuration. This applies the same health threshold as
the Combat workshop to the NPC already loaded and enrolled for Native combat.
The server uses the actor's current resource maximum and records its initial
tile as the post. Below or at the threshold, an idle actor away from the post
can request an ordinary return route. A committed swing or movement finishes
under its existing owner. If the post is blocked the actor waits. At the post
it can defend itself against a visible adjacent opponent.

The local compatibility replay used a deliberately wounded checkpoint with a
real imported NPC. It verified that the actor finishes an outbound move,
chooses to return, restores the active return from a checkpoint, and reaches
the exact original post. The NPC's loaded health fields stayed intact.
This option covers the declared Native actor. An independent body-only NPC
still needs an attack/movement owner before it can use this combat policy.

## Decisions and execution

`NativeCombatDecision.ts` exports readable, pure policy helpers through the
shared AI entry point. Existing movement AI continues to use the same Utility
and BT library; this adapter delegates execution to the native graph.

| Intent            | Gate                                                                                                                                    | Result                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `continue-native` | Pending work, committed combat, or movement without an eligible visible enemy                                                           | Preserve its continuation; issue no duplicate request                                   |
| `attack`          | Conscious enabled actor/target, same map, permitted Heartbeat, visible within the module range; native idle or admitted local movement7 | Run the small permission/recheck/request tree; native priority3 can interrupt movement2 |
| `wait`            | Otherwise                                                                                                                               | No action or mutation                                                                   |

Visibility uses the existing conservative tile ray and current door opacity,
including corner-side checks. This is a modern module policy, not a claim of
original perception, concealment or faction parity. The native request still
runs its own authoritative Source, resource, inventory, planning and goal checks.

The attack tree invokes the actual WillKos22 attachment, when present, with
the target as triggerer and the NPC as attachee. `SkipDefault` suppresses the
request but preserves successful script effects. `RunDefault` leads to a fresh
eligibility read before the native request. That read observes staged Off/life
state and stationary-pose guards. A newly replaced Heartbeat cannot borrow the
old script's AI permission. Unsupported mixed teleports retain the existing
explicit fault boundary.

The script and native request run in one trusted host transaction with shared
world RNG. A native preparation failure rolls back prior script state/RNG;
publication happens after commit. Successful AI actions publish a mutation
revision so existing client/private-view staleness checks see the new state.
Client code receives no native owner, draft or executable callback capability.

## Clock, pause and restoration

Decisions occur on accepted game-clock interval boundaries, with at most one
observation per server frame. Missed boundaries coalesce. Zero elapsed time,
Pause, checkpoint IO and character creation cannot start an AI decision.

The native graph supplies long-lived commitment. The reactive tree has fresh
invocation memory and retains no other target, pose, timer, function or selection.
Restoring the saved game clock restores cadence; restoring the native graph
restores execution. There is no additional AI checkpoint schema or process timer.
Checkpoint schema68 stays current. Content identity distinguishes the AI policy
from a world without it. See [native checkpoints](re/ORIGINAL_NATIVE_COMBAT_CHECKPOINTS.md).

## Evidence and limits

Actual original-data Server scenes establish:

- Source559: normal frames autonomously request an attack at game clock320,
  advance an arrow into flight, and perform public moving-flight Save/Load.
  The probe issues zero attack requests. Pause prevents acquisition.
- Source560: a fresh server loads that genuine saved flight, restores the native
  image and ten joined domains exactly, reaches HP30->28, handles the normal
  generator, and repeats the shot to HP23 without a post-load request.
- Source563: the final runtime acquires from boot, publishes a mutation revision,
  preserves actual positions, and obeys pause/zero-elapsed behavior.
- Source561 default: a genuine native startup owner stays non-aggressive when
  no AI policy is declared. Source562 distant: a conscious actor with permitted
  Heartbeat does not acquire the conscious player60 tiles away. Its independent
  Source10 derivative changes only the map spawn to the unchanged PC template
  coordinates; parent files remain unchanged.
- Source572: the actual ordinary50ms server timer autonomously acquires the
  player and runs native attack/PC fidget continuations beyond the former
  failing clock14048 to clock23192, consuming23 common events and reaching
  PC HP28. Pause freezes the clock and teardown releases the world. The probe
  makes no attack request, clock edit or RNG edit. Its elapsed time is recorded
  separately; this is correctness evidence, not real-time speed acceptance.

Desktop testing exposed two authority defects that the earlier short controlled
frames had not reached. The PC fidget continuation omitted the original combat
mode reader's object-type query before its flags. A native voice/sound check
could request a fresh planning capture after an ART write. The PC adapter now
supplies its already-verified type15; native playback reads the actual immutable
server sound policy through the paired World/Native owners. Pose/planning
identity guards remain strict. Halt diagnostics retain bounded nested fault
reasons without inspecting entity graphs, getters or stack suppliers.

The desktop probe `--smoke-source-native-combat` additionally requires the
explicit AI options, `--show`, and a fresh absolute `--game-screenshot=...png`.
It sends native Start/Pause/Resume input and observes the public body and actual
atlas/frame/offset. Its pre-click reads do not depend on animation frames, and
it never requests absent atlas frames. Final desktop visual acceptance is still
open: the latest graphical run lost its GPU/WebGL context before completing the
check. Its failed receipts remain preserved, rather than being counted as a pass.

Each scene tears down all entities, archives and timers. Source-hash receipts
are in `local-data/test-results/2026-11-04-native-ai-*.json`. Source561's earlier
distant attempt used a dataset that already had the adjacent spawn and failed
its setup assertion; Source562 is the corrected distance evidence.

The original hook gate is byte-checked against the protected executable at
`004AE169..004AE188`: script point0x16 calls00441980, and zero skips the KOS
branch. Reviewed Ghidra exports identify target/observer argument roles and the
no-script default of1. Private evidence is in
`local-data/research/2026-11-04-native-ai/primary1/report.json`. This is executable
and existing Ghidra evidence; no new Wine behavior comparison is claimed.

The scenes use owned Source placements and a declared test seed, with accepted
paused future wall timestamps for controlled frames. They establish autonomous
requests, resumed gameplay and lifecycle behavior, not real-time performance,
retail hostility parity, multi-actor combat, pursuit, player death/cleanup or
client visual acceptance. The ordinary-timer evidence also makes simulation
speed a concrete follow-up: this Source scene advances slowly under the capped
runtime. Those remain subsequent gameplay work. The final focused regression
selection has28 passing cases; the earlier combined test-source TS compilation
hit its1GiB focused data ceiling, so changed files and engine types are checked
separately at that ceiling. The subsequent integrated production build passes
the complete type-check/build pipeline under its existing production limits,
including all2411 script modules (2399 retail and12 owned examples).

## Recorded Source provocation (state409)

A real theft notification can now lead to combat without `nativeCombatAi`.
After the existing Source response records Fighting and its PC focus, the server
observes original `4AAB00`: fleeing and surrender take precedence over the
Fighting flag. The paired private World, Server and Native are authenticated
before any Source or service observation. A copied response projection is not
an execution capability.

The separate `retaliate` utility candidate requires conscious enabled actors,
permitted Heartbeat, the same map, and that actual recorded focus. A committed
Native action retains priority; Source idle2 and admitted local movement7 may yield. Its
small behavior tree rechecks eligibility and invokes the real fighting owner.
A faster module pulse cannot rediscover that focus between retaliation
boundaries. It does not apply the module sight threshold or run WillKos22 again: original
`4AC6E0` reaches `434B00` without that discovery hook. Native construction,
pathfinding, animation and damage still enforce their own checks.

The fighting operation performs real equipment maintenance and clears its fresh
`0xc0`/`0x80` dirty bits. It uses `4AC180`, `4AC6E0` and `4AC910`, including the
one-shot `0x40000000` clear before reading raw Throwing investment. Reached
unsupported tactical throws or retreats fault the transaction; they are not
silently replaced with ordinary attacks. This is the hybrid controller's
fighting action, not a complete port of original immediate-AI recovery,
consumables, spell selection or target discovery.

Retaliation observes saved game-clock boundaries every 250 game milliseconds, coalescing missed
intervals. This interval is a modern scheduling choice. Pause and existing Native
commitment still apply. The new runtime policy participates in content identity;
older content identities are rejected rather than patched during load.

Fresh original-data evidence (`native-retaliation3777-commit`) uses the unchanged
retail guard and locked Door, with module hostility disabled. The real Source
notification, turn and melee frames reduce PC HP 30 to 25. NPC flags change from 66 to 3 after the actual response and maintenance. `restore3778` restores
all 24 recorded views, active combat, focus and HP 25 in a fresh process, advances
nonzero time and saves again. The final commit probe also advances a genuine idle frame before provocation
and verifies that it creates no hostility or attack. Both runs have zero
unexpected diagnostics and
clean teardown. The preceding actual approach passes 25 checks without Source
pose or inventory overrides. The diagnostic skill adjustment selects the theft
success branch; ordinary skill success rates, normal client targeting, rendered
presentation, Wine comparison and real-time performance are not certified by
these checks.

`undo3773` independently drains the actual queued turn through common animation
boundaries, then prepares the real fighting request. Discard, a late fault and
apply/undo restore 25 state views, including equipment flags, RNG, the Native
payload and common allocation. Retry commits the Native attack while leaving
HP 30 unchanged until its animation executes. This run also tears down cleanly
with zero unexpected diagnostics.

## Source tactical retreat (state410)

The hybrid fighting action now calls the original `4AC7B0` retreat kernel through
the genuine Native planner and `433C80` run-to constructor. There is no direct
position setter or substitute route. The private World/Server/Native invocation
owns the NPC flag writes; Source observations and copied claim data grant no
mutation permission.

| Reached original branch                                                                 | Behavior                                                                      |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Closer than the combat separation entry (D16, index 15), original 1-in-20 draw succeeds | Set `0x50000000`, then run the retreat action                                 |
| Backing off and still too close                                                         | Use the original `0x800` solver and queue goal 4 to its rewritten destination |
| Adequate separation or failed search                                                    | Clear only `0x10000000`                                                       |
| Ordinary queued-move refusal                                                            | Retain the retreat flag                                                       |
| Fighting resumes                                                                        | Preserve the separate tactical-throw check and its `0x40000000` clear         |

The controller retains a running retreat. After arrival it can reassess the
saved fight focus, clear the retreat bit and attack again. Source idle 2 and
admitted local movement 7 may yield to retaliation; module KOS keeps its separate
permission and commitment facts. Content identity now records policy v2.
Checkpoint schema 68 remains unchanged.

The positive witness is explicitly an **owned mod fixture derived from original
data**, not an unmodified retail guard. The current declared guard uses packet 4,
whose combat separation is zero, so it cannot naturally enter this branch. The
fixture changes only its AI packet to the original bowman packet 10 before World
creation, then rebuilds the dependent content hashes. It changes no RNG seed,
stats, positions, geometry or ART. The base dataset remains unchanged. Expanding
Native admission to other retail NPC profiles remains work.

In `owned3799`, genuine fighting decisions consume the original saved RNG.
The scenario cancels ordinary attack requests through the real owner between
attempts; its sixth draw is 1. Discard, a late fault and apply/undo restore all 25
checked views. Retry commits the actual flag change and queued run-to goal 4. A normal
zero-elapsed server frame synchronizes the other services before saving.

`move3800` restores that queued run in a fresh process. Actual 100 ms frames move
the actor from LOCATION `[90220,84131]` to the planner's `[90217,84131]`.
Frame 22 clears the retreat bit (`0x50000003` to `0x40000003`); frame 23 performs
the normal tactical check and requests attack 18 with flags 3. Public save succeeds.
`restore-arrived3804` independently restores the new pose, cleared retreat bit,
active attack and all 24 captured views, advances nonzero time and saves again.
The accepted runs report zero unexpected diagnostics and clean teardown.

This demonstrates original fighting-kernel selection, authoritative movement,
rollback and persistence under the owned packet configuration. It does not
establish general NPC AI, unmodified retail ranged-NPC coverage, client pixels,
Wine comparison or real-time performance. Populated tactical throwing, full
recovery/consumable/spell selection and ordinary mode 2 flee/surrender still need
further integration.

### Source17092 resource and movement-stat inputs

The resource owner now admits an explicitly declared Human NPC17092 with the
ordered effect/cause pairs `(77,2), (64,0)`, zero poison, zero Critter/Spell flags
and complete canonical prototype/instance inputs. Effect77 subtracts 2 Strength,
adds 4 Intelligence and adds 2 Constitution. The complete effect row is checked;
extra effects, reordered causes and later source replacement remain unsupported.
The public resource profile is `original-npc77-64`.

This enables HP/fatigue maxima, initial effective Strength, the existing scoped
NPC stat/skill readers, and immutable movement-stat terms. The new motion-term
profile is `original-source17092-motion-stat-terms-v1`: Human Dexterity clamps to
1..20, both effect causes remain present, and neither row contributes Speed11.
The original raw stats and damage seeds remain unchanged. Canonical mutable
resources, RNG and transaction rollback keep their existing owners.

Private original-data intake evidence `retail3835.json` covers the three actual
NPC17092 MOBs in `PSchuylers Lev 3-fixed`, their original prototype, effect/AI
tables and all six referenced inventory identities. It checks real Manager,
ScriptEngine and Resource allocations, resource snapshot restore and cleanup.
The source GUID suffixes and observed values are:

| Source GUID                            |    HP | Fatigue | Effective ST | Effective DX |
| -------------------------------------- | ----: | ------: | -----------: | -----------: |
| `6A6A451B-0704-11D4-8F1D-00E02920220C` | 39/39 | 111/115 |            5 |            7 |
| `6A6A451C-0704-11D4-8F1D-00E02920220C` | 25/25 |   43/47 |            5 |            7 |
| `6A6A451D-0704-11D4-8F1D-00E02920220C` | 25/25 |   43/47 |            5 |            7 |

The two ranged NPC17092 MOBs in the main overworld have `NoFlee` and are explicitly
refused by this narrower resource profile. The intake harness does not admit
Native motion, equip items, render ART, load the Schuyler map or exercise spells.
The runtime integration below now joins this reviewed Human profile to the
attack planner and Source/Native owners. This does not admit arbitrary Human
variants or establish playable ranged combat for the original Schuyler actors.

Regression `2026-11-08-npc17092-retail-regression3842.json` independently restores
the existing 3,420-entity retail combat scene under the new code. All 24 captured
state views restore, an actual frame changes PC HP from 25 to 21, and a public
checkpoint saves successfully with zero unexpected diagnostics and clean teardown.

### Byte-backed Human robe clips

Source17092 can now seal its initial Human/male/robe/no-shield ART family through
`rules/OriginalSourceAttackMotion17092Assets.json`. Manifest version4 contains
exactly seven suppliers and seven roles. The public content profile is
`source17092-attack-motion-art-v1`. The server captures this declaration in its
initial loading window, rejects an actor from another prototype family and rejects
simultaneous 17208/17092 manifest declarations. Existing 17208 manifests and their
content-identity prefix retain their previous behavior.

| Role               | Original FPS | Frames per direction | Action frame | Source flags |
| ------------------ | -----------: | -------------------: | -----------: | -----------: |
| Unarmed stand      |            6 |                    1 |            0 |            0 |
| Unarmed walk       |           17 |                   10 |            9 |            2 |
| Unarmed run        |           20 |                   10 |            9 |            2 |
| Default stand      |            5 |                    5 |            4 |            0 |
| Default throw      |           11 |                   11 |            4 |            0 |
| Default attack     |           10 |                    9 |            6 |            0 |
| Default low attack |           10 |                    7 |            5 |            0 |

The private `retail3871.json` content witness uses the unchanged original Schuyler
sector and complete 30-MOB census, with 251 real Manager allocations. It seals the
actual 17092 actor at native LOCATION `[96,75]`, checks the original seven ART files and
validates every atlas against original pixels, all four palettes, all eight
directions and signed frame deltas. The content remains readable after its
initial capture closes; teardown retires all allocations. No Native owner,
original arrival, rendered scene or playable combat is claimed by this witness.

The complete source-metadata projection explicitly retains unresolved family14
ART words on Trap26026, Trap26024 and Trap26020 as `UnsupportedOriginalArt`. These have no
invented filename, atlas or ART-existence verdict. The strict renderable-region
export rejects them, so this source-metadata fixture is not a runnable map module.
Trap presentation needs original-engine investigation before full map acceptance.

The supplied archive also lacks `art/critter/hmm/hmmrbxib.ART`, which the current
original-name resolver requests for bow walking in this robe family. Bow roles
are outside the new seven-role profile; an unknown role still reports unsupported.
No substitute or missing-file fallback was added. Original VFS/Wine investigation
is required before claiming that case.

Authored tests verify the versioned role set, source flags/action frames, Human
body restrictions, reordered/wrong-family rejection and the existing ownership,
pixel/delta, lifetime and identity checks. The runtime integration below adds
Native attack/planner admission for the reviewed profile. Spellcasting and full
gameplay integration for the original 17092 actors remain subsequent work.

Retail regression `2026-11-08-human-motion-retail3869.json` restores all 24 checked
state views in the existing 3,420-entity scene under the new code, advances a real
combat frame and saves again. It retains PC HP21, reports no unexpected diagnostics
and tears down cleanly. This tests the existing Native actor; it does not upgrade
the new Human content fixture to a gameplay witness.

### Human NPC combat runtime

The Source input, attack planner and running-fatigue services now accept the
reviewed Human17092 recipe. `OriginalSourceNpcCombatProfiles` centralizes the
prototype/resource/planner relationship and checks complete ordered effect rows,
causes, race, poison and relevant flags. It grants no allocation or mutation
permission; the existing World, Input, Native, inventory, resource and transaction
owners remain required. The existing 17139/17208 resource profiles are preserved.

`source-npc17092-attack-body-v1` carries the seven reviewed Human robe roles to
clients. The shared wire validator and client sprite adapter check the original
body family, palette, frame count, action frame and source FPS. Client tests cover
all four palettes, eight directions, role validation and rejection of unsupported
bow/body combinations. These tests do not establish a rendered retail scene.

The Native melee release now uses the original Backstab gate, miss-sound kernel,
combat notification and hit-effect dispatch. The notification authenticates the
currently executing release through a private Native claim before reading party
or nearby-NPC state. PC response uses the existing client-controlled combat
policy; an additional NPC witness or unsupported party effect still faults and
rolls back. Taunts follow the explicit headless policy. The post-animation tail
queries the actual selected weapon, installs the byte-backed standing animation
and runs the original repeat decision; NPCs do not acquire PC auto-attack policy.

Private evidence uses an **owned module scenario**, not an unchanged retail NPC:
the existing scene retains its guard allocation, location and complete inventory
ownership, while adopting the reviewed Human17092 stats and original robe ART.
Two retained items are unequipped, and the module explicitly declares hostility
to the PC. No theft response, retail placement or original campaign AI is assumed.

- `2026-11-08-human-combat-approach3886.json`: 25 checks, including real PC
  movement, rejected foreign-item rollback, public saving and clean teardown.
- `2026-11-08-human-hostile3899.json`: normal server AI creates an actual Human
  attack. Its first release is a miss; it commits and saves with PC HP30 unchanged,
  zero diagnostics and no retained query/planning reservations.
- `2026-11-08-human-restore3904.json`: a fresh process restores resources, script
  state/RNG, Native action, physical pose and client body profile exactly, then
  advances through the attack tail and standing pose and saves again without
  diagnostics. The supplied checkpoint is copied before the continuation run.
- `2026-11-08-human-hostile3912.json`: the preceding integration executes ten normal server
  frames from a fresh world, completes the miss and animation tail, returns to
  fidget and saves with zero diagnostics or retained query/planning reservations.

Verification of the preceding integration passes 203 focused tests, strict TS7
engine checking, changed-test type checking and the engine production build. Regression
`2026-11-08-human-runtime-retail3910.json` restores all 24 checked state views in
the existing 3,420-entity retail scene, advances combat from PC HP21 to HP16 and
saves with zero diagnostics and clean teardown.

### Human unarmed melee hits and repeated AI attacks

The reviewed Human17092 unarmed attack can now hit the PC through the selected
Native release. Private operation scopes bind the executing release, original
combat context, World, Source inputs, actual attacker/target and transaction.
An object-shaped combat packet or a retained callback does not grant execution.
Melee has its own authenticated route; it does not borrow a projectile owner.

The original `4B3770`/`441980` order dispatches Attacked26 on the attacking NPC,
with the PC as triggerer, before damage preparation. Its scalar result does not
veto the hit. The shared PC damage core separately honors TakingDamage23, reads
all five resistance channels, stages HP/fatigue/poison and timers, and preserves
rollback. The ranged entry retains its own projectile and weapon requirements.
The supported successful hit also runs the original authoritative hit-effect
allocation path; no rendered-pixel claim follows from that server witness.

Damage uses the original `4B6680` roll and saved RNG. The Source damage bonus
derives from effective Strength, the original trait threshold, both effect
causes and the stat9 clamp of -50..50. The reviewed Human has effective ST5 and
bonus -2. `4C6510` is a verified constant100. The unarmed `4B5580` material branch
reads current attacker HP even for flesh, whose injury amount is zero. Positive
material injury still faults until its actual HP-damage/report owners are added.
Nine cached Ghidra function bodies were independently byte-matched to the
protected original executable; the stat9 table bounds were checked there too.

Module-hostile AI now allows the actual idle Fidget2 goal to yield to an attack,
alongside admitted Walk7. Previously the first attack could return to idle and
prevent further attacks. Native priority, cleanup, availability and visibility
checks still decide whether a request can proceed. A bounded, read-only last
release diagnostic publishes only after commit and records skill chances,
rolls, armor, lighting and damage. It is session diagnostic data, not saved state
or an execution permission.

Private runtime evidence retains the owned module and unchanged original Human
stats, skills and RNG. Public checkpoint continuations advance normal game-clock
frames; they do not manufacture successful rolls. Saved generated entities also
retain their actual seven inventory children, giving 3,428 restored entities.

- `2026-11-08-human-chunk3944.json`: repeated normal AI attacks reach a successful
  unarmed hit. Melee chance25 rolls11; the PC's Dodge chance is zero. HP changes
  from30 to27 and fatigue from30 to28. The five rolled channels are
  `[3,0,0,0,2]`. The action saves with zero diagnostics, no query/planning
  reservations and clean teardown.
- `2026-11-08-human-hit-restore3952.json`: a fresh process restores the hit's
  resource, Script/RNG and Native state hashes exactly, along with physical pose
  and the client Human body profile. Two normal frames continue the action and
  timers, then save again with zero diagnostics and clean teardown.
- `2026-11-08-human-melee-retail3958.json`: the existing 3,420-entity retail scene
  restores all24 checked state views, advances a combat frame and saves. PC HP16
  remains16 in that frame. This is a restore/continuation regression, not a new
  damage witness; the owned Human run above establishes the new hit.

Verification passes 229 focused tests in ten fresh bounded processes, strict
TS7 engine checking, type checking of all five changed test files, and the
engine production build. The weapon test file also passes after its final CTS
generic-syntax correction. A pre-existing NULL SCR60 assertion expected an
unused shared-data store to be materialized; the same failure was reproduced
against the pre-change runtime, and its expectation now matches lazy shared
module data. No SCRIPT60 damage behavior was changed.

This remains an owned server scenario, without original Schuyler gameplay,
rendered/Wine comparison or real-time performance acceptance. Equipped melee
spell/durability tails, critical transformations and critical actor sound,
positive material self-injury, nonzero Backstab, further NPC witnesses,
sleep/rest transitions and first PC combat entry remain explicit gaps. Bow
walking and unresolved Schuyler Trap ART remain outside this slice. NPC spells,
consumables, ordinary PC skill/tool actions and campaign/coop/MMORPG coverage
still require further integration.

### Equipped melee integration and the critical-miss boundary

Source17208 motion manifest version5 adds six Dagger roles to the existing
thirteen roles. The actual installed `arcanum1.dat` supplies all four distinct
dagger clips. The unpacked ZIP lacks the Walk and AttackLow files; that archive
is not a complete substitute for the installed game. Run and Throw retain their
original Unarmed suppliers. The complete manifest has nineteen roles and fifteen
distinct ART suppliers, with all four palettes, eight directions, pixels and
signed deltas checked during capture.

| New clip         | FPS | Frames per direction | Action frame | Source flags |
| ---------------- | --: | -------------------: | -----------: | -----------: |
| Dagger Stand     |   5 |                    4 |            3 |            0 |
| Dagger Walk      |  17 |                   10 |            9 |            2 |
| Dagger Attack    |  10 |                    5 |            3 |            0 |
| Dagger AttackLow |  10 |                    5 |            3 |            0 |

The shared body validator and client sprite selection now accept these Dagger
roles for the reviewed17208 body. The Human17092 profile keeps its existing
restrictions. Authored client checks exercise every dagger frame and direction
without advancing an independent client animation clock. The native speed
reader now admits original Melee2 training as well as Bow0 through the actual
Source slot and `4C60C0` bit layout. Natural-attack training and throwing/firearms
timing remain separate paths.

The selected release can dispatch equipped Hit7/Miss8 and critical item events
through the actual worn item, Source allocation, Script binding and current
transaction. Attacked26 retains its distinct attacker/triggerer order. Script
scalar returns do not suppress these original notifications. Worn-item spell
tails preserve the original target/attacker slot order and conditional third
dispatch for the selected weapon; populated item spells still need their spell
execution owner. Ordinary empty weapon impact definitions use the existing
captured weapon-effect content rather than an unarmed substitute.

The new equipped `4B5580` numeric branch preserves material6's difference from
the unarmed case, signed complexity arithmetic, `ITEM_USE_AID_FRAGMENT` category
selection and original read order. Positive injury still requires item HP,
destruction, report and retaliation owners. Flesh produces no positive wear.
Fourteen cached Ghidra raw bodies, including weapon speed/training, item spell
tails and the fragment selector, were independently matched to the original EXE.

The owned dagger scenario uses actual prototype6049 and the existing17208
Source stats, position and complete inventory ownership. Its raw MOBs attach two
owned TS witnesses to the item events and Attacked26. Full converter/census and
social-catalog rebuilds retain reciprocal item ownership, including the original
Inventory flag. The witnesses distinguish PC source identity `16086.json` from
the `playerObject` character identity `0`.

- `2026-11-08-dagger3990.json`: ten normal frames witness a real Miss8 call,
  byte-backed dagger attack/standing frames, repeated requests and public saving.
  PC HP stays30. No diagnostics, outstanding reservations or teardown errors.
- `2026-11-08-dagger-chunk3992.json`, `dagger-chunk4000.json` and
  `dagger-chunk4001.json`: public save continuations restore resources,
  Script/RNG, Native action and item counters exactly. Further misses commit and
  save without diagnostics. Stats, skill investment and RNG seeds are unchanged.
- `2026-11-08-dagger-diagnostic4009.json`: deterministic replay of the next
  failure confirms a critical miss, flags `0x5000e`, retargeting the context from
  the PC to the attacking NPC itself. The current melee operation guard rejects
  this retarget. This is an unfinished engine path, not a successful dagger-hit
  witness. The preceding checkpoint is preserved; no failed attack was skipped.

The next combat work must authenticate that genuine self-targeting invocation
and supply the main NPC's HP/status/critical-effect and AI-response owners.
The existing PC damage coordinator and separate defender owner cannot be
borrowed for it. The witness scripts also need to admit the original self-hit
operands in a fresh content version; their current assertions deliberately
describe NPC-to-PC events. Successful equipped hits and critical self-hits remain
unverified. AI logs now retain bounded nested causes alongside the outer query
error.

Current-code regression `2026-11-08-equipped-melee-human4010.json` reproduces the
existing ordinary Human unarmed hit, HP30 to27, and saves with zero diagnostics.
`2026-11-08-equipped-melee-human-restore4012.json` restores its resources,
Script/RNG, Native state, pose and client profile, continues two frames and saves.
`2026-11-08-equipped-melee-retail4013.json` restores all24 captured views in the
existing3,420-entity retail scene, advances HP16 to13 and saves. All three runs
teardown cleanly with unchanged inputs.

Verification passes237 focused tests in29 fresh bounded processes, strict TS7
engine checking, changed-test and owned-witness type checking, separate
declaration emission and the engine production build. Full-suite and rendered
acceptance are not claimed. A CPU profile of load/restore/two frames records
19.2% sampled self time in GC and repeated metadata validation among the costly
functions; it is not a steady-state FPS benchmark. Performance remains work.

### 2026-11-08: armed hit, impact weight and self-hit foundation (state416)

The owned 17208/6049 dagger scenario now witnesses a normal equipped hit:
`2026-11-08-chunk4034.json` advances PC HP30 to28 and FT damage to1.
The actual weapon Hit7 and actor Attacked26 attachments each run once. The
weapon also records15 ordinary misses. The public checkpoint contains the
actual PC type8 Fatigue and type7 Resting events. No stats, skills, RNG, failed
rolls or save content identities were edited.

The missing impact-sound weight port now uses the actual item type, weight59,
magic adjustment5A and the existing aptitude calculation. This preserves the
original material fallback and its RNG calls even with muted playback.
Cached Ghidra461370 belongs to the verified executable hash; a live disassembly
checks its operand fields, calls and return boundary. Twenty other cached
function bodies, including4A84F0/4A8570/4A88D0, byte-match the same executable.

The genuine critical-miss transformation may keep the original selected PC in
metadata while changing the damage recipient to the attacking NPC. Native
claims now preserve both identities and admit that change only after the
executing callback actually runs4B6410. The separate primary-actor health
operation stages nonfatal HP/FT/zero-Poison changes, TakingDamage23 and Resting
state. Merely possessing the running-fatigue coordinator does not grant an HP
write. The primary actor's Resting dispatch and checkpoint validation are wired
to that same Server-created owner.

The self-hit immediate-AI adapter preserves4A8570's order: eligibility checks,
combat16 then15 (including a NULL focus), then the real current-goal priority.
Executing Attack19 has priority3 and takes the original early return before
equipment, injury recovery or target selection. Lower-priority paths remain
explicitly unsupported. Damage, AI and item tails use sequential Source read
scopes; the initial4020 diagnostic caught and rolled back a nested read.
Critical actor sound and recipient-specific equipment/material queries retain
the original identities and ordering.

Runtime acceptance is bounded:

| Scenario            | Current-code evidence                                                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Owned dagger        | 4026/4029/4033/4034 continue110 normal frames, preserve the public RNG/checkpoints, and witness HP30 to28; no successful self-hit yet                                    |
| Armed-hit restore   | 4037 restores exact resource, Script/RNG and Native hashes plus pose/body profile, advances two frames at HP28 and saves again                                           |
| Owned Human unarmed | 4035 restores the previous genuine world, witnesses HP30 to27 and saves; the genuine Native owner rejects out-of-callback field/critical access before foreign suppliers |
| Existing retail     | 4036 restores24 captured views, advances HP16 to13 and saves                                                                                                             |

All seven successful scene processes teardown with zero diagnostics and
unchanged pinned inputs; the owned fixtures also check query and planning
reservations. They run
sequentially with512 MiB heaps/8 MiB semi-spaces under the existing limits;
the largest sampled child RSS is706472 KiB.

Verification passes256 focused tests in14 fresh processes, strict TS7 engine
and changed-test checking, separate declaration generation and the production
engine build. The two private witness sources have a strictly checked4032
candidate; all2404 compiled modules byte-match the preserved4018 runtime
fixture. Their source identities differ, so the old manifest and its saves stay
intact. No save migration or identity patch was performed.

Successful critical self-damage, its checkpoint restore and actual primary-NPC
Resting execution remain unverified. The original4020 critical-miss run reached
the staged damage path but failed on the subsequently corrected nested read;
the later unmodified RNG sequence has not produced another self-hit. Critical
status/equipment effects beyond damage multipliers, fatal/unconscious primary
damage and the foreground damage-overlay owner for an ordinary self-hit are
still missing. Full-suite and rendered acceptance are not claimed. The next
combat replay should continue the saved4034/4037 world without skipping rolls.

### 2026-11-08: self-damage, original foreground scale and PC critical damage (state417)

The original critical-miss retarget now completes a witnessed self-hit in the
owned 17208/6049 dagger fixture. Actor HP falls from 52 to 51 and FT damage becomes 6;
the selected PC stays at 28 HP. Hit7 and Attacked26 each record one self-targeted
invocation with the actual weapon/attacker/recipient identities. The accepted
self-hit has hit/self flags set and the critical-effects flag 4 clear. This
verifies ordinary damage after 4B6410 retargeting; it does not establish every
critical self-hit effect.

The startup Native binding enrolls its actual primary NPC as an additional
damage-effect recipient. Admission authenticates its private World binding,
original Source/PRO identities, allocation, resource profile, CurrentAid and
Source light owner. A saved ID cannot enroll an actor. The original 7/7/4 word
store retains the NPC's own foreground damage effect and flag ownership. Native
Goal 45 can finish beside the executing main attack through the real header 8 and
priority rules. Cleanup uses the returned post-interrupt state rather than the
earlier frozen goal state. Projectile destruction retains its separate genuine
excluded-target check.

The witnessed 4CCF70 autoscale result is code 1. The byte-matched original drawing
table maps it to 63 percent. Server metadata, checkpoint validation and detached
client playback now support that code. Extra Source NPCs remain damage-only
presentation recipients; this grants no generic spell target or state writer.
Actual HasOverlays/HasUnderlays values come from the pool's owned words. All
other original flags remain exact, and unknown or missing owned flags fail the
Source review. Negative runtime controls restore the exact flag membership
before a healthy retry.

PC critical damage now calls the original 4B5F40 transformation through the
executing melee callback. Field 0xe3 is read from the real admitted PC Source
recipe and its captured loader projection, with Resource and allocation closing
reviews. Missing intake fields, late equal additions, foreign allocations,
accessors and caught-read rollback have focused tests. There is no unowned
prototype/default fallback. Original 4B4390 damage flags 20/10/08 apply triple,
double or signed32 one-and-a-half damage in original priority order. Other
status/equipment flags still require their own original owners.

The final API is the frozen 4084 bundle. Verification artifacts are local under
`local-data/test-results/`:

| Scenario                                         | Evidence                                                                                                                                                                                                               |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actual self-hit                                  | `2026-11-08-chunk4077.json`: unchanged 4034 checkpoint/RNG, actor 52 to 51, PC 28 unchanged, FT damage 6, Hit7/Attacked26 self counters and saved 63-percent foreground play                                           |
| Active-effect fresh restore and continued combat | `2026-11-08-self-cleanup4081.json`: exact resource, Script/RNG, Native and overlay restore; negative flag controls; 12 normal frames; PC critical damage 28 to 24; own effect and Goal 45 retire; public save succeeds |
| Completed-effect fresh restore                   | `2026-11-08-self-restore4082.json`: restores the completed state and exact hashes, verifies the cleared physical overlay flag, advances two frames and saves again                                                     |
| Existing retail                                  | `2026-11-08-self-melee-retail4085.json`: the 3420-entity scene restores all 24 checked views, advances PC HP 16 to 13 and saves with the original projectile cleanup policy                                            |
| Independent Human regression                     | `2026-11-08-self-melee-human4074.json`: prior 4068 API restores the unchanged 17092 original-npc77-64 fixture and witnesses unarmed HP 30 to 27; its inherited Dagger log labels are historical                        |

These accepted scenes finish with zero diagnostics, clean teardown, unchanged
pinned inputs and no remaining query/planning reservations. Existing public
checkpoints and RNG are used without stat/skill edits, skipped rolls, save
migration or patched content identities. The private 4018 script manifest and
its 2404 compiled modules stay intact.

Verification passes 460 focused cases in 25 separate capped processes, TS7 strict
engine checking, changed-test checking, separate declaration generation and the
production engine build. Twenty cached Ghidra function bodies are independently
byte-matched again to the protected executable. The autoscale body and original
scale table also have byte-backed evidence. TS7's single-threaded check fits the
existing 1-GiB data ceiling; the earlier parallel check's allocation failure was
investigated without raising the caps. Scratch and logs remain in `local-tmp/`,
and heavy jobs run sequentially.

The engine remains an opt-in original-data slice with explicitly authored
module hostility. PC Constitution saves when reached, further critical
status/equipment effects, fatal/unconscious damage, lower-priority original idle
construction and actual primary type 7 Resting execution remain subsequent work.
Full-suite, rendered Electron/Wine comparison, campaign coverage and general
multi-actor/multiplayer acceptance are not established by these checks.

### 2026-11-08: player Constitution saves and native stun rules (state418)

The executing melee critical callback now supports the actual selected Source
PC's Constitution saving throw. Current Constitution comes from the genuine
Resource/Progression owner, including canonical purchases; the immutable raw
Source seed remains unchanged. The Human minimum/maximum are independently
queried original values, 1 and 20. Captured DATA, allocation, progression and
closing checks reject foreign actors, copied state, accessors and caught-read
faults. The supported profile remains neutral PC16086 with the existing
background/poison/effect restrictions.

The original 45F060 order is preserved: current Constitution, maximum, minimum,
then the saved RNG and signed32 comparison with the modifier. Native release
diagnostics now retain detached saving-throw scalars without repeating reads
or RNG calls. Successful diagnostic publication follows the gameplay commit.
Three original function bodies and the two actual stat-table cells were
independently byte-matched to the protected executable.

Natural replay reaches the next missing operation. After another 20 normal
frames reduce PC HP 24 to 22, the updated engine completes 20 further frames and
saves. A subsequent replay reaches a failed PC Constitution save and damage
flag 0x40. The original critical-status guard then stops at stun application.
This is evidence that the saving-throw path is reached, not accepted stun
playback. No stats, hit chance, RNG seed, failed rolls or save identities were
patched.

Fresh Ghidra exports cover 4357B0, 4CBB80, 435A90 and seven goal 57 callbacks on
independent copied projects. Original executable/project inputs remain intact.
The 512-byte table at 005AC7D0 was also read directly and matched in tests.
`OriginalStun.ts` now implements the numeric request, begin/update animation,
cycle completion and cleanup rules through named host ports. It grants no
actor, slot, CurrentAid, flag or scheduler authority. Important original rules
include priority 4 interruption, goal 57, animation 23, `(20 - CN) / 2` signed32
cycles, the first AID write before status rejection, the real missing-clip
fallback, action/terminal-frame order and exact stun-bit cleanup.

At that checkpoint, player animation binding, native registration, checkpoint
ownership and original stunned ART admission were still pending. The PC motion
content admitted walk/run/combat-stand clips. The live engine continues to
reject stun damage until its complete runtime binding is implemented.

Local evidence under `local-data/test-results/`:

| Evidence                                | Scope                                                                                                                                          |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `2026-11-08-self-combat4090.json`       | Prior 4084 API continues 20 frames from the state417 save, HP 24 to 22 and saves                                                               |
| `2026-11-08-self-combat4095.json`       | Updated 4096 API restores exact state, advances 20 frames and saves at HP 22 without diagnostics                                               |
| `2026-11-08-self-combat4098.json`       | Natural critical hit reaches the new PC save path, then stops at unsupported stun flag 64; this is diagnostic evidence, not a successful scene |
| `2026-11-08-self-prestun4107.json`      | Saves an actual earlier pause boundary with the same upcoming critical roll pending                                                            |
| `2026-11-08-self-restore4111.json`      | Fresh paused process restores resource, Script/RNG, Native, pose and overlay hashes and saves again                                            |
| `2026-11-08-self-melee-retail4112.json` | Current-code 3420-entity regression restores all 24 checked views, continues HP 16 to 13 and saves                                             |

All accepted scene processes teardown cleanly with unchanged pinned inputs.
Verification passes 479 focused cases in 26 fresh capped processes, TS7 strict
engine and changed-test checks, separate declarations and the production
engine build. The 13 new stun-rule tests verify original branch/query order,
cycle arithmetic and the complete table; they do not certify World integration.

A bounded CPU profile includes startup and the failing critical hit. It records
substantial GC and Source ownership-review cost; no speedup is claimed.
`profile4106.json` preserves the measured functions and the sampling scope.
Scratch remains local and all heavy jobs run sequentially under the existing
limits. Full-suite, rendered Electron/Wine acceptance, live stun playback,
fatal/unconscious handling, primary Resting and broader campaign/multiplayer
coverage remain incomplete; the overall reimplementation goal stays active.

## Stun content and common scheduler (2026-11-08)

The private PC motion declaration now accepts version 3, which adds the
original `art/critter/hmm/hmmuwxbx.ART` Stunned clip. Versions 1 and 2 retain
their previous content identities. The loader verifies the original bytes,
resolver, metadata and every palette/rotation atlas against the decoded ART.
The clip has 8 frames, 6 FPS, action frame 7, 8 rotations and 4 palettes. All
64 original frame motion deltas are zero. These facts describe this captured
Human/Male/Underwear asset, not a general rule for other actors' animations.

A fresh copied data candidate contains the 66 added files; the original data
and earlier checkpoints remain intact. None of the additions collide with
entries in its five converted archives. The genuine World/Server/Native pair
can read the admitted stun metadata through `readAuthorityOriginalPcStunArt`.
This read provides no CurrentAid writer or mutable animation owner.

`OriginalStunGoalRun` interprets goal 57 through named callbacks and preserves
individual callback/control boundaries, the signed cycle counter, native
delays, termination and interruption cleanup. Reached get-up/unconceal child
stacks still refuse until their actual owners exist. The common scheduler now
has a separate `stun` lane. Its interval and termination-path writes require
the actual selected stun cell, and preserve physical slot history. Scheduler
tests cover rollback, foreign/stale keys, pause, ordering and restore. These
numeric tests do not establish live gameplay acceptance.

The earlier cleanup port names were also corrected: `410060` checks map
object teardown, and `45EDE0` checks the concealment flag. Cleanup chooses
animation 5 (concealment fidget) or animation 0; animation 5 is not combat
stance. The two cached function bodies were freshly matched to the original
executable, and the animation names agree with the original `Art.h`.

`2026-11-08-stun-content4136.json` records a fresh original-data server load,
all 64 metadata/delta comparisons, refusal of a foreign Native before supplier
access, unchanged gameplay state after reads, and clean checkpoint save.
The changed content identity rejects the previous checkpoint without applying
it. `2026-11-08-stun-content4138.json` records a second process restoring the
new checkpoint's exact resources, saved Script RNG, Native image, overlay and
CurrentAid, then saving again. Both runs report zero diagnostics, clean teardown
and unchanged pinned inputs under the existing memory limits.

The next integration remains the actual PC stun registration, CurrentAid/flag
transaction, common-cell dispatch and active-goal checkpoint ownership. The
natural critical hit from the prior content set still stops at the unsupported
stun guard. It has not been replayed successfully with this new content, and
no rendered stun playback is claimed.

## PC stun runtime binding in progress (2026-11-08)

The melee damage coordinator now routes reached critical flag 0x40 to the
actual World invocation. The current no-wear PC profile checks all nine worn
slots, performs offline priority-4 interruption, initializes goal 57 with the
current Constitution cycle count, allocates a separate common stun cell and
stages its stun flag. Unsupported worn effects and other critical status bits
still refuse. Original forced-0 interruption now requires an explicit offline
policy; network packet branches remain unsupported.

The cell has its own allocation stamp, notification references, callback
context, event dispatch and transaction lifecycle. Begin, update, cycle and
cleanup use the original stun helpers. CurrentAid retains a distinct private
stun binding, and the centered PC motion projection admits that bound word.
The shared pose contract carries stationary stun frames; the client selects
Default/Stunned without changing equipment, follows committed frames, and
restores ordinary presentation afterward. Owned real-Sprite tests cover these
transitions and ensure the client clock cannot advance the stun animation.

This is implemented runtime code, not yet accepted live stun playback.
`2026-11-08-stun-chunk4164.json` records 20 genuine original-data frames from
the new-content initial checkpoint, ordinary melee damage, periodic public
checkpoints and clean teardown with zero diagnostics. No stun occurred in
that chunk. An earlier 100-frame attempt ended without a final receipt after
42 frames near its execution ceiling; the smaller replay preserves progress
under the unchanged limits. It is not counted as a completed run.

Active stun checkpoint capture and restore explicitly refuse until their
versioned payload is implemented. A natural critical-hit witness, complete
stun cleanup, player mutation gating, critical feedback, active save/restore
and rendered acceptance remain open. The next replay can use the genuine
checkpoint produced by chunk4164; saved content identity and RNG must not be
rewritten.

## Stun checkpoint schema 10 (2026-11-08)

The native image now includes the separate stun roster and the PC word's stun
allocation link. It preserves initial goal 57 DATA, the mutable cycle count,
callback/control process, common-cell identity, frame interval and original
operand notifications. The codec rejects missing payloads, mismatched player
references, orphan stun flags, unrelated word provenance, timer disagreement
and unsupported external/budget continuations. World restore resolves the
actual controlled PC and its allocation lease, rejoins the prepared common
scheduler cell, binds the captured Stunned artwork and installs independent
CurrentAid provenance. Apply, undo, publication and allocation release include
the stun roster.

The immediately preceding stun-free schema 9 is decoded explicitly into schema
10. Its exact old field set is required, and it cannot carry a stun flag or
new fields. This changes only the decoded DATA; it does not rewrite saved
files, content identities, RNG or object identities. Genuine World restoration
still supplies every actor, Reference and scheduler capability.

PC item-use admission now reads canonical World critter/spell flags for its
can-act check. The original prototype's zero flags cannot override a current
stun. A live stunned-player action rejection remains to be witnessed.

`2026-11-08-stun-chunk4174.json` continues the earlier combat checkpoint for 20
frames and saves. `2026-11-08-stun-chunk4182.json` restores its schema 9 state
through the new decoder, verifies unchanged resources, Script RNG, normalized
Native state and overlays, advances 12 frames and saves schema 10.
`2026-11-08-stun-chunk4185.json` starts a separate process, restores that schema
10 checkpoint with the same comparisons, advances another 12 frames and saves.
All three runs report zero diagnostics, clean teardown and unchanged pinned
inputs under the existing limits.

No stun occurred in those runs. Numeric checkpoint coverage and a quiescent
schema round trip do not prove active stun registration, playback or restore.
The natural critical-hit path, an active-stun save/fresh reload, complete
cleanup/post-fidget behavior, feedback and rendered acceptance remain open.

## Death sequence foundation (2026-11-08)

`OriginalCritterDeath.ts` now ports the ordered 45DA20 death sequence through
explicit synchronous host operations. Pending effects are trimmed before the
Dying event (12). A veto stops the remaining sequence; a successful hook is
followed by a fresh Destroyed flag check. The surviving path exits combat mode,
writes field F4 using the original second within the current minute, removes
spell participation and refreshes turn-based actor state. NPC death assigns the
killer as combat focus and schedules the separate focus-wipe timer (type 26), signed 20-percent XP calculation, ordered follower event 20
notifications and leader cleanup. The PC branch retains its separate callback.

The common tail resets the ART weapon selector, requests death goal 31, checks
the no-decay flag, schedules corpse decay, writes absolute HP damage 32000 and
dispatches worn-item death effects with the original killer. Failed goal/timer submission does not omit the
HP tail. The 435080 request writes its animation operand to initialized DATA
word 30 before registration. `patchOriginalDeathGoalAnimation` preserves the
genuine initialized DATA identity and leaves unknown padding absent.

The 45EBE0 timer driver preserves null/prototype guards, type-before-time read
order, signed game-seconds event data and native millisecond delays: 86400000
for critters and 172800000 for other objects. Original function bodies were
exported on an independent Ghidra project and matched against the protected
retail executable; the local research is in `2026-11-08-pc-death/attempt1`.

These are ordered driver and DATA tests, not live death acceptance. They grant
no actor, CurrentAid, Reference or timer ownership. The Source damage adapter
continues to reject fatal hits atomically until goal 31 playback, its actual
interruption/cancellation owners, Dying hooks, corpse timers and their saved
state are bound together. Corpse removal, resurrection and rendered acceptance
are also incomplete.

Two further original-data replays (`2026-11-08-stun-chunk4193.json` and
`2026-11-08-stun-chunk4194.json`) restore the genuine schema 10 checkpoint,
verify resource/Script RNG/Native/overlay hashes, advance 24 frames in total
and save through the public checkpoint service. Both report zero diagnostics,
clean teardown and unchanged pinned inputs. Neither witnessed stun; the latest
checkpoint retains the actual PC at 13 HP with its unchanged saved RNG.

After rebuilding, `2026-11-08-stun-chunk4206.json` restores that checkpoint,
passes the same hash comparisons, advances 12 more frames and saves with the
actual PC at 10 HP. It also reports zero diagnostics, clean teardown and
unchanged pinned inputs, without a stun witness.

## Death playback and shared scheduling (2026-11-08)

`OriginalDeathAnimation.ts` implements the six original goal 31 callbacks:
death-art selection, begin, update, blood effects, finishing and cleanup.
Selection preserves the controlled-PC field read, repeated override/existence
queries, fallback to animation 18 and the frame's independent saved ART word.
Begin preserves the recovered ART operand, the advanced-death early return,
sound ordering and the missing-clip path that sets 100 ms and the running bit.
Update marks the action frame before advancement and clears running at the
terminal frame. Finishing applies object mask `0x404` and retains the offline
controlled-PC notification. Cleanup installs the terminal frame and retains
the blocked-terrain destruction request, including its full Destroy hook.

`OriginalDeathGoalRun` executes the complete nine-state original table through
separate callback/control boundaries. It retains the initial goal DATA and
mutable frame ART separately, native delays, callback budgets, external
interruption, both cleanup passes and post-interrupt processing. Numeric
continuations can be decoded between boundaries. This is not Source checkpoint
admission: the current Source schema explicitly rejects death cells until its
payload and real runtime owners are implemented.

The shared scheduler now has a separate death lane. Only that cell's selected
event may change its frame interval or reset its termination path. The owned
playback test uses the real scheduler and callback implementations to animate,
consume four events and retire the cell. Separate checks cover wrong/stale
keys, other lanes, rollback, pause, ordering and fresh scheduler restoration.
These tests do not admit a Source actor or prove retail rendering.

The goal table was verified through the original indexed pointer
`005B044C -> 005A93D0`; its complete 512-byte identity and all six callback
bodies were matched against the executable. Registration research also
corrected the death request contract: `005A1908` receives the output animation
ID triple. The initial delay of 5 is supplied separately by `44D730`.

Live fatal damage remains guarded. In particular, `432D90` creates the real
blood object from prototype `0xFBC`, gives it an animation goal and schedules
decay. An event log or detached callback cannot replace that object's birth,
Reference, allocation, rendering and persistence owners. The selected PC's
CurrentAid and event-origin death-animation path are now bound as described
below. Fatal combat exit, Dying12, body flags, death notifications and the
corpse's saved state still require their authoritative transaction join.

`2026-11-08-stun-chunk4209.json` continues the genuine checkpoint for 12 more
frames, retains all restore hash checks and saves at 8 HP with zero diagnostics,
clean teardown and unchanged pinned inputs. It did not witness stun.

The original PC's four death ART members are now admitted by the captured
content loader through `OriginalPcMotion.json` version 4. `fallDown` (animation
7) has 11 frames at 11 FPS; `decapitation` (17) has 14 at 8 FPS; `blownOut` (18)
has 13 at 8 FPS; `severedLeg` (19) has 11 at 8 FPS. All have flags 0 and zero
raw movement deltas. The declaration retains `walk`, `run`, `combatStand` and
`stunned` and requires all four death clips explicitly. It resolves death with
weapon 0 to the original Unarmed assets, separately from Default/Stand and
Stunned. Versions 1–3 retain their existing content scope.

Every death clip verifies its raw ART hash, original selector, complete Meta,
four palettes and eight rotations, PNG indices/palette, frame keys, centers and
signed motion deltas. The bounded PC sprite manifest allowance is 1 MiB;
other authored-rule limits are unchanged. The retail v4 declaration is 112,067
bytes, exceeding the previous 64 KiB allowance. Both source bytes and converted
assets participate in captured content identity. `readOriginalPcDeathArt` and
`readOriginalPcDeathDelta` expose frozen metadata only. The Source World reader
first authenticates its genuine Native pair; none of these reads grants a
CurrentAid writer, resource mutation or common animation cell.

`2026-11-08-pc-death-content-new-v2.json` verifies the full 3,420-entity original
Source scene and all 392 death frames across eight rotations against the
retail ART. It also verifies rejection of foreign Native owners, unsupported
AIDs and a current-schema checkpoint with the previous captured asset identity,
with no state change. `2026-11-08-pc-death-content-restore-v2.json` freshly
restores the new quiescent checkpoint, including Script RNG, resources, Native
state, overlays and CurrentAid. Both runs have zero diagnostics, unchanged
pinned inputs and clean teardown. The local conversion independently verifies
all 128 palette/rotation atlas sheets; converted retail files remain private.
Seven owned-content regression cases additionally cover forged/disposed
handles, incomplete/swapped sources, rehashed pixel/palette/geometry edits,
signed motion preservation and timing edits changing identity.

## Selected PC death-animation runtime (2026-11-08)

The trusted-host `requestAuthorityOriginalPcDeathAnimation` route now performs
original `435080` on the genuine selected PC16086 and World/Native pair. It
initializes branded goal31 DATA, writes word30, arbitrates admitted prior idle
slots and allocates a common death cell with its actual five notification
references and Manager planning lifetime. The current route requires an idle,
unarmed PC outside combat. The combat-exit owner below can now precede this
constructor in one transaction; handoff from other PC actions remains incomplete.

The common dispatcher executes the original death callback/control table.
Selection, begin, advancement and both terminal cleanup passes use a distinct
private CurrentAid claim tied to the exact selected cell and callback. The
canonical word, Source Ground facts, light invalidation and common state apply
and undo together. The retained owner keeps the final pose after the common
slot is freed; loader/prototype Visual data remain unchanged. Death state is
explicitly refused by direct and public checkpoints until its complete body
and restore ownership are implemented.

`42FED0` now reaches the real `432D90` blood constructor for this admitted
path. It checks original actor flags and the captured native terrain query,
copies the actual location/offset, creates Scenery4048, registers goal0 and
schedules the native type24 timer. A separate retained death-origin proof
allows that precise callback to join Source registry replacement. The real
Manager planning leases and notification operands survive the replacement;
unrelated animation work cannot borrow that exception. The headless policy
has force-normal-death and static-blood options disabled and audio muted.

Protocol 25 source poses have a mutually exclusive `death` member carrying the
named variant, frame and weapon0. The strict decoder copies and freezes it,
rejecting conflicts with movement, Stand or Stunned. ClientEngine selects the
original Unarmed artwork and displays the announced frame. Its ordinary local
clock cannot advance it; delayed atlas loads reconcile the latest frame and
epoch. These are presentation values and grant no server state writers. The wire
protocol is now 25; older clients cannot decode the new exclusive death pose.
A previous-protocol packet is refused before reading its actor payload. Existing
protocol fixtures were updated mechanically; owned socket, AI, carrying, door
and conversation checks pass with the new version.

Four fresh 3,420-entity Source runs, `2026-11-08-pc-death-playback4399-7.json`,
`-17.json`, `-18.json` and `-19.json`, play every frame of all four variants,
then create and animate genuine blood with its two-day timer. They verify
constructor undo/retry, pause, immutable loader data and checkpoint refusal.
All complete with zero diagnostics, unchanged pinned inputs and clean teardown.
`2026-11-08-pc-death-rollback4401.json` additionally applies, undoes and retries
an actual CurrentAid callback and the combined death/blood registry callback.
That test advances the real Script clock and yields an event-loop job between
committed native boundaries; it does not synthesize actor words or lifetimes.
The final `2026-11-08-pc-death-rollback4421.json` repeats those checks on
protocol 25 and verifies that direct restore refuses retained death/blood state
before reading saved-state suppliers. The compiled runtime delta from the four
variant runs contains only those two early restore guards and protocol 24 to 25.
A fresh quiescent restore still passes on that final engine in
`2026-11-08-pc-death-quiescent-restore4424.json`.

`2026-11-08-pc-death-pixels4422.json` replays those actual Source poses through
a pooled retail-PC client replica, ClientEngine, Scene, Sprite and AssetLoader.
All 49 South-facing frames match their original palette0 ART pixels exactly
on hardware WebGL. It also verifies suppression of local frame advancement
and preservation of the loader raw AID. This is an isolated viewport test,
not a full encounter, collision or targeting acceptance result.

Fresh Ghidra exports also correct `4CBC60`: it enumerates the victim's nine
worn slots and triggers item effects with mask `0x100000`, carrying the killer
operand. It is not an XP or reputation notification. The numeric death hosts
therefore name this port `triggerVictimWornDeathEffects`. The seven complete
exported bodies match the protected executable; the separate `460520` raw
hook window is retained without claiming a decompiled function boundary.

The Source witnesses request animation on a **living** PC. Fatal HP processing
still refuses unsupported death integration. Dying12, full combat/spell/action
cancellation, corpse Flat/NoBlock flags, victim worn effects, blocked-terrain
Destroy2, critter inventory decay, external death interruption and active
body/blood checkpoint restoration remain subsequent work. Blood registration
failure also requires the pending object's full destruction owner. No lethal
encounter or complete death gameplay is claimed by these animation checks.

The rebuilt common scheduler also passes `2026-11-08-stun-chunk4233.json`: 12
frames from the saved 8-HP state, unchanged restore hashes, public checkpoints,
zero diagnostics and clean teardown. No stun occurred. A subsequent port-name
correction distinguishes `4B3F20` combat-mode exit from `4B80E0` turn-based actor
refresh; the latter is a no-op in realtime mode.

`2026-11-08-stun-chunk4237.json` then verifies the exact corrected build in a
fresh process, continues another 12 frames and saves at 4 HP. It passes the
same restore comparisons with zero diagnostics, clean teardown and unchanged
pinned inputs. No stun or death occurred, so neither active runtime path is
certified by these combat replays.

## Selected PC combat exit and death handoff (2026-11-08)

The trusted-host `leaveAuthorityOriginalPcCombatMode` now executes the original
`4B3F20`/`4B3F80` sequence on the genuine controlled PC. It reads the live combat
mode, clears `DA40000`, resolves the actual Unarmed/Stand ART, clamps an invalid
frame, performs both original CurrentAid installations and interrupts a matching
idle goal at priority 3. A PC takes `4AFC70`'s type-based early return; that helper
reads and clears the target-lock flag only for NPCs. Headless local-PC/audio
policy continues to select the original nonlocal branch. It does not emit local
UI calls, legacy packets or invent a combat-music stop.

Content declaration v5 adds Unarmed/Stand independently of Default/Stand. The
retail Unarmed clip has one frame at 6 FPS. Its raw ART and all 32 palette/rotation
sheets are verified against the existing atlas bytes; the Default clip cannot
supply its metadata. The extra source and declaration affect content identity.
Earlier admitted content is not widened implicitly.

The canonical AID owner admits this ordered exit and its actual goal2 cleanup
through an exact World/Native/draft binding. Other word families remain separate.
Cleanup reviews the private physical pose while the exit word is pending, so
ordinary/public pose queries still refuse unpublished candidates. The two AID
writes, cleanup frame/offset, common-goal cancellation, Source Ground facts,
light invalidation and render state commit or roll back together. Original
`435080` remains its own constructor, without an added combat-exit preamble.
The death caller can explicitly perform exit followed by registration in the
same transaction, as required by `45DA20`.

`2026-11-08-pc-combat-exit4440.json` loads the actual 3,420-entity Source world,
requests a real NPC attack and reaches PC combat with an animated idle goal.
The standalone exit applies and undoes exactly, including the original idle
allocation and deadline, resources, RNG, References, Ground, lights and render
state. A combined exit/death constructor also applies, undoes and retries. Its
published common clock then displays all 11 FallDown frames and creates genuine
blood. All 93,341 pinned input paths remain unchanged; teardown is clean and
there are no diagnostics. These requests animate a living PC. Fatal HP, Dying12,
spell/action cleanup, corpse flags and full body persistence are still required
before lethal gameplay can be enabled. Active movement and stun interruption
also retain their separate owners and explicit refusals.

`2026-11-08-pc-combat-exit-pixels4442.json` replays the published armed idle,
Unarmed/Stand exit and all 11 FallDown frames in one client epoch. The real pooled
retail PC, ClientEngine, Scene, Sprite and AssetLoader select the correct atlas
at each transition. All 13 South-facing palette0 samples match original ART
pixels exactly on hardware WebGL, with no runtime errors or local advancement.
This is an isolated viewport witness, not a complete combat/client session.

## Blood content, pooled allocation and references (2026-11-08)

`OriginalBloodBirthContent` verifies the complete retail blood PRO projection,
its Scenery MES selector and the selected ART closure. The original basic
prototype lookup adds 20: `432D90` requests basic prototype 4028, which resolves
to Scenery prototype 4048, native type 3. It is a separate catalog and allocator
from Projectile type 4. Fresh byte comparisons match the complete cached
Ghidra bodies of `432D90`, `4685A0` and `468860` to the protected executable.
The actual blood ART has four frames at 8 FPS, eight rotations and zero raw
movement deltas; the decoded runtime projection matches the existing retail
4048 JSON. This establishes the definition, not rendered acceptance.

`AuthorityBloodBirths` now allocates real pooled Scenery objects through the
common ScriptDraft allocation coordinator. Births retain per-instance offsets,
terrain-derived Dynamic/Wading flags and the ordered Find/world-entry/facts
and light synchronization tape. They remain outside the live entity registry,
inventory and observer delivery until the transaction commits. A late failure
restores allocations, allocator metadata, pools and RNG before delivering any
creation notification. Canonical prototype replacement and component/field
tampering revoke the allocation proof.

The reference universe recognizes a separate `blood-birth` lineage through
the actual private allocation owner. Both ordinary and native allocating
reference candidates consume the exact final Manager registration; committed
blood bodies receive native-type-3 handles and permanent ObjectID lookup.
Public lifecycle replacements, copied/foreign owners and same-shaped unowned
Scenery cannot mint that lineage. Focused tests also verify reference-apply
rollback and stale proofs after pooled-object reuse. These tests use owned
worlds and do not grant Source World, Ground or animation permissions.

The Source combat path still requires its real blood registration composition:
Ground/Find/Light and current-word owners, goal 0 playback, decay event 24,
destruction and versioned body/animation persistence. The new owner explicitly
refuses checkpoints with retained or pending blood. No fake Projectile,
EyeCandy substitute or logged event is used to bypass those requirements.
The fatal damage guard remains active while death, blood and corpse lifecycle
owners are incomplete.

`2026-11-08-blood-guard4255.json` reproduces the current unsupported damage
transition from the genuine saved 3-HP conscious PC, using the newly rebuilt
engine. It stops at the existing conscious/nonfatal damage guard on the fourth
250-ms frame. This is a failing gameplay check, with clean teardown and
unchanged pinned inputs; it does not certify stun, death or visible blood.
The original public checkpoint is preserved. Post-stop resource reads are
correctly rejected because automatic teardown has already retired the owner.

## Blood goal-reference preparation (2026-11-08)

Blood and projectiles now share one collecting-draft Reference pool fork and
monotonic reservation domain. Each still enters through its own actual birth
owner and opaque token type. A blood reservation keeps native Scenery type 3,
prototype 4048 and its own lineage; it never acquires Projectile type 4 rights.
The goal notification captures the real reserved handle and sparse ObjectID/map
bytes before publication. Pending handles remain non-executable. The exact
final registration consumes those same reservations, so goal data will not
need a replacement handle after commit.

Mixed-order tests allocate both kinds in the same transaction, then verify
unique handles, ObjectIDs and incarnations. A failure after Reference apply
restores the registry, resource pools, metadata, RNG and observer state; a retry
cannot alias either kind's cancelled handles. Copied, foreign, wrong-role and
expired tokens are rejected before unknown draft suppliers. Token construction
stays inside the transaction guard: catching a construction fault cannot allow
its draft to commit. Actual ScriptEngine
teardown releases both reservation kinds before restore or disposal can resume.
These are real allocation/reference tests in owned worlds. They do not compose
mixed Source spatial tapes or grant blood Source World/animation permissions.

The original goal 0 table was read through `005B03D0 -> 005A59D0` and all 512
bytes retained. A fresh bounded Ghidra export on an independent project clone
verified `42CB10`, `42CC80` and `45D730` against the protected executable.
For Scenery, the original prone/conceal checks do not enter Critter-only child
goals. Begin writes the selected ART, sets the frame interval from FPS (100 ms
when metadata is missing), clears flags 4/8 and sets running flag 0x10. Update
uses `43F7F0` before the terminal frame; at the terminal frame it calls `502700`
and clears running. This research supplies the next playback contract; actual
Source goal 0 scheduling and presentation remain to be implemented.

## Blood server and Source-world registration (2026-11-08)

The server now loads `rules/OriginalBloodBirths.json` before map instances or
Source identities are captured. It normalizes the genuine canonical Scenery
4048 definition, binds blood allocation to the actual ScriptEngine/coordinator,
adds its identity to content compatibility, and supplies its separate lineage
to reference and light-seed services. Teardown revokes the owner and releases
its content. A checkpoint with blood still refuses explicitly until versioned
blood persistence exists; save/load cannot silently omit those objects.

A quiescent blood creation now uses the real world finalizer. Its exact
allocation, Reference, Ground/Find links, Source bindings, render-state word
and five light slots cross one apply/undo barrier. It does not borrow the Native
Projectile completed-firing grant. Actor motion, active animation effects and
other simultaneous writers continue to require their actual combined owners.
This is a separate creation transaction, not yet the blood call inside death.

The first full-data attempt caught an incorrect offset classification: the
allocator emitted metadata-only `facts` for a changed offset. The spatial
journal correctly refused it. The new explicit `offset` operation preserves
LOCATION, parent and all other facts, moves the existing loaded node without
relocating Find, then applies the render mask and light-node offset update.
It follows freshly byte-matched `43EAF0 -> 4423E0 -> F12C0`,
`444270(mode0)` and `DD0A0`. It does not substitute a full light synchronization.
The unobserved unloaded-sector direct-setter branch remains unsupported, and
ordinary metadata updates still cannot move an allocation.

`2026-11-08-blood-world4300.json` verifies this in the full 3,420-entity retail
data world with genuine PC/Native owners. It registers Scenery type 3 at the
PC tile with offset `[3,-4]`, original blood AID `0x400003C0`, loaded and Find
membership, light provenance and render word `0x80000000`. Complete rollback
restores Reference, pool use, Script RNG/state, resources, Native actor/scheduler
state, Ground, lights, render words and blood metadata. A fresh retry publishes
without reviving the cancelled handle. It reports zero diagnostics, clean
teardown and unchanged pinned Source/original/private-copy inputs. The failed
first attempt is preserved as `2026-11-08-blood-world4296.json`.

This proves Source registration and placement, not visible or animated blood.
Client blood presentation, goal 0, decay/destruction, checkpoint lifecycle and
the combined death/Dying transaction are still missing. The fatal guard remains
active. Actual rendered and combat acceptance must follow those integrations.

### Blood presentation through the actual client

Blood has its own optional `nativeBlood` snapshot namespace (version 2).
It extends the existing local protocol 24 presentation contract: worlds without
a blood catalog omit it; omission decodes to an empty catalog. A declared catalog
and every disclosed identity must remain stable for that connection. Epoch and
revision checks reject hidden movement, omitted known objects, stale packets and
resurrection outside a checkpoint epoch. This does not enable blood checkpoints;
the explicit versioned-lifecycle refusal remains in force.

The server projects committed objects through the defining `AuthorityBloodBirths`
reader, retaining its private Manager lifetime and source-field checks. Pending
allocations stay private, and applied but unpublished state cannot be read as a
public snapshot. Connection-local publication retains last disclosed poses across
hidden, destroyed and inactive states. Source PRO fields, scripts, Spell state,
health and respawn data do not enter the public template or its canonical hash.

The client verifies each public template hash before constructing a dedicated
pooled blood presentation allocation. It contains only Base, Visual and Scenery
rendering flags, with no inherited gameplay prototype. Its Scenery identity is
preserved: Flat/UnderAll uses the existing same-tile object ordering. Blood shares
one Manager registration and reversible sector/type-bucket candidate with NPCs,
items and Containers. Failed updates restore their exact original collections;
failed rollback and shutdown retire only owned allocations after pending atlas
loads finish. The legacy Render system cannot advance these server-owned frames,
and blood sprites do not capture pointer input.

The fresh original-data witness `2026-11-08-blood-world4335.json` loads the actual
3,420-entity Source scene, places Scenery 4048 at `[84132,90220]` with offset
`[3,-4]`, checks full rollback and retry, then captures the actual public snapshot.
All 63,893 pinned inputs remain unchanged; the process exits cleanly. The separate
retail pixel witness uses that snapshot, the genuine blood ART and its verified
atlas through the real pooled Manager, Scene, Sprite, AssetLoader and hardware
WebGL renderer. Initial North frame 0 is 11x7 with hotspot `[5,6]`: all 60 opaque
and 17 transparent pixels match the original palette exactly. It also checks an
UnderAll overlap pixel, pointer pass-through, suppressed legacy advancement and
removal of pixels on teardown. The witness uses an isolated viewport, not a full
campaign/client acceptance run. Private source, atlases, image and reports stay
in ignored local directories.

The initial presentation witness above covered frame 0 only. Goal0 progression
and per-object frame replication are implemented below. Decay/destruction and
versioned body persistence are still required. Blood is not yet called by the
combined fatal-damage/death transaction. This presentation milestone does not
relax that guard or claim death/corpse gameplay is complete.

### Blood goal0 on the shared authoritative clock

The explicit goal0 request now joins a genuine pending Scenery 4048 birth to the
existing common animation scheduler. It retains the actual allocation stamp,
Source member, Object handle, initialized goal DATA and five notification pairs.
The initial ART belongs in DATA DWORD18; DWORD30 remains independent. Numeric
continuations preserve the original six-state table, zero-delay scheduling,
frame interval and root-pop cleanup. Scenery does not enter Critter-only get-up,
concealment, idle-reset or post-interrupt branches. `NoAutoAnimate` suppresses an
automatic goal; it does not cancel an explicitly executing native callback.

The byte-backed ART catalog supplies FPS, frame count, action frame and motion.
Begin/update callbacks stage the actual body current-AID, Source Ground facts and
render147 invalidation (`0xF7FFFFFF`) through one reversible world commit. The
shared clock keeps its existing accumulation threshold (elapsed must exceed
4 ms), native time scaling, pause and event ordering. Completion removes the
common goal while retaining the final blood frame. This delivery supports the
reviewed zero-motion blood ART; nonzero frame motion refuses until the native
offset writer is implemented.

The `nativeBlood` v2 declaration binds frame count into the public template hash.
Each object carries its current AID, restricted to frames of the same admitted
ART. Hidden objects retain the last publicly disclosed frame. The client applies
frame changes to the same pooled entity and Sprite; local decorative animation
cannot advance it. Invalid frames, changed selectors and hidden animation leaks
are rejected before publication or placement.

`2026-11-08-blood-animation4359.json` verifies this in the full 3,420-entity
retail-data Source world: constructor undo restores Reference, Ground, lights,
render words, resources, script RNG and Native state; retry publishes a fresh
handle. Paused ticks leave the goal unchanged. Real async frames progress through
0, 1, 2 and 3, then release the slot and retain frame 3. Public current AIDs match
the body and Source Ground on every frame. Direct Native and public checkpoints
refuse incomplete blood serialization. All pinned inputs remain unchanged, the
process group exits, and teardown releases the owner.

`2026-11-08-blood-pixels4360.json` passes the actual server publications through
the real client Manager, Scene, Sprite, AssetLoader and hardware WebGL renderer.
The four North frames (11x7, 18x11, 28x17 and 38x23) match the original ART palette
at every tested pixel with zero error, including transparent pixels. It also
checks final-frame UnderAll ordering, pointer pass-through, suppression of local
animation and pixel removal on teardown. This remains an isolated rendering
witness; a complete campaign/combat client session is not certified.

The fatal-damage/Dying transaction still does not invoke this path. The next
section adds blood timer24 and destruction. Versioned body/timer restoration,
Critter corpse cleanup and the complete death-origin transaction remain absent,
so the fatal guard stays active.

### Native decay24 and blood destruction

The indexed TimeEvent table names type 24 **Decay Dead Bodies**, with callback
`45EB50`, game-clock domain 1 and saved parameter flags `0xA`. The callback uses
the object argument; its saved game-seconds parameter is retained without being
read. PCs/NPCs must be dead and spill inventory through `463860(mode1)` before
`43CCA0`. Noncritters, including blood Scenery3, go straight to destruction.
The null and living-Critter paths retain their distinct diagnostics and results.
The numeric driver implements those branches; the live adapter currently admits
only genuine blood allocations. It does not provide Critter corpse inventory
or resurrection behavior.

Two earlier death-port names were incorrect. `459740` removes spell
participation (caster, target and auxiliary references), rather than ending a
combat turn. `45ED70` schedules type 26 **Combat-Focus Wipe** after 600000 native
milliseconds; it does not respawn an NPC. Field `11B` is `NPC_COMBAT_FOCUS`, as
also identified by `Obj.h` and the object schema. The kernel now names these
operations `stopSpells`, `scheduleCombatFocusWipe` and `setCombatFocus`. This
avoids giving a future live adapter the wrong contract.

The real pending blood constructor can now request its two-day decay event.
The ScriptEngine owns its typed queue entry, signed timestamp, ordering and
undo. Type24 can name an unpublished native allocation without prematurely
publishing a ScriptObject. At finalization the Source World checks that every
queued type24 target has an actual retained blood lifecycle; dispatch requires
the exact currently executing host event. Unsupported targets and forged direct
dispatches are refused.

Blood destruction follows the Scenery branch of `43CCA0`: Destroy2 hook,
processing guard, animation cancellation, spell-participation exclusion, module
notification, light removal and final fresh-word Destroyed flag. The body,
common goal and Source Ground/light/render updates share one reversible commit.
The blood producer has its own grant and light-frame join; it does not borrow a
Projectile allocation or motion permission. Destruction retains the loaded and
Find allocation until subsequent unload/free. The Destroyed flag removes it
from normal queries and client presentation. The original five light slots are
cleared through the existing native light operations.

`2026-11-08-blood-decay4378.json` verifies real retail-data birth, all four
animation frames, the exact 172800000-ms queue deadline, type24 dispatch,
destruction, full undo and retry. `2026-11-08-blood-decay4382.json` repeats expiry
while frame1 still has an active common goal: cancellation frees that goal,
undo restores it, and retry completes destruction. Both runs retain all pinned
inputs, have no diagnostics and shut down cleanly. The expiry tests use an
explicit component-only future Script-clock restore to reach the deadline;
they do not prove a natural two-day wait or full-world blood save/load.

The hardware WebGL witness `2026-11-08-blood-decay-pixels4380.json` consumes the
actual Source publications, verifies every palette pixel of frames0 through3,
then verifies that the destroyed packet removes blood pixels and spatial
placement from the real client replica. Pointer pass-through and UnderAll
ordering still pass. This is an isolated rendering witness.

Fatal PC/NPC damage, the complete death31 request/interrupt/body ownership,
Critter corpse inventory, focus-wipe26 runtime and versioned body/timer restore
still need integration. Public and direct Native checkpoints continue refusing
blood state; the new typed queue codec alone is not blood save-game support.

## Attacker and PC death-transition frame composition (2026-11-08)

A pending Native attacker frame can now include the controlled PC's combat exit,
its actual idle cleanup and death-goal registration. The PC AID tape records the
number of preceding Native operations for each write. The shared spatial frame
replays both actors in that order and includes the PC cleanup's zero-offset
light update. Native planning-root checks admit only the exact World-owned exit
binding; an arbitrary word or copied token remains insufficient.

`2026-11-08-pc-fatal-join4455.json` verifies one real NPC animation callback and
PC exit/death registration in the full 3,420-entity Source scene. Both actor AIDs,
physical state, scheduler, References, resources, RNG, Ground, lights and render
state undo exactly; retry publishes the joined frame and the first genuine PC
death frame. There are no diagnostics, and teardown releases the World. This is
an integration boundary test on a living PC. It does not enable lethal damage.
The retained full-continuation attempt4451 subsequently reached ordinary PC
combat re-entry from an incoming attack: that animation-only example had not
changed HP. Resolving this requires the real lethal Resource/Dying transaction,
not suppressing the original incoming-hit behavior or declaring complete death
acceptance from the boundary test.

The lethal ART selector now preserves `4B4390`: its captured effect bit4 or an
HP damage amount of at most20 selects FallDown7. Above20, native hit-location
field40h selects Decapitation17 for1 and SeveredLeg19 for3; other DWORD identities
select BlownOut18. This selector uses hit location, not the damage channel. The
pure kernel is tested. The live PC damage adapter now supplies its captured
post-critical effect word, post-resistance/multiplier amount and killer from
CombatContext field30h when reaching the Dying prefix. The default death tail
still requires its complete authoritative adapter.

Fresh Ghidra exports confirm that corpse mask404 first calls Flat helper4430B0,
then applies the remaining NoBlock400. The spatial journal now provides the
required Flat reinsertion; see `ORIGINAL_GROUND_QUERIES.md`. Applying the full
corpse flag setter, binding its rectangle-invalidation backend, private F4,
spell/action cleanup, corpse decay and complete persistence remain required
before the default fatal path can be enabled.

### Original PC lethal damage and Dying veto

SCR60 and Native melee/projectile damage now run the original Dying12 prefix
after HP, FT and Poison setters. `4D5620` precedes the hook; an ordinary object's
clear pending-effect flag returns without touching that list. Active pending
effects remain unsupported. Dying uses the current runtime/source attachment,
fresh invocation locals and the actual killer: null for SCR60, CombatContext
field30h for Native hits. TakingDamage23 still uses the attacker in field08h.

A veto retains the actual preceding lethal HP and hook effects. It neither
restores HP nor forces damage32000, cancels the old idle goal, creates blood or
schedules corpse24. Private per-operation setter claims admit provisional dead
HP and the subsequent FT setter. Only a completed genuine veto can preserve
that dead state through the Resource receipt. Its provenance commits and undoes
with HP, life, notifications, globals, attachment state, timers and RNG; copied
snapshot data cannot supply it. RunDefault, hook faults and unsupported effects
still roll back the entire invocation until the remaining death tail is owned.

Native planning receipts retain the exact Resource prefix observed before this
specific lethal transaction. The private writer records both complete prefixes;
unrelated mutations remain invalid. A stale life observation cannot feed a new
query while preparation is active. Once the draft is sealed and revoked, its
retained input receipts can complete their provider reviews at commit/undo.

The retained centered body remains observable and can advance its existing idle
frames after a veto. That read path requires genuine completed-veto provenance;
movement still requires conscious inputs. An earlier fatigue8 event may remain
queued, but `45E610` consumes it without recovering a dead actor. These states
are explicitly refused by checkpoint creation/restore until their persistence
schema is implemented. Protocol25/checkpoint68 are unchanged.

`2026-11-08-pc-dying4485.json` verifies SCR60 and a seeded real NPC melee strike
in the 3,420-object original-data world. The canonical host installs seed12392;
all hit, damage and hook rolls use the actual saved original LCG. The lethal
Native frame applies, restores the full prior execution/resources/physical
state, retries identically and publishes one veto. Later idle frames and the
public dead-resource/standing-pose snapshot succeed. Movement and saving are
refused. There are no diagnostics and teardown releases the World. This proves
the veto branch, not default death animation, corpse collision or playable
death/save acceptance. Exact protected-PE checks cover45DA20,4D5620 and45E610.

## Default PC death and corpse placement (2026-11-09)

The actual controlled Source PC damage coordinator now joins `45DA20` to the
authoritative World. For the supported ordinary, stationary, unworn PC slice,
RunDefault completes combat exit, the native second-within-minute stamp,
spell-participation checks, death-goal31 registration, one-day corpse-event24
registration and the absolute32000 HP-damage tail. Dying12 still runs once with
the real killer, after the earlier HP/FT/Poison setters. A veto retains those
earlier effects and does not request default death or force32000 HP damage.
The death stamp and timer identity belong to private Resource lifecycle state;
a copied snapshot or result-shaped object cannot authorize them.

The spell proof examines the actual512-cell bank, including retained inactive
operands, every stored goal operand and the actor's actual overlay effects.
Active or retained spell participation still requires a cancellation writer and
rejects the shared transaction. This is the verified empty-participation branch
of459740, not a general implementation of spell cancellation.
Default death also rejects mixed projectile/Native pose frames until their
complete presentation and planning-undo joins are implemented. The verified
entries are SCRIPT60 and the ordinary stationary melee callback.

Goal31's42FF40 now supplies the reached43D0E0(404h)/4430B0 writer. Flat is
written before the loaded-list unlink/reinsert; NoBlock follows, together with
the native equal-value147 write and three rectangle invalidations. The server
declares `headless-empty-native-viewport-v1`, so its native rectangles are empty
before ART/cache lookup. The graphical client owns its separate rendering.
Physical flags preserve their instance Set identity, prove separation from the
actual registered prototype and restore their exact old contents on undo.
Ground facts/order and Light/Render effects share that same reversible commit.

A natural melee hit may change the PC combat pose without an NPC pose setter
in that callback. Its actual Ground receipt is now joined to the NPC's retained
planning image. A private, revision-bound undo journal keeps the PC exit proof
available until the Engine's earlier planning participants finish rewinding,
after the composed World has released its animation Work. This journal grants
only an exact old-state review, with no additional write permission.

Protocol26 adds an optional explicit `death.corpse: true` marker. Dead HP alone
does not flatten the character: an actual default death and completed corpse
flag writer are required. The client installs isolated presentation flags and
restores the original field descriptor after pose removal, epoch change or
teardown. Assigning a Flags object through the component proxy would interpret
it as raw data, so this presentation path uses an own DATA descriptor instead.

Private receipts `2026-11-09-pc-default4529.json` and
`2026-11-09-pc-native-default4528.json` cover the 3,420-entity original-data world.
SCR60 default death and a natural, canonically seeded NPC melee hit reach the
terminal corpse. Constructor and lethal-frame undo/retry restore the full
prior state; the corpse callback separately restores physical flags, loaded
order, lights and render state. Client fixtures cover the marker and prototype
isolation. These checks establish this bounded server/client state path, not
native GPU raster parity, general NPC death, all worn/critical effects, corpse
loot/destruction or campaign completion. At that milestone checkpoint68 refused
these private death states. Native image12 / World70 now supports the selected
PC death/corpse save/load path; see
[native combat checkpoints](re/ORIGINAL_NATIVE_COMBAT_CHECKPOINTS.md).
One-day PC corpse-event dispatch still requires its complete destruction owner.

### Native inventory spill and retained Gold placement (2026-11-09)

`OriginalInventorySpill.ts` implements the numeric orchestration of463860 and
4639E0. Private C/ASM exports and original-byte checks are retained under
`local-data/research/2026-11-09-corpse-inventory/attempt1` and `attempt2`.
Those eight explicit exports used an independent Ghidra project clone, with
unchanged original executable/project inputs and no automatic callee traversal.

463860 reads TYPE once, optionally generates a Container's InvenSpawnOnce
inventory, and reads its stored count independently from its array length.
Count discrepancies diagnose before LOCATION capture. The actual array length
controls reverse iteration; each earlier entry is read from the current array
after the previous removal and its hooks. LOCATION is captured once, before
any removal can move the holder. Container fields are3B/3C; Critter fields are
ED/EE.

Each item snapshots SPELL_FLAGS and ITEM_FLAGS before467860. The separate467E70
read clears the removal-failure latch. A nonzero failure skips placement for
that entry and continues the loop. Summoned (`SPELL_FLAGS & 0x4000`) and
NoDisplay (`ITEM_FLAGS & 0x10`) items are grounded through4415C0, then sent to
high-level43CCA0 destruction. Other items use4415C0 for mode0 and complete466E50
for any nonzero signed mode. These native results do not veto remaining rows.
The caller owns the single synchronous transaction and all reached hooks.

4639E0 is the destruction tail for Invulnerable items (`FLAGS & 0x400000`). It
returns before TYPE for junk-pile basic3023, visits the same reverse native
array, and removes/places only those protected items. It has no467E70 read and
no item-destruction call. Its authoritative Source inventory adapter is now bound as described below;
the full Critter body-destruction join remains unfinished. Bounded identities, valid two-DWORD LOCATION data,
an array-count limit65536 and synchronous fault handling are modern admission
rules; they do not claim native corrupt-memory behavior.

`spillAuthorityOriginalInventory` dispatches the defining
`AuthorityWholeItemDrop.spillInventory` method. It uses the actual bound Script
engine, Source inventory host, Ownership, item lifecycle and ground-placement
services. It performs forced removal and Remove28 notifications without the UI
Drop5/check-remove prefix. Food, Generic and Written items require their existing
genuine Source proof. Gold requires the actual same-world currency service.
The native placement path keeps the original Gold allocation and quantity.
Its new holder and grid cell must belong to the separately attested native
recipient/grid partition, with complete occupancy validation. Legacy owned
currency retains its fixed initial owner/slot policy.

The authoritative adapter faults the enclosing draft for equipment, Ammo,
unreviewed item families, corrupt ownership counts or an unjoined463E20
generation branch. A successful removal supplies a genuine continuation token;
unsupported removal failures roll back rather than synthesizing native latch
state. It does not grant Critter-destruction permission or bind the PC's
corpse24 expiry callback.

Verification covers174 focused tests in seven files, strict TS7 and production
build checks, and real3,420-entity Source scenes. The real inventory has28
original stock items, including the original physical Gold stack. Direct spill,
late apply-fault undo, full junk-pile placement, publication, save rewind and a
fresh-server load are exercised through the actual owners. Cold restoration
preserves that original Gold allocation and survives a production async frame.
Rewind restores exact saved Source rows and loaded links, retaining one genuine
future pile as inactive/unlinked history. It does not reuse that future handle.

This completes the admitted inventory operation and its retained-Gold placement
fix. Starting clothing is now supported as described below. Full corpse24
expiration, worn-equipment removal, Critter Destroy2/AI/spell cleanup, general
NPC death and visual parity remain engine work.

### Genuine starting-clothing placement (Rules101, 2026-11-09)

The actual accepted clothing allocation created by
`OriginalStartingInventory` now supports native removal, ground placement,
pile placement and pickup. Its retained Source member must match the startup
content identity, prototype and source hash, and its current same-world lease
must still be valid. Matching an Armor prototype or substituting the host's
publicly reachable metadata cannot grant this permission. Legacy carried Armor
fixtures retain their read-only weight policy. Worn cells remain unsupported.

`InventoryOwnership` keeps the immutable clothing components and source fields
fixed while its genuine native profile owns parent, inventory cell, location,
offset and placement flags. The existing complete Ownership validator checks
those mutable fields. The merchant host keeps the starting allocation separate
from the NPC/item-birth source universe, including during checkpoint validation.
Starting-clothing sales and merchant-stock insertion remain refused.

The same transaction composes forced removal, Remove28 notifications, decay,
ground/pile placement and publication. A late apply failure restores the exact
prior state. Save rewind restores original Reference/Ground rows and active
links while retaining a genuine future pile as inactive history. Fresh-server
loads retain the original startup allocation and can pick up ground clothing.

Rules101 gives this changed placement policy and saved native item state a new
content identity. Earlier rule identities are rejected without migration.
World schema70, Native image12 and protocol26 keep their existing layouts.
This supplies the missing starting-inventory placement prerequisite; it does
not authorize Critter destruction or dispatch the PC corpse24 expiry callback.

Verification includes 295 focused/network tests across ten isolated test files,
strict TS7 checking for the engine and the functional merchant-host test, and a
production build. Final Rules101 original-data receipts are
`2026-11-09-pc-corpse4732.json`, `2026-11-09-pc-corpse4733.json` and
`2026-11-09-starting-clothing4734.json` through
`2026-11-09-starting-clothing4736.json` under the private
`local-data/test-results/` directory. They cover lethal NPC melee, active and
terminal corpse save/load, loose/pile clothing saves, fresh-server loads, pickup,
late-fault undo and rejection of an unchanged Rules100 save. Scene checks use
the original 3,420-entity map and the existing owned combat fixture; they do not
establish retail campaign placement or native GPU/Wine visual parity. The wider
legacy-test strict-typing attempt still reports diagnostics; these results do
not claim that all repository tests or test type checks pass.

### Critter destruction orchestration and protected inventory (2026-11-09)

`OriginalObjectDestruction.ts` now drives the shared normal-game43CCA0 path
for Scenery3, Projectile4 and Critter15/16. The old projectile entry points use
this same driver. Destroyed and Destroy2 vetoes return before processing. TYPE
is read once after redraw and retained across callbacks. Critters then run
45E180 removal,4AD7D0 type10 cancellation, the optional NPC reaction-PC callback,
and complete4639E0 mode1 before animation, spell, game-module and presentation
cleanup. The final Destroyed write uses a fresh FLAGS read. Ignored removal and
animation-cancellation returns do not suppress later cleanup.

The NPC callback reads `NPC_REACTION_PC_IDX[0]` (field129), through4C1110. A
nonnull PC is passed to the optional460A20 module callback with mode0. This is
not a leader lookup. Four explicit Ghidra exports, including45E040 and4AA8C0,
are privately retained under
`local-data/research/2026-11-09-critter-destruction/attempt1`. Original executable
and project inputs were unchanged; no automatic callee traversal was used.

`spillAuthorityOriginalInvulnerableInventory` now binds4639E0 to the actual
Script draft, Source inventory host, Ownership, forced-removal continuation and
ground/pile services. It visits current inventory rows in reverse order, moves
only the items whose actual object FLAGS contain Invulnerable, and leaves other
items held. It never reads the463860 removal-failure latch or destroys an item.
A genuine junk-pile basic3023 returns before its inventory scan. An unsupported
selected item still faults the caller's entire transaction.

The positive protected-item scene uses an explicitly owned source-byte variant
of two fixed Food MOBs, adding only Invulnerable bit22. Its merchant references,
complete Ground source mappings and census are regenerated consistently from
those bytes; the real loaders grant the source lineage. It is not a claim that
those retail Food items were originally protected. The baseline game remains
unchanged. In the3,420-entity world, both items ground or enter a genuine pile,
the other26 stock items remain held, late faults undo exactly, and retained and
fresh public loads preserve the original allocations. Native pickup still works.
The shared Scenery driver also has a fresh blood-destruction/rollback regression.

This step adds no checkpoint fields: World70, Native12, protocol26 and Rules101
remain current. Critter orchestration ports do not grant a live body owner.
Binding the PC corpse24 event still requires complete physical Destroyed state,
Resource/timer bookkeeping, Source observation and restore, and AI/spell/
animation/presentation cleanup. Full corpse expiration and general NPC death
remain unimplemented; the new inventory operation is a completed prerequisite.

Verification:204 focused tests across eight isolated files, strict TS7 engine
and new-test checks, declarations and the production engine build pass. Five
current-source scenes cover protected removal, late-fault undo, pile exclusion,
fresh load/pickup, fresh blood persistence and due destruction with rollback,
and the unchanged ordinary Gold/clothing spill. Receipts are privately retained
as `2026-11-09-protected-spill4751.json`/`4752.json`,
`2026-11-09-critter-blood4753.json`/`4754.json` and
`2026-11-09-critter-clothing4755.json`. The blood expiry fixture advances coherent
owned near-deadline clocks; it does not claim two days of played simulation.
No new GPU/Wine pixel-parity or complete Critter-destruction claim is made.

### Selected player corpse expiration (2026-11-09, state445)

The declared Source PC profile now executes its actual type24 expiration event.
`AuthorityOriginalPcCorpse` authenticates the Server/World/Native/Resources/
Scripts/Manager tuple and the exact executing host event before using its death
request. A successful default death retains its original one-day deadline.
At expiration,45EB50 spills ordinary inventory through463860 **before** the
Destroy2 hook. If allowed,43CCA0 runs its PC removal, AI cancellation,
Invulnerable spill, animation, spell, module-notice and presentation stages,
then writes the instance-owned Destroyed flag. A Destroy2 veto consumes the
timer and keeps the corpse; it does not undo the preceding ordinary spill.

The existing inventory owner creates the real loot pile and places the same
Gold/clothing allocations into it. The common transaction joins Manager and
Reference registration, Native operands, Ground, terrain, canonical lights,
overlay words and body state. The read receipts are reserved before inventory
can register a pile. Registration accepts only this actual corpse frame with
unchanged Native payloads; unrelated animation/presentation changes still fail.
The expiry has been applied, rolled back before publication, retried on the
same Server, and followed by real idle frames under the unchanged process cap.
Destroy2's physical slot proof can join only the actual final item transaction's
Manager registration for that PC and slot2. Replaced source metadata, a foreign
registration or a different actor still fails its original proof.

443770's byte-backed cleanup removes owner lights, releases13c/13d pixel caches
and masks render147 with89FFFFFF. It does not erase packed color145. The
headless owner has no pixel caches and preserves the canonical color while
invalidating its cache bits. Historical death notifications retain the PC's
already initialized ObjectID; neither normal capture nor restore replaces the
old goal operand with the Destroyed sentinel.

World71 adds `originalPcCorpse`, an independently validated consumption record
bound to the historical death's character, actor, health sequence, scheduled
second and deadline. It owns the body flag and consumption time; Native12's
death image still retains the historical timer request. Protocol27 carries an
explicit `death.destroyed: true` only together with `death.corpse: true`.
The client copies instance flags, hides the expired player sprite and excludes
it from targeting. Loading an earlier living save restores the original flags
and visibility without changing the prototype. Rules102 rejects earlier rule
identities; no saved-game migration is provided.

The full3,420-entity scene uses a corpse produced by the original NPC melee /
PC death31 path. Expiry tests restore explicitly owned coherent clocks one
second before its actual deadline, then run production frames. This proves
the callback, not a full day of elapsed gameplay. The selected runtime still
requires no active PC animation at expiry and proves the absence of active
casting/effects before spell cleanup. General NPC death, active spell cleanup,
legacy multiplayer destruction, arbitrary concurrent animation changes and
GPU/Wine pixel parity remain subsequent work.

Verification:259 passing focused tests across 14 isolated files, with three
existing skips; strict TS7 engine and changed-test checks; declaration emission
after the strict check; and the production engine build. The local network AI
file passes all 36 cases with loopback binding enabled. Real-scene receipts
include `2026-11-09-pc-corpse-expiry4816.json` (default expiry and living restore),
`4799.json` (cold expired restore and invalid consumption), `4796.json`
(post-apply expiry undo/retry), `4804.json` (late expired-restore fault/retry)
and `4810.json` (explicitly owned Destroy2 veto attachment to the imported empty
handler30004 and its save/load). These are private local-data receipts, not
redistributable game data. Passing runs report zero diagnostics and clean
teardown. An earlier combined restore stress harness reached512MiB; the
isolated cases pass with the same cap and real jobs between failed candidates.
`2026-11-09-pc-corpse-expiry4821.json` additionally applies, rolls back and
retries the vetoed callback with its actual physical script-slot proof and
new loot pile. The client regression checks sprite visibility and genuine
examine-target admission through expired and earlier living epochs.

The later selected NPC path also supports native gold before combat, through
death and into corpse expiration. Its capacity uses the authenticated original
stat8 calculation, and the mutable cache remains separate from source inventory
metadata. [Source NPC gold](re/ORIGINAL_NPC_GOLD.md) records the bounded scope;
the later [player corpse-loot slice](re/ORIGINAL_CORPSE_LOOT.md) adds actual owner
movement, private inspection, Take and ground Pickup. Ordinary NPC equipment
and full player combat remain incomplete.
