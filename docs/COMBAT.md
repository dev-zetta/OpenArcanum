# Authoritative melee combat

This is an opt-in, real-time **owned encounter** implementation. Run
`npm run start:combat` for the Combat workshop without retail game assets.
The retail campaign, turn-based combat and all original critical injuries are
unfinished. The owned encounter is a testable engine feature, not campaign
compatibility.

## Native player attack progress

The declared unarmed Source Native profile now connects normal
[player Attack/Cancel commands](re/ORIGINAL_PLAYER_COMBAT.md) to its original
scheduler, artwork and damage owners. A native original-data desktop sequence
covers stance changes, visible attack frames, cancellation and Save/Load.
The owned encounter documented below retains its authored service. Broader
original combat and campaign coverage remain unfinished.

The internal PC attack request now runs original `434B00` with the actual
PC64 owner, unarmed cost, target Reference, goal-18 constructor, empty duplicate-list and
single-critter same-tile checks, and priority interruption. The common allocator retains its
five original notification captures and operand leases. It shares the PC
insertion machinery with item-use goal 40, while keeping distinct action kinds
and scheduler lanes. Full application can undo the new cell and restore an
interrupted idle goal, artwork and timer together.

The internal interpreter now executes the in-range, ready-fists PC18/19 path:
target validity, continuation and obstruction, range, immediate facing,
`Attack`/`AttackLow` selection, animation start, native timing, equipment
notifications and frame updates. Each reached callback authenticates the real
PC action allocation and retained operands. The PC artwork owner and its
Ground, Spatial and light participants commit or undo together. Semantic
`43EB30` installs invalidate lighting even for equal words; `43F7F0` frame
increments use raw current-word writes and verified zero frame deltas.

The selected `42A630` player release now runs attack notification, party-strength
and threat decisions, witness checks, the Melee/Dodge skill kernels, five damage
channels, resistance and TakingDamage hooks. A distinct private PC invocation
admits the defender's HP/FT setters; the NPC attacker owner is never substituted
with the PC. Successful damage also debits the NPC experience pool and credits
the player's ordered progression ledger in the same transaction. Credit uses
the original two integer divisions, module difficulty and an authenticated
Special9 fold. Active XP effects, negative awards and level loss remain outside
this ordinary PC profile. Combat receipts are separate from quest reward IDs.

Real-data checks cold-restore fresh idle checkpoints reached through
actual player movement. Ordinary Dexterity and Melee purchases exercise hits
and natural misses. Hits update HP, fatigue, experience and the NPC's remaining
experience pool; misses commit without damage or experience changes. Repeated
cycles carry the saved RNG forward through genuine idle checkpoints. No witness
edits saved positions or RNG.

Both a miss and a surviving NPC hit now reach original immediate AI `4A84F0`;
the hit calls it after damage setters and experience credit. Eligibility keeps
the original pre-script flag word, combat-hook order, goal-priority gate and
independent injury-recovery rolls. It then uses the genuine equipment,
recovery, target, spell-choice and tactical-throw services. Current real-data
replays commit a real NPC Attack18 allocation targeting the retained player,
including priority interruption, initialized DATA, five notification captures,
operand leases and a scheduled event. The NPC's metadata reader keeps its real
primary actor identity. Player-opponent fields come from the World's actual
PC Resource/CurrentAid owners, and NPC artwork uses its own animation owner.
The NPC progresses through facing, selection, animation start and frame updates
to its release callback. Its ordinary unarmed counterattack now resolves against
the controlled PC using the player's own armor, Dodge, Fate, HP and fatigue
owners. Attacked26 retains the actual NPC attachee and player triggerer;
TakingDamage23 retains the actual NPC attacker. The damage coordinator accepts
a separate, live common-goal invocation and does not borrow the primary NPC's
Native callback. The Gnome's original ordered82/68 effects now supply its stat9
damage bonus, including native signed truncation at Strength9.

An earlier real-data checkpoint chain witnessed an NPC hit reducing player HP30
to25 and fatigue30 to28, including the original damage-roll, resistance and foreground
hit-effect path. Applied undo and a later participant failure restore the whole
release transaction. At that milestone, successful Dodge presentation,
critical outcomes, worn PC equipment damage and active status effects still
raised explicit faults.

