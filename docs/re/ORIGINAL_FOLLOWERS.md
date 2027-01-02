# Original follower movement and orders

## Waiting-door dialogue and recurrence, 2026-11-17

The hybrid Follow owner retains its accepted main goal while waiting for a
door action. Its recurring follower request now recognizes that goal instead
of rejecting the pending door and halting the world. Ordinary movement, fault
and unavailable-actor restrictions retain their existing owners.

Source conversation admission can cancel this actual waiting child in the same
transaction as dialogue. The owner checks the current Follow path, next
cardinal step, selection and behavior-tree action; it never accepts a caller’s
door DTO as permission. Cleanup removes the waiting request and Follow child
without opening the portal or running Unlock/Use. The existing AI/Party/facing
composition remains the sole brain writer. An already executing synchronous
door action is a separate boundary: reentrant dialogue still refuses until
its defining in-flight cleanup is implemented.

The opt-in `door-dialogue` Source replay preserves the original Sogg and inn
door bytes and uses the existing imported D17 packet catalog. Its authored
player spawn outside the inn lets actual Follow reach the closed door. It
checks normal opening and traversal, reentrant refusal, dialogue cancellation,
all54-section committed undo/late-fault rollback, waiting/cancelled checkpoint
restoration and absence of a replayed opening after cancellation. No NPC pose,
path or pending task is manufactured. A fresh process loads the actual waiting
checkpoint and repeats the continuation for a full saved-state comparison.
This is headless hybrid-engine evidence;
rendered/Wine and complete native Portal animation scheduling remain separate
qualifications. Rules203 pins behavior; schema89, AI7 and protocol49 retain formats.

The reviewed Sogg profile uses `original-follow-v1` inside the authoritative
Utility/behavior-tree service. The same source NPC, party membership and script
attachments drive its behavior. This is a bounded ordinary-critter implementation;
the rest of the original NPC scheduler and campaign AI remain unfinished.

## Follow, Spread Out and Stay Close

Original `SO` sets `NPC_FLAGS` bit 16 before requesting a separate Spread Out goal.
If that bit was already set, it returns without another request. Scheduling can
fail while the flag remains set. `SC` clears the bit; it does not cancel an
accepted goal or movement child. Requests capture the current leader and commit
with the dialogue/script transaction. Waiting, dismissal or travel invalidate
inapplicable pending work.

Ordinary Follow acquires a leader strictly beyond Chebyshev distance 4, or 7 when
spread out. It captures a Near range of 2 or 5 at initialization. A nearby player
does not make ordinary Follow push the NPC away. A separately accepted Spread
Out goal can separate a too-close NPC along the original quantized ray, requesting
range+1 tiles (six when spread out). Completion ends that goal. The flag continues
to affect later Follow acquisition.

The parent Near-wait retry is 100 native milliseconds, represented as 800 game
milliseconds on the shared 8× clock. Initial scheduling uses five game milliseconds.
An active movement child keeps its captured range, gait, path and steering across
logical tile crossings. Stay Close affects a later initialization rather than
rewriting a child in progress. Nested NPC-led party simulation remains unsupported.

## Motion and rendering

The authority loads all eight rotations of source Walk and Run ART motion from
converted `Meta.json` and `Stage.json`. Clip metadata and signed frame deltas enter
the content fingerprint. It never substitutes a constant tile velocity or a
guessed Run multiplier. Private converted source artwork remains local.

The reviewed ordinary speed comes from effective Dexterity, its extraordinary
bonus and native limits. Native Walk/Run frame cadence uses the original integer
tables, truncation and delay clamps. The first update is due immediately and
increments the ART frame before applying that frame's motion. Logical occupancy
can cross into a tile before reaching its center. A saved crossed phase retains
the sub-tile offset until the original directional center predicate succeeds.
Straight continuation preserves frame phase and overshoot; turns and normal
path completion have explicit native centering rules.

Source worlds request a 25 ms host tick interval, or a smaller configured interval.
The client renders the announced frame and screen offset. It does not extrapolate
source collision or advance native frames independently. Idle source poses use
Stand; original idle/fidget selection is outside this slice.

Protocol 7 NPC rows always contain `id`, `location`, `movement` and `sourcePose`.
An ordinary authored NPC uses `sourcePose:null` and its existing movement segment,
with an explicit `mode`. Source-policy NPCs use `movement:null` and:

