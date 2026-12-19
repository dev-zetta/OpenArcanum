# Original idle animation (goal 2)

The original calls this `Fidget`. It is an animation goal, including the standing
loop used after entering combat. Its request, common scheduler allocation and
callback execution are separate operations.

`OriginalFidget.ts` implements request admission. `OriginalActorGoalData.ts`
preserves the sparse fields initialized by the original constructor. The actual
Source World owns registration on the common scheduler. It allocates a distinct
cell and schedules the first event five native time units later.

`OriginalFidgetAnimation.ts` implements the named callback kernels.
`OriginalFidgetGoalRun.ts` implements the five-state goal and its cleanup tail.
Both accept explicit host operations. Neither grants an actor, animation word,
scheduler allocation or Source mutation permission.

| State      | Original callback | Behavior                                                                   |
| ---------- | ----------------- | -------------------------------------------------------------------------- |
| 0          | 42CA90            | Read animation-active bit 0x10; choose begin or update                     |
| 1          | 42CF40            | Advance a frame, or test continuation at the end                           |
| 2          | 42CDF0            | Begin animation; schedule its frame interval on success                    |
| 3          | 433270            | Debit literal action cost 1 and terminate                                  |
| 4          | 4298D0            | Continue while in combat, or while flag DB.2 and close to the party anchor |
| Cleanup 14 | 42B090            | Original root cleanup with argument 1                                      |

The complete 512-byte executable table is at 005A5DD0, with header
`[5, 1, 0, 0, 0, -1, -1, -1]`. Inactive rows are preserved. Parameter selector 8
is a frame operand; it does not mean animation number 8.
The original 44DD80 resolver reads its low word at `currentFrame + 8 + 8*8`,
or offset 0x48, and writes D08. Constructor word 0x12 initializes it to -1.
The host must still recover and validate the actual frame and object references
before using this numeric projection.

Beginning permits signed distance 30 from the actual party anchor; continuation
through DB.2 requires distance strictly below 30. Combat continuation returns
before querying DB.2 or distance. A begin argument of -1 resets the current ART
frame to zero before checking object status. Critter incapacitation checks are
separate from noncritter behavior.

The frame interval is integer `1000 / rawFps`, with the original 100 ms fallback
on failed ART lookup. Idle does not apply attack weapon-speed adjustment. The
common control loop multiplies delays by eight for native ticks; a zero delay
becomes one millisecond before conversion. The runner retains the accepted
event clock and its explicit current/previous-event scheduling base.

Update plays voice category 3 at frame 1, marks bit 4 at actionFrame minus one,
and invokes the actual frame owner. At the final frame it calls 502700, an ART
type query, then clears bit 0x10. That query does not reset the animation.
The older attack kernel calls the same query port `finishArt`; that legacy name
must not be interpreted as a reset when providing its future native backend.
Missing ART out-buffer fields are consumed only on branches that need them.

Termination preserves forward cleanup, path reset, event cancellation, the
mode-dependent reverse cleanup, slot release and the event post-interrupt tail.
External interruption and callback-budget interruption omit that last tail.
Numeric inputs remain immutable across steps and faults. The host must poison
the authoritative transaction on failure and retain the actual common event
across callback/control boundaries.

## Integration status

The Source World now executes the selected player's first goal2 event with the
actual initialized frame, common allocation, Reference and Script draft. A
private begin-callback claim authorizes the player's own canonical reset writer;
it accepts no raw caller word and uses no NPC mutation capability. Equal-word
installation retains its required invalidation. Canonical AID, Ground facts,
light and overlay presentation join the same common transaction.

The scheduler exposes a separate `stageFidgetFrameInterval` operation. It requires
the actually selected fidget event and changes only CFC. The existing restriction
on Run/Heal/Attack path-scratch writes remains. Retained path/extra-target data,
rollback, retry, other lanes, foreign keys and retired plans have focused tests.