The player now completes the ordinary unarmed strike: native range/repeat
queries, combat Stand, finish, cleanup, event cancellation and retirement. The
cleanup clears strike-only word provenance, including equal-word and centered
offset invalidations. After retiring the old allocation, the original
post-interrupt kernel constructs a fresh PC idle goal. Applied undo and late
transaction failures restore the hit, standing and retirement boundaries,
including the NPC queue/pose, resources, progression, reactions, RNG and timers.
Subsequent player impacts interrupt the NPC's own idle goal through its actual
noncurrent cleanup owner, permitting another counterattack. Equipment trigger
state uses the original low/high Reference words, so completed attacks permit
valid idle checkpoint capture and restoration. Accepted episode replays have
zero diagnostics and complete teardown.

Facing and selection rollback checks retain their earlier coverage. Low-strike
content and selection arithmetic are checked separately. The scene witnesses
the high strike. These headless checks leave native renderer
cache flags, GPU output and Wine visual parity unverified.

### Dodge in the paired melee encounter

The player's strike and the defender's queued melee counterattack publish
successful Dodge through the same private status area as independent NPC
Dodge. The notice is delivered after the committed snapshot. A rolled dodge
continues through the original resolver's Fate, critical and miss handling.
Names come from the public pre-introduction description catalog when available.

The original training roll for a critical Dodge can turn the attack into the
attacker's critical miss. This is separate from the defender's normal attack
goal, which its AI can request in response to the player's strike.

The local-data replay restores a queued NPC counterattack and uses the public
character commands to buy one Dexterity increase and two Dodge ranks. A seeded
ordinary Dodge leaves player health and fatigue at 30 while the attack
finishes. The owner receives one notice at the committed revision and the
observer receives none. Restoring the resulting checkpoint leaves the notice
history empty.

### Player attack commands

The client renders the announced Stand/Attack/AttackLow frame with the correct
unarmed combat appearance and no local animation extrapolation. This projection
first appeared in protocol 33 and content rules v116. The current bounded
[original player commands](re/ORIGINAL_PLAYER_COMBAT.md) connect Attack/Cancel to
the original scheduler for the declared adjacent unarmed opponent. Automatic
approach and broader combat remain open.
Player Attack18/19 requests, running swings and pending cancellation callbacks
can now be checkpointed. Item-use40 actions still require their own restore
owner. World 73 / Native 16 checkpoints retain each player and secondary NPC
attack's explicit victim ID, separately
from the attacker and its mutable goal frame. The codec requires that ID to
resolve to the correct original actor role, matching every live
frame, initialized target DATA and notification Reference. Restoration binds
the actual World actors, Manager leases and candidate References before
installing the allocation. Player attacks bind the controlled PC and its
declared defender; NPC attacks bind their original primary NPC or controlled
player victim. Older Native layouts and content identities are rejected.

The player's strike artwork also retains its exact common allocation, independent
of the mutable goal frame. Restoring it requires the genuine PC motion owner,
Source generation, scheduler reservation and private CurrentAid binding.
All five saved notification byte captures must match the actual restored
References. A numeric frame, copied cell or NPC execution token grants no player
writer. Fidget, stun, death and strike provenance remain mutually exclusive.
Pending post-interrupt records require completed reverse cleanup, its terminal
index and a positive callback count. Budget PC continuations and saved external
continuations remain unsupported. External cancellation completes atomically
within its own command transaction; it introduces no saved continuation layout.

Fresh rules-v114 real-data checks capture a player request, a running swing and
the committed impact, then cold-restore each in separate servers. A natural miss
and a subsequent landed hit reproduce the control event sequence, attack result,
resources, progression, NPC response, scripts and RNG through retirement. The hit
adds 1 HP damage and 4 fatigue damage, awards 1 XP and debits the NPC experience
pool by 1. Restoring the post-impact save repeats none of those effects.
Altered notification bytes are rejected against real References; a later forced
restore failure rewinds the actual installed PC/NPC allocations and the complete
outer world. Both failures leave a healthy world and permit an exact retry.
The restored player can lower fists after retiring the attack. These runs have
zero diagnostics and clean teardown. Critical, lethal and automatic approach
outcomes still need their defining implementations and runtime acceptance.

External player attack cancellation now uses original `424070` priority 6 and
`44E2C0` reverse cleanup through a separate private execution owner. It cancels
only the player's real allocation and events, installs combat Stand/frame 0,
and releases its operand leases. An already accepted PC event must finish
before this command can run; a selected NPC event grants no player authority
and remains unchanged. Original offline external cleanup frees the slot without
calling the post-interrupt idle constructor. No automatic fidget is invented.
The reverse-cleanup interpreter retains the current frame index until its
callback returns, matching the original decrement order.