```ts
sourcePose: {
  screenOffset: [number, number],
  direction: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7,
  animation: null | {
    mode: 'walk' | 'run',
    frame: number,
    frameDurationMs: number,
    elapsedFrameMs: number,
  },
}
```

## Near and authoritative effects

Original Near tests the leader's native floor/facade blocking causes and one
quantized adjacent traversal, with ordered cardinal subedges for a diagonal.
It retains the first blocker's original type. A non-wall first blocker can mask
a later wall; generic line of sight, combined occupancy and wall-only scans
cannot replace this predicate. Flat objects, Scenery.UnderAll, offset-derived
insertion keys and Wall/Portal ordering are handled by the source kernel.

Closed portal permission can invoke Unlock slot 3 transactionally without Use
or opening the door. A later movement action performs the supported opening.
Script faults roll back script effects; a completed script veto retains permitted
effects. Reentrant party, teleport or Off changes prevent stale AI placement.
Unreviewed portal/life/geometry cases produce explicit diagnostics.

Native lazy-sector insertion history cannot be reconstructed from eager JSON
loading. Equal native insertion keys use the runtime's stable ECS insertion
history. Route planning, player-route priority, multiplayer reservations,
conversation suspension and connected follower arrivals are modern engine
policies. This delivery does not establish full original path selection, Wine
timing parity, crowds, fatigue costs, polymorph, spell speed modifiers, follower
combat or campaign coverage.

## Persistence and evidence

Checkpoint schema 26 / rules v32 stores source AI state 6: accepted requests,
goal/child state, path index, frame deadline, offset and crossed phase. The world
AI wrapper remains version 2; ordinary authored profiles retain AI state 4, and
the earlier explicit hybrid follower policy retains state 5. Source membership
and spread flags remain in the world-owned original social ledger. Old development
saves reject; migrations are not maintained.

Tests use synthetic owned clips for scheduler, collision, aliasing, cancellation,
checkpoint, rollback, server/client validation and rendering behavior. Private
read-only executable research covers original 45F600/45F5C0, Follow/Spread Out
goal tables, Near traversal, 42E9B0/42EE90/42EF60, 437990 and ART frame movement.
The source input archive, executable and previous frozen candidates are preserved.
Actual-source host and native desktop witnesses are recorded separately from
owned tests; neither implies full campaign or reference-game parity.

The verified delivery passes all **1,525 Node tests**, **116 rendered UI cases /
1,000 assertions**, strict TS7 checks for 644 authored source/declaration files
and production builds, including all 2,399 private converted scripts. The actual
source host witness covers pending/active fresh-host restoration and SC during
a captured movement child. Native desktop acceptance covers 88 inputs, 16 Walk
and 16 Run rendering samples, 79 logical crossings and an exact moving checkpoint
restore at frame 6 / offset [-5,2]. The owned creation/combat/inventory/travel/lifecycle
regression passes 68 native inputs. Application errors, failed requests and
Sogg privacy errors are empty. Earlier failing fixture and timing-race reports
remain preserved with the successful evidence under ignored
`local-data/test-results/2026-10-15-follower-orders/`.

## Controlled-player movement boundary

The follower results above are separate from controlled-player movement.
Default player routes still use `AuthorityServer.STEP_DURATION_MS = 1000`.
The explicit experimental `--source-pc-walk` profile now joins the selected
PC16086 inputs, original Walk/Run clips and private motion owner to the Server.
Separate actual Source7 owner/observer Walk and Run routes now pass; the Walk
scenario includes a genuine idle generator birth. The current native Run check
passes after correcting an inaccessible Movement selector; UI9 covers all 162
cases across four fresh processes and production build50 passes. The preceding generator-enabled desktop Walk check remains a
separate Walk baseline.
The earlier fixed-roster desktop result remains historical. A source frame interval alone does
not establish a native tile duration; real-time responsiveness remains unfinished.

The 2026-10-19 bounded Ghidra export closes `0x00458A80`, reached by the speed
stat branch in `0x004B0490`. The complete 83-byte function and its 96-byte raw
region match the executable; the original executable and full project remain
unchanged. The helper obtains the current player handle, then checks whether
its `SPELL_FLAGS` contains every requested bit. Its stat-5 fallback applies
only to mask `0x200`, so it is not reached by the speed caller's `0x04000000`.
For the same controlled player, a clear speed bit gives no adjustment and a
set bit adds ten. This conclusion requires proving which actor owns that
world's current-player context; another actor's local flags are insufficient.

