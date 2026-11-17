# Death while the player is unconscious

The selected Source Native player can receive lethal scripted HP damage while
FallDown62 is playing or after its completed prone body has released that goal.
This extends [exhaustion and recovery](ORIGINAL_PC_EXHAUSTION.md). It is a bounded
authoritative server integration for the existing original-data player profile.

## Original behavior

The original `45DA20` death driver invokes Dying12 before its default tail. A
veto retains the actual lethal HP value and suppresses default death31, corpse
flags and type24 decay. It does not resurrect the actor. An already running
FallDown remains an independent owner and may finish into its normal prone pose.

Default death follows the original absolute32000 HP-damage tail and schedules
its type24 request. Goal31 has priority5 and retires the old priority3 FallDown
allocation through its defining interruption cleanup. It keeps independently
owned secondary goals permitted by the original arbitration.

The complete original goal31 table is at `005A93D0`, referenced by `005B044C`.
Its row2 fallen-body query takes the true edge directly to row6 effects. It
skips ART selection and animation begin; it does not push a GetUp child or play
FallDown again. The initialized frame-AID operand stays `FFFFFFFF`. Ordinary
corpse finish applies Flat and NoBlock (`0x404`), and cleanup selects the current
body's terminal frame when necessary.

Death does not reset fatigue or remove an existing type8 recovery timer. On a
dead actor that event expires without healing fatigue or requesting GetUp.
Ordinary HP and fatigue healing also take their original dead-actor no-op path.

## Ownership and persistence

A private, synchronous default-death claim transfers the existing CurrentAid
binding from the real FallDown origin to the new death allocation. This transfer
preserves the word. It is not a `43EB30` ART installation and does not invalidate
lights. Later corpse cleanup uses the genuine death writer for any frame change.
A Dying veto retains the separate knockdown binding instead.

The Resource owner records whether lethal damage began on a genuinely
unconscious player. Dead, low-fatigue state must retain that provenance; raw
negative-fatigue snapshots and arbitrary numeric callbacks cannot authorize it.
Nested calls retain their normal script attachment and fresh invocation locals.

World89, Native25, PC-death schema3 and rules185 describe this development
layout. The saved death image includes low-fatigue provenance and, for inherited
bodies, the old FallDown cell and word. The full restore joins Resources,
CurrentAid, common allocation history, physical pose and scheduled events. A
historical origin must be retired and within the actual scheduler generations
and allocation serials. It grants no execution authority. Protocol48 is unchanged.
Older development saves are rejected without migration.

## Death during recovery

Lethal scripted HP damage also works while GetUp63 is pending or playing.
Default death uses its original priority5 arbitration and the actual63 root
cleanup (`42B090`). That cleanup cancels the old events, restores Stand/frame0,
centers the offset and retires the old allocation before death31 selects ART.
A pending GetUp can still display FallDown7, but its63 cleanup means that body
must not be inherited as a fallen death origin.

A Dying12 veto retains the independent GetUp goal. A pending GetUp reaches the
original CanAct false return and cleans up without starting its animation. An
already running GetUp advances normally and cleans up to standing. Neither path
adds corpse flags or a death goal after the veto; lethal HP remains authoritative.

The death codec permits an unbound vetoed GetUp word only as detached metadata.
The full Native restore must join it to the real63 frame, retained payload, common cell,
CurrentAid binding and Resource death state. Numeric DTOs grant no live writes.
World89, Native25, PC-death schema3 and protocol48 retain their formats;
rules185 rejects preceding development saves.

The same death handling covers GetUp63 reached by62's in-place replacement
after negative scripted fatigue damage. That allocation retains initialized62
DATA, slot, generation and allocation serial. Death arbitration reads its active
63 frame to select cleanup. A pending63 may still display the last FallDown7
frame, but its GetUp cleanup restores standing before death31 chooses artwork;
the old FallDown must not become a fallen death origin. Dying veto preserves the
same initialized62 allocation with its63 frame, until its normal cleanup.