Cancellation stages artwork, spatial/light updates, scheduler retirement and
References in the same authoritative transaction. Existing NPC notification
validation uses its initialized IDs through a read-only projection, allowing a
new PC attack to reserve its own capture commit while the NPC is still active.
The server/client command coordinator must still serialize a cancellation
request after the active frame; this internal operation is not wired to the
native client controls yet.

Fresh rules-v115 real-data checks cancel an untouched request, a null-target
request and a running swing before release. A separate post-impact miss keeps
its committed RNG and NPC response unchanged. Cancellation while a genuine NPC
event is selected preserves that event and its queue. Applied undo and a late
participant failure both restore the original world and permit retry; the
cancelled checkpoint restores without resurrecting the strike, and a later
request reuses the physical slot with a new generation and global allocation
serial. These accepted cases have zero diagnostics and complete teardown.
Positive-damage post-impact cancellation still needs a defining runtime witness.

The secondary NPC counterattack now resolves an unarmed critical miss against
its own actual Resource owner. Original `4B6410` retargets only the release
context; the saved attack frame keeps its original player victim. Attacked26
and TakingDamage23 receive the NPC as both source and recipient. The five
weapon-damage channels, resistance, HP/FT/Poison setters, experience-pool debit,
AI eligibility and hit presentation follow the same authoritative transaction.
This route has its own private common-goal invocation and cannot borrow a
primary Native callback or a player strike claim. NPC self damage grants no
player XP. Reached lethal, physical status and equipment outcomes still fault
and roll back until their defining owners are implemented.

A fresh rules-v116 / Native16 scene uses genuine movement, two ordinary player
requests, then an owned earned Fate point and the actual enemy-critical-miss
choice3. It changes no saved positions or RNG. The NPC loses 3 HP and 4 fatigue;
its experience pool falls from156 to148, while player HP and experience stay
unchanged. Applied undo, a late participant failure and retry preserve exact
canonical state, including the reserved Fate choice. Diagnostic equality tracks
lighting-cache revisions separately from gameplay and still compares RGB and
sampling results.

Native16 now saves `pcFateFlags`. Earlier Native15 snapshots lost a pending
Fate selection despite retaining its spent bank point. Restoration obtains the
new flags from the actual World's held Native image and applies or undoes them
through the genuine modifier binding; unknown bits must match original Source
reserved bits. Cold saves before and after the self-hit reproduce its state
and retire without repeating damage, experience-pool loss or Fate consumption.
A failure after real Reference/Fate application undoes the whole rewind, and a
valid retry restores the pending selection. Older Native layouts are rejected.
These accepted checks have zero diagnostics and full teardown.

Player unarmed critical misses now use a separate private PC release claim and
its canonical player damage coordinator. Only the release context retargets;
the Attack18/19 frames retain the original NPC. Attacked26/TakingDamage23,
original damage rolls, resistance, difficulty scaling, HP/fatigue, worn-item
checks, material injury and hit effects share the transaction. PC material,
critical-hit chart (`0xe3`) and player flags (`0xfd`) have distinct actual
readers. No NPC Input mutation role or primary Native callback is substituted.
Current spell/status words must match the admitted ordinary PC profile.

Rules-v117 keeps World73, Native16 and protocol33; earlier rule identities are
incompatible. A controlled original-data witness commits owned seed2277 through
`ScriptTransactionDraft.seedOriginalRandom`. It edits no saved positions or RNG.
Player HP28 becomes24 and fatigue27 becomes25; NPC resources, its XP pool and
player XP remain unchanged. Applied undo, late failure, exact retry, cold
pre/post-impact saves, failed real Reference restoration, valid rewind and
retirement all preserve the expected canonical state without repeating damage.
The earlier natural discovery run completed six ordinary attacks without a
player critical miss; it is not counted as a self-hit witness.

Owned seed4072 reaches the nested critical resolver and refuses physical effect
flags outside the supported numeric severity bits, rolling back the entire
release. Physical status, equipment, stun/knockout and lethal self-hit outcomes
still need their defining owners. These are bounded headless checks, without
Wine, desktop rendering or performance acceptance. Private evidence:
`local-data/test-results/2026-11-10-pc-self-melee-seeded5823.json`,
`...-replay5820.json`, `...-replay5826.json`, `...-nested5827.json`.