`AuthorityOriginalPcMotionInputs` now binds the actual controlled PC16086 to
its Manager allocation, Resources, current-AID owner and world-specific
Social/Campaign/Progression services. It reads effective Dexterity from the
current ledger or a genuine active script draft, verifies the ordinary source
effect64 branch and empty current Spell/Critter flags, then applies the native
extraordinary-Dexterity bonus and speed bounds. Unsupported current flags or
raw component edits refuse the read rather than silently becoming neutral.

Thirteen focused input cases pass, including real attribute purchases, active
script transactions, foreign-world rejection, late provider changes, restored
Resource epochs, pooled entity reuse and disposal. Standing-direction reads
return the genuine current word, with a callback-free final consistency peek.
A real late Campaign-provider direction commit is refused by the Resource-prefix
guard; the separate peek case verifies its callback-free authenticity checks. An explicitly test-owned encounter
reward funds twelve real ledger purchases: Dexterity19 gives speed19, while
Dexterity20 gives speed25. This witnesses the native threshold through the
progression API; it does not establish original-game encounter rewards. Genuine
Resource rollback restores the prior usable epoch. The returned input facts are
immutable snapshots and grant no future action or animation write.

An explicit `AuthorityOriginalCurrentAid` opt-in now owns the player's live
standing direction separately from the immutable imported Visual and canonical
prototype. A genuine script transaction stages the native word and render
invalidation, then installs both through the common world commit. Ten cases
pass for all eight directions, staged reads, equal setters, source spell-effect
orientation, late-failure undo and same/fresh-world scalar-image restoration.
The effect pool now admits those authenticated standing directions instead of
requiring the original south-facing word. These internal image tests do not
enable Server Save/Load or movement. The default content-only source capsule
still constructs the AID reader without a private writer; the separate explicit
runtime profile below retains the genuine writer, inputs and motion owner.

`OriginalPcMotionContent` now admits both gaits through a genuine constructed
AssetLoader inside the active authority content capture. It binds the selected
PC's native PRO, original missing-art rules and independently parsed eight-rotation
Walk/Run ART to the converted Meta, Stage geometry and signed frame deltas.
Missing Run, fallback to Walk, mismatched suppliers and copied readers refuse.
Ten content cases cover this binding, finalization, foreign worlds and disposal.

The original supplier export contains 133 files. Independent verification finds
all 65 existing Walk files byte-identical; Source7 adds 65 genuine Run files,
three raw suppliers and one explicit motion declaration, preserving every
Source6 file and the retained public Saves. The private stage contains 27,131
files. This is content provenance, not player-motion acceptance.

The optional SourceWorld startup operation constructs temporary genuine inputs
and a captured reader, retains only immutable clip content and contributes its
identity before the Server's content capture finishes. Six composed lifecycle
cases pass, including foreign capture rejection, failed intake retry and
teardown during asynchronous loading. With no motion declaration, Source6
keeps its previous content identity. The operation enables no AID writer or
new checkpoint fields.

The earlier content-only Source7 headless Server startup passes its one case
with no skips in 15.40 seconds, checking completed content capture, the unchanged
Stand pose, source Resources, empty overlay words and clean teardown. Production
build43 passes TS7 for 1,341 authored source/declaration files and compiles 2,411
scripts. Those results precede the experimental route driver.

The private motion owner now joins one semantic Walk/Run frame per genuine Script
draft to the live AID, physical occupancy, private offset and one common
reference/light update. Logical crossings precede target-center completion;
interruption keeps the last accepted offset and retires its deadline. The
explicit Editor runtime capsule binds admission to these genuine motion reads
without manufacturing native insertion history. The client renders the exact
announced frame and offset without advancing the frame locally.

