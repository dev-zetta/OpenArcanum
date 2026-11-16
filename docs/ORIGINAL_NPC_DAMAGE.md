# Original NPC wounds and natural recovery

Enrolled original Source NPCs now support conscious nonfatal SCRIPT 60 HP
damage, native HP healing, immediate AI decisions and saved Resting (type 7) recovery.
The existing [fatigue path](ORIGINAL_NPC_FATIGUE.md) shares the genuine
Server/Resource coordinator. General weapon combat and death remain incomplete.

## Damage and healing

The original `4B4390` path retains TakingDamage (slot 23), its null script attacker,
default-action veto, all five resistance queries and original setter order.
Normal, Electrical and supported Fire channels use native signed 32-bit addition
and clamping. Actual worn Armor contributes its ordinary and adjusted magic
resistance. The NPC must remain conscious and alive. The positive HP branch
reads the original HP percentage and leader relation; current admission has no
party leader. Reached Fire armor durability, Poison, death and other unavailable
effects fail the whole transaction. A null script attacker skips the original
attacker/weapon tail `4B5580`; weapon hits must use their real World context.

The absolute `43D530` setter requests Resting whenever remaining HP damage is
positive, including a same-value write. Health, fatigue and zero Poison setters
keep their separate notifications. Canonical injuries never rewrite MOB/PRO
seeds. `ctx.game.healHp` follows the positive-amount/nonzero-damage gate and
native subtraction/clamp. Its realtime reaction tail returns without damage AI.
Partial healing coalesces Resting; complete healing leaves its terminal event.

## Wounded AI

Immediate `4A84F0` and ordinary heartbeat AI now execute actual recovery queries
below 90% HP. `4C91F0`/`462760` retain dense current inventory order and the first
Generic item with flag 8, including worn/depleted kits. A genuine empty result
requires the actual substitute-inventory relation to be null. Selected kits
retain their real Reference; successful item actions still require their owner.

The empty `4CCA90` candidate branch reads current inventory, Source item
spell-mana/action fields and genuine Resource/effect MagicPoints. It respects
the wielded-item shortcut, item category flags and positive MagicPoints gate.
Positive candidates keep their explicit spell/item effect requirement. No kit,
spell, random draw or process-global negative cache is invented. NPCs without
healing resources can therefore continue through categories6,5 and4 normally.

## Damage during an NPC callback

An actual Heartbeat19 script can damage its NPC or call a script which damages
another enrolled NPC. Each immediate `4A84F0` reaction gets a fresh invocation
context while retaining the same world and Script transaction. The original
function constructs its own 56-byte automatic context on every call.

The parent callback resumes with its own context and Heartbeat result. A child
reaction never runs another Heartbeat or advances a recurring timer. Damage to
the recurring actor shares that actor's existing map-cache participant; another
actor owns a separate participant. Nested A → B → A execution restores the
correct reservations. Caught child faults still invalidate the enclosing work.
Unrelated pending callbacks and reentry before the actual native body starts
remain rejected. Existing Script and host execution limits are unchanged.
The Source owner explicitly joins the currently running parent before sharing
that failure scope. Independent kernels, including another world's reaction,
retain independent failures; a copied or stale parent Host grants no relation.

Original-data tests witness a heartbeat dealing five Electrical damage before
returning SkipDefault. Its explicit AI reaction still executes, HP changes from
38 to 33, and the recurring callback advances once. A second scene calls another
NPC's script first: HP changes from 54 to 49 on that NPC and from 38 to 33 on
the recurring actor. Each owns its Resting timer; the companion's existing
fatigue damage also receives its native recovery timer. Both scenes verify
complete apply/undo/retry, public save/load, raw-seed preservation and teardown.
The first also catches an unsupported Poison operation after the reaction and
verifies that the entire preparation rolls back.

The cross-actor fixture gives bystanders explicit owned SkipDefault heartbeats
to isolate these reactions. The self-damage fixture retains their ordinary
converted heartbeat scripts. These are owned test setups using original actors,
not retail new-game startup or general weapon-combat acceptance.

## Resting7 and checkpoints

The HP setter schedules one event per actor after 3,600,000 game milliseconds.
Repeated writes preserve its ID, deadline and calendar stamp. `45EA00` consumes
a PC event without regeneration; original PC-led NPCs also skip regeneration.
Current Source NPC admission has no PC leader.
A dead NPC's existing event is consumed without regeneration or a replacement
timer. Finalization and restore preserve that terminal state, using the same
dead-holder policy as type 8; living injured actors still require their timer.

Eligible living NPCs enter `45E910`: at least one elapsed hour, HP recovery of
HealRate times hours, and fatigue recovery of three times that amount. `45A820`
returns signed game-second difference; unlike Fatigue (type 8) there is no shift by 3
before division by 3,600. Native multiplication/subtraction precede clamping.
Remaining injuries use the original setters and coalesce/requeue type 7/type 8.
Recovery invokes neither TakingDamage nor immediate AI.

Finalization and restore validate required timers against actual canonical or
prepared saved resources and calendar origin. Missing, duplicate, foreign or
timestamp/deadline-mismatched events fail before installation. Checkpoint 65 and
protocol 23 retain their shapes; compiled module hashes identify script content.

## Verification and remaining work

Sixteen explicit Ghidra function bodies were freshly matched to the protected
executable: HP setter, Resting dispatch/regeneration, elapsed time, inventory
selectors, spell-pool gates and HP percentage. No broad automatic analysis or
original-project mutation was used.

An owned readable TS module damages an unchanged Shrouded Hills NPC. Worn Armor
gives 10 normal resistance: a 20-point Normal hit deals 18; Electrical 5 deals 5.
HP follows `38 -> 20 -> 15`, sharing one Resting timer. Late failure restores the
full earlier state. Partial/full healing applies and undoes. An actual installed
TakingDamage script vetoes unsupported Poison. Fatal HP, Fire armor durability
and removal of the last required timer fail atomically.

The final replay uses freshly compiled retail and owned modules. It also applies
and undoes fatigue damage while HP is already injured, preserving both timer
families and restoring the complete earlier transaction state.

Fresh public checkpoints span 1,800 production clock steps across one game hour.
HP stays 15 at 20/40 minutes, then rises to 18 at the original deadline. Damage
changes 23 to 20; the next event is due at 7,200,000 with stamp 57,600. The damage
hook is untouched. Ordinary Pause drains due AI at each boundary and saves those
effects. Scenes release their world and assets on teardown.

Long clock tests yield between frames, matching production event-loop jobs.
Without this boundary, WeakRef keep-alives retain hundreds of planning frames
until the job ends. That diagnostic hit 512 MiB; the event-loop run completes at
the same limit. No memory ceiling was raised.

NPC projectile/weapon hits still need genuine attacker, threat and animation
owners. The current native combat adapter declares one archer attacking the
controlled PC; general NPC targets need their own target and reaction bindings.
Poison, Fire item durability, successful healing items/spells, parties,
unconsciousness/GetUp and death remain incomplete. No new Wine, GPU/pixel,
campaign-completion or realtime-performance acceptance is claimed. Original data
and detailed verification receipts remain private.
