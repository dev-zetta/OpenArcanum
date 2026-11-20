# Player exhaustion and recovery

The selected Source Native player can run out of fatigue, stop through the
original movement cleanup, fall unconscious, remain prone and recover while
idle. This extends [running fatigue](ORIGINAL_PC_RUNNING_FATIGUE.md). It is a
bounded server integration using the original map, scripts and player artwork.


## Standalone Source running and fatigue, 2026-11-18

The selected Source player now owns combat Run4, its nested turn53 and movement5,
fatigue debits, exhaustion, FallDown62 and GetUp63 through the actual Server,
World, Resources, Motion, CurrentAid and physical services. An NPC combat
participant is no longer required for these operations. The separate Native
path retains its defining owner and original death handling.

The existing430FC0 kernel advances the normal running counter on LOCATION
normalization and debits one fatigue point at five crossings. It retains the
original flag-dependent threshold and resets the counter through the same
callback. An owned readable script can bring fatigue to1 through `game.damage`;
public Run then reaches the real debit. Test code changes no live actor fields,
saved resources, animation counters or game clocks.

The coordinator has a distinct fatigue runtime. Only an active real setter can
request the ordered spell/worn/knockdown/end-turn tail, and only its real positive
transition or dispatched type8 recovery can request GetUp. A null Native peer
grants no writer authority. World/actor/resource identities and the current
transaction remain mandatory. Generator registrations retain real active
knockdown/movement allocations while renewing their actual Reference leases.

A running player can stop at an intermediate diagonal LOCATION on a SEC-masked
cell. Source checkpoint version3 now validates that stationary pose using the
original PC collision policy, as the Native player already did. The Source
player/World/physical owners must authenticate; loaded terrain and bulk/critter
occupancy still apply. Ordinary actors keep their grid policy. This changes
placement validation, not movement admission.

The opt-in `authority-source-pc-fatigue-runtime.test.cts` covers full54-section
exhaustion undo and late-failure rollback, actual generator renewal, FallDown,
retired prone state, pause, explicit healing, original type8 timer recovery,
GetUp, combat idle and same-host checkpoint restoration. Its public Run mode
witnesses Run ART, the five-crossing debit, movement cleanup and the complete
recovery episode. `authority-source-pc-fatigue-restore.test.cts` loads the actual
run checkpoint into a fresh host, compares all54 sections, continues simulation
and checks that an occupied NPC tile and a foreign player remain refused.

Private evidence uses `local-data/test-results/2026-11-18-source-pc-fatigue-*`.
The focused original world has an authored inn spawn and excludes compatibility
heartbeats1330/1338. Owned fatigue scripts are private fixture additions; original
retail binaries and scripts remain unchanged. Retained434DE0,45E610,45D5A0 and
430FC0 exports supply the semantic basis; this is not a fresh Wine comparison.
Rules208 identifies the behavior and rejects older content identities. World90,
Native25, Source PC3 and protocol49 retain their schemas.

Standalone active movement/fallen-body saves, HP death/corpse integration,
nonempty worn/spell effects and turn-based accounting remain open. This
correctness slice does not qualify general campaign gameplay, responsiveness,
rendered pixels or audio.


## Original lifecycle

The absolute `45D5A0` setter retains the original notification and type8 timer
order. On the first unconscious transition it checks active source spells,
visits worn slots freshly, requests knockdown and reaches the inactive local-turn
return. The supported recovered dagger has native `ITEM_SPELL_1` set to `10000`.
Its worn callback follows the `4CB830` empty-slot return and clears both
trigger-source words. The dagger stays equipped and the combat stance stays
active through FallDown and GetUp. Reached spell cancellation and other worn
effects still require their own source owners.

The executing running callback marks its own allocation for retirement. Its
defining cleanup centers the player and removes physical movement. Goal62 owns
FallDown7 through its actual scheduler allocation and CurrentAid writer.

Once FallDown ends, an unconscious actor takes the original false branch and
releases goal62. A private CurrentAid binding retains the completed pose and its
retired allocation identity. That identity is historical provenance; it grants
no scheduler execution and does not keep a fake active goal alive. This also
works when post-interruption processing resumes in another transaction.