The v3 opt-in Server also drives world-object Use approaches in Walk, retaining
the exact accepted command/target/context until centered Stand. Only then does
the existing action service run once in its own transaction. Idle inspection,
inventory transfers, dialogue and merchant actions keep their existing permissions;
Run preference remains plain-Move-only. Existing moving BUSY guards, clamped clock
and bounded due-frame debt remain. Collision still uses explicit current occupancy
and conservative AI reservations. Held-item Use/casting, character/combat mutations,
travel, Save/Load, mixed pending registry work and Resource-generation restore
remain unsupported. Default behavior remains unchanged. The actual Source7 Door,
private container Inspect and Sogg approach/Talk case and production build54 now
pass. The native Door pilot also passes all 23 gates after an ordinary 1600×900
window resize: real sprite Use, paused Walk, same-command centered action, idle
no-replay and near close/open. Two earlier 1280×900 HUD-occlusion failures remain
preserved. The current Hide panels / Show panels disclosure retains mounted
controls without game commands, keeps critical private/recovery pages visible,
and leaves Pause reachable. Focused 21 UI cases / 264 assertions pass. The new
default 1280×900 native pilot passes all 23 gates using actual Hide/Show without
resizing: paused Walk, the same Use command's centered action and two near toggles.
Full build55 passes; the directly loaded later smoke has its separate focused TS7
check. The void Light-population review retains every fresh roster/cache/phase
guard; its invocation reports 76 passes and one explicit-GC-dependent skip, with
no speedup claimed. This neither changes follower motion nor adds native
container/Sogg or Wine acceptance. The following Run evidence retains its completed v2 scope.

Normal generator ticks, births and retained AI now remain enabled. Genuine
same-allocation registration bindings preserve the exact active motion state,
frame, logical tile, offset, deadline and live AID without reseeding timers or
Resource epochs. Their generation/Inputs/Motion participants install after
References and before links/Light; Backend/AID/Pool binding follows the derived
prefix. Undo keeps reads quarantined until the actual outer registry rewind.
The generator-enabled policy is fingerprinted and announced, with native flags
and ordinary script/calendar/decay processing unchanged. Editor occupancy still
makes no native insertion-history claim.

Private-owner, capsule/Editor, client and trusted-bootstrap checks cover their
individual scopes. The separate actual Source7 owner/observer socket scenario
passes with original ART frame/offset, both partial crossings before target
center, a frozen paused phase, natural multi-segment completion, a real blocked
target and trusted retained-offset interruption. This headless result does not
establish desktop pixels, native player wall timing or Wine parity.

The preceding Walk milestone passed 95 distinct cases, including genuine
active-Walk registry publication and rollback/refusal fixtures. Earlier Source7
route6 passes with one NPC birth while the PC is idle (`activeRoute:false`),
changing 3,420 registry entries to 3,428, followed by clean owner/observer movement.
It is not an actual-world birth-during-Walk witness. Its production build48
passes TS7 for 1,349 authored files and 2,411 scripts. The preceding registry
failure remains preserved. That native-attempt5 passed all 20 desktop checks
in 84.715 seconds: original atlas/frame/offset, visible Pause/Resume and same-command
centered completion, with unchanged inputs and clean application/server shutdown.
Native-attempt4/build47 remains a historical fixed-roster desktop result. Earlier
roughly 14% loader profiling belongs to that policy and establishes no current
performance claim.

Current protocol 17 advertises the exact optional Walk/Run capability only for
this experimental host. A persistent client-session choice controls the next
Move's immutable boolean request; actual gait comes from the genuine motion
owner. Current retained/candidate carrying weight, Strength capacity and native
encumbrance below 4 join positive source FT under the conscious, empty-flag
branch. At higher encumbrance the accepted request clears and gait is Walk;
missing/foreign/changed inputs refuse. Run selector 6 uses the genuine Run atlas, with
50 ms frames in the observed speed 8 case, and normal finish clears the request.

Actual Run1 passes one unchanged-spawn owner/observer route in 63.41 seconds:
paused frame 6 / offset [-2,-1], same-command centered completion and FT 30 unchanged,
with all 27,131 source files preserved. This manual host-pump result establishes
neither general fatigue costs nor realtime/native performance. Four Run-policy
primary roots cover 1,008 PE-matched bytes; the periodic fatigue counter's
initialization/lifetime/call cadence and broader combat/flagged branches remain
unverified. Current verification passes 183 focused Node cases, UI9 covers all 162 cases
across four fresh processes, and production build50/native Run2 pass. Native Run
uses the genuine visible UI choice and loaded atlas, holds frame 1 / offset [17,9]
while paused and naturally completes the same command at centered Stand; all
21 gates pass with unchanged inputs and clean lifecycle. The first native
visibility failure remains preserved. See
[controlled-player movement](ORIGINAL_PLAYER_MOVEMENT.md) for the exact intent,
verification boundary and remaining moving-checkpoint work.