The original-data Source363 witness starts the actual PC Stand animation, with
flags 0x11 and a 200 ms interval from its captured raw FPS. Apply/undo restores
the observed Script/RNG, Native state, Ground, lights, References, pool, physical
pose, canonical words, common scheduler and prior fidget state. Retry and public
publication pass, then the same event completes and queues its next deadline
1,600 native ticks later. Prior NPC facing, combat entry and complete attack
start remain verified in that same scene.

Source364 advanced the NPC attack through frames 1–3 and exposed the player's
subsequent 43F7F0 frame update. Source368 now executes that actual player event:
canonical and Ground AID advance from 671088641 to 671105025 (frame 1), with
full observed apply/undo/retry and public publication verified. The existing
PC first event and original queue order remain intact; the NPC reaches frame 6
before the next unsupported native attack-release callback.

The captured Default/Stand ART has five frames at raw FPS 5. Its decoded deltas
are retained privately, after every converted palette/rotation is checked
against raw ART. Every selected Stand delta is zero; that fact is read from
captured content rather than inferred from the animation name or `animated`
metadata. Retaining derived motion does not change the raw-source content
identity, as confirmed by loading the same checkpoint/content generation.
Nonzero player deltas still require a PC physical-offset operation owner and
fail explicitly if reached.

A separate transient advance claim requires the actual selected goal2 callback,
registered PC, immutable content, common cell and current transaction. Nonzero
combat frames retain private fidget provenance; ordinary gait/raw-word setters
do not gain frame permission. Applied canonical state remains observable before
publication so it can be inspected and rolled back; prepared candidates remain
hidden. Idle movement kinematics and normal Walk/Run admission remain separate.

The public pose carries a bounded stationary `stand` frame/weapon projection,
which cannot coexist with locomotion animation. The client selects Default/Stand
through a detached render descriptor, preserving equipment and original source
visuals. It displays the exact committed frame without local extrapolation or
reloading the atlas on each frame. Actual Sprite/texture and transport tests
cover this path; these are not GPU acceptance or audio playback evidence.

At that October milestone, voice3 at old frame1, continuation, cleanup/retirement,
nonzero frame offsets, cancellation and active combat saves remained subsequent
work. The current external-interruption scope is described below.

Private evidence is under `local-data/research/2026-10-30-pc-fidget/attempt1` and
`local-data/test-results/2026-10-30-native-close368.json`. The readiness receipts
matched the full table and recovered function instructions to the protected
executable. Client rendering/audio and active combat saves remain separate
verification requirements.

## Current PC external interruption

The internal item-use constructor now arbitrates the actual PC's common slots
and can cancel its noncurrent goal2. The private external invocation owns the
three cleanup boundaries: event cancellation, `42B090`, and slot retirement.
It does not run the event-origin post-interrupt tail or borrow an NPC writer.

The PC's canonical AID writer derives standing frame0 from its actual word,
preserves body/equipment/rotation, and clears the retired fidget binding.
The centered physical pose is proved by the PC motion and actual Ground owners.
The zero-offset setter includes mode0's render invalidation and the primary/four
overlay light-position update through the real light service. Ghidra3363 confirms
`4423E0`, `444270`, and `4DD0A0`; equal offsets still reach these operations.
Text/floater hooks, concealed artwork, detached-pose flags and interruption of a
currently executing PC callback remain explicit unsupported branches.

Existing notification validation no longer invokes the mutating current-ID
getter. `peekCritterGoalNotification` reads only already initialized mobile
identities, preserving the notification byte contract while another lane owns
a staged Reference capture commit.

The actual 3,420-object scene3365 walks the PC through public movement, reaches a
nonzero idle frame through NPC combat, then verifies discard, fault rollback,
applied undo, publication, and fresh-host restoration across 21 world views.
The PC slot is reused with a new generation and its retained200ms interval;
the actual NPC attack and queued event remain unchanged. Eight checks pass with
empty diagnostics and clean teardown. This proves the external constructor path;
normal PC goal2 termination/post-interrupt, wider motion, and item-use execution
still need their own integration.