The earlier rules-v113 real-data witness saves a genuine NPC Attack19 targeting
the PC after the player's strike retires. Fresh-server restoration preserves
the scheduler, allocation, artwork, resources, scripts and RNG; continuation
matches the control event sequence, rolls and gameplay release. The witnessed
counterattack misses naturally. A forced failure after real Reference restore
rolls back the installed active attack and permits a successful retry. A second
cold restore from the committed post-release checkpoint reaches standing,
cancellation and retirement without repeating the release, then saves and
restores an idle checkpoint. All three accepted runs have zero diagnostics and
clean teardown. A session-local light projection epoch is compared separately;
it counts world installations and is not persisted gameplay state. This active
save witness does not add positive-hit or lethal restore coverage.

The current original-data scene is a bounded
correctness check, not a responsive-performance or playable-combat acceptance.

The selected original PC can now **Ready fists / Lower fists** from the
inventory pane. This native, unarmed stance command uses the original
`4B3F50`/`4B3F20` combat-mode kernels and the two ordered `4B3F80` artwork
installs. Entering allocates the real shared idle goal 2; leaving interrupts
that goal, cancels its timer and resets the original Stand frame. The PC has
its own command binding and physical presentation transaction. An NPC's
execution token never grants this player operation.

The owner-only `combat-mode` intention requires a current inventory revision
and an idle, resumed player. It returns a separate private `nativeCombatMode`
capability, without advertising equipment support. The client confirms the
acknowledged snapshot and rendering before showing success, and rejects
responses from retired map, script or session contexts. Combat flags, current
artwork, the idle allocation and its physical changes roll back together;
failure to produce the private response also undoes an unpublished change.

Real-data checks cover entry, idle frame advancement, immediate and animated
exit, late transaction failure, private-response failure, permission/revision
checks, pause, warm restore and a fresh-process restore. The stance and native
idle timer are saved by the current World 73 / Native 15 checkpoint layouts.
The stance capability first appeared in protocol 32 / content rules v107.
Complete player strikes, damage and worn equipment remain unfinished. This
stance slice does not establish interactive rendering or original-game parity.

PC motion content declaration v6 now includes distinct unarmed `Attack` (20)
and `AttackLow` (21) clips, selected with original weapon ordinal 1 (renderer
name `Default`). The supplied original ART has 9 frames at 15 FPS, action frame 6,
for the high strike and 7 frames at 13 FPS, action frame 5, for the low strike. These values
are read from the original files, rather than copied from the idle animation.
The loader validates all four palettes, eight rotations, frame geometry,
signed deltas and PNG indices against source ART, and binds immutable reads
to the genuine PC 16086 World/CurrentAid owner. The lookup cannot mutate it.