`authority-source-pc-inplace-getup-death.test.cts` reaches that replacement using
ordinary owned TS damage calls and asynchronous animation frames. Pending and
running GetUp cases cover default death and veto, seven-owner committed undo and
late apply faults, malformed saves, paused checkpoints, fresh-server continuation,
standing/corpse completion and dead recovery-event expiry. The native checkpoint
tests cover vetoed63 frames with both initialized62 and initialized63 DATA.

## Incoming arrows

The declared Native NPC's real bow release can kill the selected unconscious,
unworn player while FallDown is running or after it has become fully prone.
The actual active projectile damage invocation must own the victim, killer
operands and retained FallDown body before default death proceeds.

Default death adopts the existing FallDown word without installing new artwork
or invalidating the player's lights. Its unchanged Ground facts join the
projectile's spatial receipt, so the body handoff cannot discard projectile
motion or create a competing spatial writer. The canonical body ownership has
its own genuine CurrentAid receipt. A Dying12 veto retains the independent
falling/prone owner and does not add corpse effects. Lethal zero HP is retained
on veto; default death still applies the absolute32000 HP-damage tail.

Physical script-slot proofs retain the exact Manager allocation across a
projectile birth's registry generation. They still reject retired/replaced
actors, changed source headers and disposed script worlds. An unrelated birth
must not invalidate the existing Dying attachment during publication.

`authority-source-pc-projectile-death.test.cts` uses public owned TS calls to
leave1 HP and exhaust the player, then lets the actual bow release calculate
the hit. It checks seven-owner undo and late-apply failure, the same fallen
word, three malformed saves, all54 checkpoint sections, pause, fresh-server
continuation, corpse/veto completion and dead recovery-event expiry.

When combat mode is still enabled, default death runs the actual4B3F80 exit
first. Dead Critters bypass its ordinary CanAct guard. Exit clears bit18 and
weapon/shield selectors while preserving animation7 and its current frame;
the two43EB30 installs still invalidate lights. The original ART lookup uses
FallDown, and the fidget query observes the real62 slot without interrupting it.
Death31 then retires that allocation and inherits the resulting unarmed body.

The canonical word receipt retains the real knockdown binding through both
exit installs and then transfers it to the new death allocation. Its three
Ground facts operations join the projectile's single spatial receipt. The
same ordered light frame owns both PC semantic invalidations and the
projectile's changes. A Dying veto skips exit, preserves ready artwork and
combat mode, and retains its falling/prone owner. The saved vetoed body must
join that actual combat flag and knockdown allocation; numeric metadata alone
does not authorize a ready death body.

`authority-source-pc-projectile-combat-death.test.cts` enters combat through the
real player command before public TS exhaustion, then uses the actual NPC bow.
It checks the ready-to-unarmed transition, default and veto outcomes while
falling/prone, seven-owner rollback and apply faults, all54 checkpoint sections,
fresh-server continuations, pause and dead timer expiry. The cached4B3F80 bytes
are rechecked against the supplied executable; this does not establish rendered
Wine parity.

The same real NPC bow can kill the player during a separately initialized
GetUp63 while combat mode is already enabled. This witness uses original
healing to restore enough fatigue that the arrow's fatigue damage stays
positive. Default death exits combat while retaining GetUp, then interrupts
the actual63 allocation through42B090. Its semantic Stand/frame0 install and
centered offset reset join both exit installs and the projectile in the same
spatial/light transaction. Death31 has no fallen origin and selects its own
death artwork on the next native callbacks.

A Dying12 veto preserves the independent GetUp and combat mode. Recovery can
finish as ready Stand while the actor remains dead, without corpse flags or
decay. The saved ready Stand requires the actual combat bit and no remaining
PC action. Ready death ART and arbitrary frame numbers remain invalid.

`authority-source-pc-projectile-getup-death.test.cts` uses the real player
combat command, public TS fatigue/healing/HP calls and the native bow release.
It checks the actual63 frame at impact, rollback and apply faults, default/veto
checkpoints, fresh-server continuations, pause, body completion and dead timer
expiry. The `INPLACE` scenario uses negative scripted fatigue damage to recover
without allocating a new goal, waits for62 to replace its frame with63, and
checks the unchanged slot/generation/allocation serial. At the real bow impact
it verifies initialized62 DATA and a running63 frame. Default/veto live and
fresh-server replays cover the same rollback, checkpoint and timer checks.
Both qualified paths start in combat and retain positive fatigue after impact;
impact-time entry after recovery starts during an existing arrow flight, fatigue
recollapse, melee and self-hit death remain separate work.