Recovery event8/subtype0 runs through `45E610`. When fatigue changes from below1
to positive it calls `434DE0`: check CanStart, require FallDown7, initialize a
new goal63, write the requested GetUp8 word to initialized DATA+48 and register
it. The new allocation takes ownership of the existing body before playing
GetUp. Its ordinary cleanup restores standing and the native idle behavior.
Fresh Ghidra exports of both recovery functions were checked against the supplied
executable; existing byte-backed kernels supply the remaining operations.

The recovered-dagger client replay uses the original map and a recovered-item
checkpoint. It prepares one remaining fatigue point, equips and draws the same
dagger through the authority protocol, then runs until the native movement debit
brings fatigue to zero. The replay advances the original game clock to the
queued recovery deadline, waits for GetUp to finish and checks the first NPC
click for a dagger hit on the strike frame.

The checkpoint variant pauses once the player is standing, saves to an isolated
copy of the checkpoint slot, and reloads through the client. It checks that
the player's position, recovered fatigue, drawn stance and equipped dagger
survive the reload, then verifies damage on the first NPC click after resuming.
The fresh-server variant also waits for the saving process to exit and opens a
new client session on a new authority process before loading the same file.

Recovery can also arrive while FallDown62 is still running. The same original
constructor uses priority3 against62's priority3. Its noncurrent interruption
cancels the old event, performs the goal's reverse cleanup and frees the old
allocation. Goal62 has no root cleanup word write, so the current FallDown frame
stays visible until the new GetUp63 begins. A private recovery claim joins the
old body to the new allocation; numeric callbacks cannot supply this transfer.
Incoming NPC damage retains its separate selected-event proof.

## Persistence and authority

Unconsciousness belongs to the actual Resource owner and its ScriptEngine draft.
Copied coordinators, arbitrary callbacks and raw Resource snapshots cannot
install this state. The complete Server restore joins Resources, native goals,
CurrentAid, physical pose, Calendar and scheduled recovery through their genuine
owners. A client cannot request these private writes.

World89, Native25 and rules185 describe this development layout. Native25
distinguishes an active knockdown allocation from a completed prone origin and
accepts the separately initialized GetUp63. Restore validates the terminal
FallDown artwork against the actual content. Protocol48 retains its format.
Older development saves are rejected without migration.

## Scripted damage and healing

The selected player can receive additional nonfatal scripted HP or fatigue
damage while falling or fully prone. These writes retain the existing body and
recovery deadline. The Resource owner's private unconscious flag distinguishes
this supported state from an arbitrary negative-fatigue snapshot.

Fatigue healing follows the original `4B58C0` flags0 branch: positive healing
uses signed32 subtraction and the absolute `45D5A0` setter. Healing from negative
fatigue to zero leaves the actor unconscious. Crossing from below1 to positive
fatigue calls the actual `434DE0` GetUp constructor after the setter. Nonpositive
healing does not invoke the setter. The living branch's final `4B80E0` call
requires the genuine inactive local-turn owner. An existing type8 recovery event
keeps its original deadline throughout these operations.

Further exhaustion while GetUp63 is playing can interrupt that allocation
through the fatigue setter's original goal arbitration and cleanup, then create
a new FallDown62. Another positive healing transition starts a fresh GetUp.
Neither scripts nor clients can supply the private claims that transfer body
ownership between these allocations.

Negative scripted fatigue damage follows a different original path. `4B4390`
uses the absolute setter but does not call `434DE0`. Damage that raises fatigue
to zero preserves unconsciousness. When it raises fatigue above zero while an
actual pending or running FallDown62 remains, that allocation continues normally.
At its terminal `42E460` check it replaces its own frame with GetUp63 through
control `7000003F`, with the original200ms delay. Slot, generation, allocation
serial and initialized62 DATA stay unchanged. GetUp then plays and performs its
own standing cleanup. No separate constructor or new allocation is substituted.