The real 3,420-entity Source scene loads the complete v6 bundle and preserves
its identity through warm save/load. Content changes reject incompatible
saves. This verifies asset admission and persistence, not a playable strike.
Automatic attack approach, release/damage, cancellation and player kill
credit still need their own authoritative integration. See the
[reproducible PC content import](formats/ART.md#native-pc-motion-and-attack-content).

The PC now has its own original Melee input reader (basic skill index 2).
It reads current CP purchases, staged campaign training, governing Dexterity
and immutable source training/high bits through the existing PC owner. It
retains module difficulty without claiming the legacy local-player handle.
Recursive skill/Fate providers are rejected and leave the reader reusable.

`readAuthorityOriginalSourcePcUnarmedAttackParameters` joins that skill to the
actual PC64 resources, motion inputs, runtime Reference, complete inventory and
v6 strike artwork. Its initial profile requires no worn items. It reports
native NULL-weapon speed 10, range 1 and request action cost 5; that cost does
not authorize an AP or fatigue debit. NPC request/begin callbacks share the
same signed cost kernel. These are immutable inputs, not an attack action.

The real Source scene verifies cold restore, owner skill purchases, Melee/Bow
separation, transaction fault rollback and warm save/load. The movement profile
still rejects attribute purchases. Dexterity changes and campaign training are
covered by the independent genuine PC skill fixture; that evidence does not
enable the blocked gameplay command.

The Combat workshop now opts into [skill purchases](CHARACTER_SKILLS.md).
Its player starts with zero purchased ranks. Spend one CP on Dexterity and
two each on Melee and Dodge for a five-point build with DX 9 and effective
Melee/Dodge 8. Combat reads those current values from progression at impact;
the authored NPC retains its declared skill values. Buying the other fourteen
skills stores ranks and checks their stat prerequisites, but their active
actions are subsequent work.

## Playing the encounter

The player starts at `(3,5)`, the armory at `(2,3)` and the opponent at `(9,5)`.
Approach and inspect the armory, take the items, equip a weapon and armor, and
choose **Draw weapons**. Click the opponent or use the Combat panel's **Attack**
control. The server walks into cardinal melee range and starts one strike.
**Cancel** stops the approach at the last committed tile, or cancels a strike
before impact. The opponent
uses the same authoritative strike service through Utility selection and a
pursuit/strike behavior tree. Its three-tile sight range leaves the armory safe
at startup. An attack is one intention; repeat it after recovery. Equipment
changes and other interactions are blocked during an approach or strike.
Combat reads and pause remain usable. Save/Load requires the approach to finish
or be cancelled; pending strikes can still be saved.

Approaches track the same allocated opponent, stop early if it comes into
range, and replan at committed tile boundaries when it moves. An intention has
a total budget of 128 steps and 16 replans. Blocked routes, missing targets,
incapacity and changed world contexts interrupt it. Walking and cancelling use
no combat RNG and create no strike; the ordinary melee service revalidates the
actual attack on arrival. This pursuit policy belongs to the modern owned
encounter host. It does not claim original campaign combat AI compatibility.

HP and fatigue are separate. HP at or below zero means death; fatigue at or
below zero means unconsciousness. Unconscious actors remain solid; dead bodies do not block movement. Original traversal at `0x44041C` checks death rather than unconsciousness. An unconscious hostile can be finished.
Victory awards the authored encounter's XP once, in the same transaction as
its combat completion. Defeat permits loading a checkpoint. These rules do not
provide resurrection, healing spells, recruitment or a campaign respawn flow.

## Authority and persistence

`shared/combat/Combat.ts` defines frozen authored rules and the numeric kernel.
`AuthorityResources` owns canonical HP/fatigue damage and recovery.
`AuthorityCombat` composes those changes with pending strikes, critical effects,
action IDs and the deterministic random stream. It uses the
saved script game clock (eight game milliseconds per wall millisecond), even
when the player stands still. Impact occurs at an authored action frame's
server timestamp. Client sprite callbacks have no permission to deal damage.

The server accepts exact owner-only `combat`, `attack` and `cancel-attack`
intentions. Mutating intentions carry an expected revision; replayed, stale,
foreign and unsupported requests cannot change combat state. Distant admitted
targets require a walkable approach; impact still requires actual melee range.
The public projection contains actor IDs, life, HP/fatigue, presentation poses
and action timing. Skills, resistance, RNG state, equipment IDs, AI scoring and
progression history stay private. Executable scripts remain trusted local mods.

Checkpoint schema **73**, rules **v108**, saves combat state alongside ownership,
equipment, character progression, scripts and AI. Restore prepares and validates
the entire candidate before applying it. A successful load changes the combat
presentation epoch, preventing an old animation or request from being reused.
Restoring already unconscious or dead actors selects the final body pose
immediately, including while paused; new life transitions still animate their
collapse.
Saving during windup preserves its unconsumed impact and random stream; saving
after impact preserves its consumed state. Old checkpoint schemas are rejected.
The current protocol is **36**; older clients are rejected. Its private combat
view can advertise cancellation while an accepted attack owns a movement route,
before a public `CombatAction` exists. This requires a matching accepted attack
command and movement ID; ordinary movement grants no combat exception.

## Original evidence and explicit adaptations

The supplied original executable is the reference where it differs from the
community C port. Private decompilation and assembly remain in `local-data`.
Original headers and the C port are investigation aids, rather than proof of
retail behavior. Addresses below refer to the supplied executable fingerprint
recorded in [ORACLE](ORACLE.md).

- Effective melee skill is constrained by its key-stat table. Melee
  effectiveness is `5 * effectiveSkill + 25`, plus reviewed exceptional-stat
  adjustments. It can exceed 95.
- **Dodge is `2 * effectiveSkill` in this executable**, capped at 95 with
  applicable adjustments. The switch target at `0x4C6333` uses
  `LEA ESI,[EAX+EAX]`; the community port's multiplier of 5 disagrees.
- Skill success uses a separate 1–100 roll plus difficulty. Armor class adds
  `trunc(effectiveness * trunc(AC / 2) / 100)` to difficulty. Each point of
  effective weapon Strength shortfall adds 5 (`0x4C8430`). A successful Dodge
  cancels the hit and its critical result (`0x4B3170`).
- Strength damage bonus affects normal and fatigue ranges; original pre-Strength
  maxima cap the adjusted ranges (`0x465F70`). Normal resistance reduces normal
  damage and its three-quarter-scaled value reduces fatigue damage.
- HP/FT equal derived maxima minus accumulated damage. HP <= 0 is dead
  (`0x45D8D0`); FT <= 0 is unconscious for the supported non-undead profile
  (`0x45D800`).
- Attack cadence uses original speed interpolation (`0x437990`) and attack
  factors (`0x432700`) with declared frame counts/action frames. Real-time attacks
  do **not** pay a flat two-fatigue cost; that rule belongs to turn-based
  overreach (`0x4B7CD0`).
- Critical chance uses the original independent roll: hit
  `trunc(effectiveness / 20)`, miss `max(2,trunc((100-effectiveness)/7))`.
  Critical misses can retarget the attacker and enter the critical-effect
  pipeline. No test profile silently disables critical chances.

Critical outcomes are procedural in the original (`0x4B5F40`, `0x4B6410`),
not tables recovered from `crit.mes`; that file contains chart/body labels.
The engine currently declares **`criticalEffects.profile = owned-mundane`**:
ordered additional-damage rolls, stun, knockdown and knockout. These authored
outcomes are explicit adaptations. Full retail scars, crippled limbs,
blindness, disarming, equipment destruction, training-dependent critical
counterattacks and effect interactions need additional ledgers and rules.
The session's saved xorshift random stream is deterministic; it does not claim
the original process-global RNG sequence.

Player stats and worn gear come from the existing neutral progression and
mundane equipment ledgers. NPC stats are immutable authored content. The
workshop's skill values, resistance, item definitions and 100-XP reward are
owned design choices. Missing converted retail metadata is never treated as
zero or used to opt retail NPCs into combat automatically.

## Remaining combat work

Ranged attacks, ammo, projectiles, spells and technology, turn-based action
points, remaining training benefits, aimed attacks, original injury states,
full damage/resistance channels, retail combat script hooks and XP rules,
neutral factions/hostility, party combat and original encounter import remain
subsequent milestones. Multiple clients cannot yet control separate characters.

## Validation boundary

Focused tests cover the original numeric witnesses, negative HP/fatigue,
invocation and world isolation, action-frame execution once, critical failures,
fatigue recovery and unconscious collision, permission changes before impact,
movement gates, static combat NPCs, stale intentions, rollback and checkpoint
replay. Owned content tests regenerate every file and inspect all 626 PNG sheets
and 2,395 nonempty frames.

The native Linux scenario uses actual UI input for character/skill purchases,
armory transfer, equipment, draw, attack/cancel, pause and checkpoints. The
2026-10-27 run also verifies a distant approach, cancellation without RNG or
resource changes, a repeated approach ending in a real strike, and restoration
of the initial encounter before the remaining checks. It witnesses deterministic
RNG/damage/deadline replay from the canonical resource ledger, equipped victory,
once-only 100 XP, scripted recovery and its rewind, player death, a visible
corpse and defeat recovery through Load. An independent observer checks the
public projection and absence of private rules/RNG/gear. Session teardown reaps
the owned server children. This seeded native run witnessed conscious/dead states;
unconsciousness and its recovery are covered by the kernel and UI tests, with
owned artwork checked structurally. No native original-game combat comparison
is claimed.

Approach socket tests additionally cover target allocation replacement,
early arrival after genuine target movement, pause/save refusal, failed-strike
rollback, fatal undo-barrier failure and the 16-replan limit. Client tests cover
late replies and the narrow movement exception for reading/cancelling an attack.
The combat status area reserves two text lines so background reads do not shift
the controls below it.

The separate Source Native backend now has a bounded original NPC death path.
See [Original NPC death lifecycle](re/ORIGINAL_NPC_DEATH.md) for its authoritative
execution, original-data witness and remaining client/persistence work.

[Original player knockdown](re/ORIGINAL_PC_KNOCKDOWN.md) documents the separate
Source self-hit/NPC critical-hit paths, actual goal interruption, FallDown/GetUp,
transaction rollback and checkpoint replay. Its verification scope and remaining
work are independent of the owned combat profile described above.

[Original player commands](re/ORIGINAL_PLAYER_COMBAT.md) connect the normal
Attack/Cancel UI and socket intentions to that scheduler, with private vitals
and phases, actual range/ray checks and no predicted owned action clock.