The `NONCOMBAT` replay starts the recovering player outside combat. During the
NPC's native attack selection,4B3F50 draws that actual target without replacing
its GetUp frame. Both native weapon-word installs retain the private recovery
binding. Idle queries use the target's current63 header and actual common slot,
including initialized62/current63 recovery, rather than the attacking NPC's
root. Public pending-pose reads remain blocked. The entry itself is tested with
seven-owner committed undo before the later lethal-arrow checks. This is attack
selection's entry, not a claim about entering combat at impact after an arrow
was already launched.

## Death before FallDown begins

Exhaustion can initialize and queue62 before its first callback installs FallDown
artwork. Lethal scripted HP damage in that interval now interrupts the actual
pending allocation. Admission requires its initialized62 DATA, single untouched62
frame, flags1, state0, no callback in progress and no existing knockdown or prone
word binding. The default-death invocation and common allocation still own every
write; detached checkpoint fields cannot authorize this cleanup.

The original62 table at `005AD1D0` has a null cleanup callback. Retirement cancels
its event and frees its slot without installing a body word. The existing Stand
word makes death31's fallen-body query false, so death selects its own artwork.
There is no inherited FallDown origin. A Dying12 veto skips default interruption:
the pending62 remains independent, later falls normally and retains the final
prone body while dead. It does not acquire corpse flags or a decay timer.

`authority-source-pc-pending-fall-death.test.cts` uses public owned TS exhaustion
and lethal HP calls while paused, checks seven-owner rollback and late apply
failure, and compares all54 checkpoint sections before and after restoration.
It covers default and veto outcomes, fresh-server continuation, malformed saves,
pause, completed poses and dead recovery-event expiry. Cached original function
and table bytes are checked against the supplied executable; rendered Wine
comparison remains separate.

World89, Native25, PC-death schema3 and protocol48 retain their formats;
rules185 rejects preceding development saves.

`authority-source-pc-getup-death.test.cts` covers pending/active GetUp with default
and veto outcomes through owned TS damage and healing. It checks seven observed
owners on committed undo and late apply faults, three malformed saves, paused
state, all54 checkpoint sections, fresh-server continuation, actual63 retirement,
selected death ART, vetoed standing cleanup, dead healing no-ops and expiry of
the retained recovery event without resurrection. The private veto fixture has
one declared owned Dying12 slot; original actor data remains untouched.

## Verification

The opt-in `authority-source-pc-unconscious-death.test.cts` replay loads the
original map, player, native NPC and artwork. An owned editable TS module
exhausts the player to minus5 fatigue and requests lethal31 HP damage through
the public game API. The death is exercised during FallDown and after it ends.

The veto scenario declares one empty owned Dying12 slot in a separate private
fixture and installs its TS module through `changeScript`. The original fixture,
prototype and actor files remain unchanged. This is a modded-script witness,
not a claim that the retail player has that Dying hook.

The checks cover default/veto outcomes, seven-owner committed undo and late
apply-fault rollback, paused snapshots, all54 checkpoint sections on restore,
fresh-server continuation, malformed-save rejection, terminal body ownership,
corpse collision flags, dead healing no-ops and expiry of the original recovery
event without resurrection. Default death inherits FallDown with its frame-AID
sentinel intact; veto keeps its independent prone origin and no corpse effects.

All replays use ordinary async simulation frames and yield between fully
committed boundaries. Heavy jobs run sequentially under existing memory and
time ceilings, with project-local temporary files. Diagnostic failures remain
separate from accepted runs.

## Remaining work

Incoming fatal projectiles with other mixed Native physical updates, noncombat
GetUp entry, fatigue recollapse, melee/critical-hit witnesses, worn triggers,
matching active source spells, Off transitions and turn-based accounting need
their complete owners and runtime verification. This increment does not qualify
campaign-wide death behavior or Wine/GPU/audio/frame-rate parity.