Admission requires the genuine World, Native, active damage coordinator and
ScriptEngine draft, together with the retained62 and its actual CurrentAid body.
A completed prone body has already released62; direct damage wake in that state
still faults without applying changes. Positive fatigue healing remains its
supported explicit GetUp path.

## Incoming projectiles

The original nearby Native NPC can shoot the unconscious player through its
actual ranged release, projectile flight, impact notification and shared damage
handler. Nonfatal HP and fatigue damage preserve the current falling/prone body.
The damage handler requires the genuine Resource owner's unconscious state;
negative fatigue in a raw snapshot grants no permission.

The same real bow release can cause lethal damage on the unworn falling/prone
player with combat mode disabled or still enabled. Default death preserves
FallDown while joining its body handoff and any genuine combat-exit installs
to the projectile's spatial/light receipt. A Dying veto retains the independent
body and its original combat mode. See [incoming arrows](ORIGINAL_PC_UNCONSCIOUS_DEATH.md#incoming-arrows)
for the supported scope and checkpoint/rollback checks.

An arrow can also kill the player during separately initialized GetUp63 or
GetUp63 reached by62's in-place frame replacement when
combat mode is already enabled and fatigue remains positive after impact.
Default death runs the real GetUp cleanup before selecting death artwork;
a Dying veto lets recovery finish as ready Stand without reviving the player.
Its exit, word/offset cleanup and projectile effects share one transaction.
The selected NPC bow can also draw an already recovering, noncombat PC during
attack selection; that entry preserves the actual GetUp allocation and frame.
Both initialized63 and retained62/current63 use the target's own idle-query
header. Entry during an already launched arrow's impact remains separate.

Lethal scripted HP damage also handles exhaustion's pending62 before its first
body word. Default death retires that real allocation without installing
FallDown; a Dying veto leaves it to fall and retain its prone body. See
[death before FallDown begins](ORIGINAL_PC_UNCONSCIOUS_DEATH.md#death-before-falldown-begins).

Impact notification calls `4B3F50` even when combat mode is disabled. Its original
`4B3F80` toggle reaches CanAct and returns on the unconscious player, without
changing combat mode, ART or music. That return is implemented through the
original control-flow kernel with fresh authoritative reads. Other reached
combat-entry tails still require their own implementations.

Notification's `423300` query now examines genuine physical slots and their root
headers, including FallDown. The separate `423470` query examines the first
eligible physical slot: depth0, root below3 and Stand0 artwork. It does not assume
that every primary player goal is a fidget.

GetUp63 retains independently owned secondary goals allowed by its actual
constructor arbitration. An arrow can leave foreground damage45 alive alongside
the falling player. Requiring every player slot to be empty incorrectly rejected
healing in that state; admission now validates each retained secondary payload.

## Lethal scripted damage

[Death while unconscious](ORIGINAL_PC_UNCONSCIOUS_DEATH.md) adds the original
fallen-body death31 branch and Dying12 veto. It retains negative fatigue and the
existing recovery deadline; dead actors do not heal or wake when that event
expires. Default death adopts the existing FallDown body, while veto retains its
independent knockdown owner. Lethal scripted damage also interrupts pending or
active GetUp through its own standing cleanup; a Dying veto retains that63
until its normal cleanup. Fresh-server checkpoints preserve these outcomes.
This also covers GetUp reached by62's in-place replacement: its active63 frame
owns the standing cleanup even though its initialization remains62.

## Verification

The opt-in original-data replay is
`@openarcanum/agate/tests/authority-source-pc-exhaustion.test.cts`. A private owned
TS script sets fatigue to1 through the game API. Ordinary public combat/run
commands then exercise the real running counter; saved state, actor positions
and timer fields are never edited to produce exhaustion.

The checkpoint-linked replay covers:

- Natural running exhaustion, centered movement retirement, FallDown and a
  completed prone body with no active knockdown allocation.
- Fresh and same-world prone restore; four invalid saves rejected without
  changing the world; public movement refused while unconscious.
- Idle recovery from0 to3 at game clock80000, a fresh GetUp63 and save/load
  during GetUp, followed by standing cleanup and public combat exit.
- Seven-owner committed undo and a later World apply failure at both exhaustion
  and recovery: native state, actor animation, overlays, lights, scripts,
  Resources including the private unconscious flag, and player pose.
- All54 checkpoint sections preserved on pause and fresh restore. Teardown
  releases entities, archives and the server timer. Accepted replays produce no
  console/client errors.

An additional paired check uses an owned TS script to request a real recovery
timer, then exhaust the stationary player through the game API. Damage at78000
and a real50ms frame leave FallDown running at78400 before the unchanged80000
timer. Recovery replaces slot0/generation1/serial0 with a new63 allocation at
slot0/generation2/serial1, without retaining the old cell or any queued old
event. Seven-owner undo and late-fault rollback preserve the original62 state.
Fresh GetUp restore and ordinary standing complete. A companion case exhausts
earlier, lets62 retire normally, and rechecks prone restore, four invalid saves,
recovery and completion using the same engine. These checks run in noncombat
mode; the earlier running witness remains a separate scenario.

`authority-source-pc-unconscious-care.test.cts` adds paired falling/prone checks
through an ordinary editable owned TS module. Both receive fatigue damage to−5,
nonfatal HP damage and HP healing, restore the negative-fatigue checkpoint with
all54 sections unchanged, then heal to−3,0 and1. Zero/negative healing preserves
the body. Healing to1 verifies seven-owner undo and late-fault rollback before
successful GetUp. Further scripted damage interrupts GetUp, and healing starts
it again. Each resulting saved GetUp is loaded by a fresh server and advances
through ordinary standing cleanup. Raw Resource restore still rejects these
unconscious snapshots outside the complete Server restore.

`authority-source-pc-unconscious-combat.test.cts` witnesses the original NPC's
arrow changing30 to29 HP and0 to−3 fatigue while retaining the same body frame.
It verifies seven-owner committed undo and late World-fault rollback, a complete
54-section unconscious checkpoint restore, completion of the selected projectile
callback before attacker cancellation, and healing through zero into GetUp.
Paired falling/prone runs produce saved GetUp states for fresh-server standing
completion. The bounded native callback loop and later ordinary async frames are
separate cadence inputs; they do not establish performance or rendered parity.

`authority-source-pc-damage-wake.test.cts` covers negative scripted damage through
−2,0 and1 fatigue, both before FallDown begins and while it runs. It verifies
seven-owner committed undo and late-apply failure, unchanged recovery deadlines,
same-allocation62→63 replacement, standing completion and pause. Warm and fresh
checkpoints retain all54 sections, including the positive-fatigue FallDown and
its in-place GetUp. Three malformed saves are rejected without installing them.
A separate completed-prone replay verifies direct-wake refusal and ordinary
explicit healing. Cached damage, consciousness, FallDown and GetUp functions and
both512-byte tables are checked against the supplied executable; this is not a
new Wine visual comparison.

Test hooks observe transactions without retaining mock call histories. Heavy
jobs run sequentially with the existing memory/time ceilings and project-local
scratch/logs. A diagnostic memory-limit failure and earlier lifecycle failures
remain excluded from acceptance. The chosen clock cadence is a test input;
these checks do not establish a universal exhaustion rate or native frame rate.

## Remaining work

- Unconscious melee and critical-hit gameplay witnesses, incoming fatal
  projectiles entering combat at impact after GetUp starts during flight, fatigue recollapse,
  simultaneous NPC death and PC unconsciousness, and Off/death interruption
  combinations need their complete owners and witnesses. The qualified paths
  include nonfatal scripted damage/healing, lethal scripted damage on a
  noncombat falling/prone player and selected nonfatal/fatal NPC projectiles.
- Direct negative-damage wake after62 has retired remains gated. Incoming combat
  damage and general action interruptions of in-place62→63 recovery need their
  separate gameplay witnesses beyond the positive-fatigue, already-in-combat
  lethal-arrow slice; lethal scripted HP is also covered.
- Matching active source spells, nonempty worn triggers, other equipment/body
  profiles and turn-based accounting remain gated.
- This slice does not establish general critical-hit unconsciousness, campaign
  combat coverage, GPU pixels, audio or Wine visual/performance parity.
