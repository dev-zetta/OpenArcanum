# Original actor scripting

The authoritative script runtime supports reputation membership checks (SCR
condition 33), day/night standpoint writes (actions 45/46), PC quest reads/writes
(condition 6/action 16), and Fate rewards (action 117). These operations participate
in the enclosing script transaction. A later unsupported operation or failed
participant during preparation or apply rolls back pending actor, campaign, RNG
and script changes together. Publication follows commit; observer faults cannot
replay successful effects.

The public script SDK provides `ctx.game.hasReputation`,
`ctx.game.setStandpoint`, `ctx.game.setQuestState` and
`ctx.game.grantFatePoint`. Converted retail modules retain their original numeric
operation references. The handwritten SDK and converter remain redistributable;
retail scripts, source catalogs and executable analysis stay in ignored local
data.

## Automatic agent departure after original dialogue (2026-11-13)

The complete supported1330 →1329 →1338 route now has a fresh original-data
witness. Starting at the original PC position, three genuine eight-tile Move
commands and a final four-tile Move reach William. His original1330 heartbeat
opens1329 privately for the controlling connection. Four production frames do
not repeat the invitation; a stale reply is refused. Original replies2/14/18/39
complete the conversation, set global flag2132 and Dialog9 flag2, then the next
heartbeat replaces1330 with1338.

Walking back through the same path keeps the agent present inside the departure
range. At distance18, with the PC still moving, the real heartbeat invokes1338
and commits Off plus Destroyed. There is no direct script invocation in this
part of the regression. Movement continues to its requested destination.
William's HP55, fatigue50, conscious life and non-corpse flags are unchanged;
owner and observer receive the independent destroyed lifetime. The retained
RunDefault result remains true, while physical flags exclude the removed object
from availability. Another1600 game milliseconds do not resurrect him.

A fresh server loads the resulting save with all51 sections exactly equal,
retains the closed dialogue/completion flags and removal, and continues the
idle clock. Every process in the chain tears down cleanly with no application
diagnostics. The history uses checkpoints between bounded walking legs; this
is not one uninterrupted process, wall-clock timing or rendered gameplay proof.
Positions, flags, RNG, attachments and save identities were never edited.

The permanent opt-in regression is
`authority-source-agent-departure.test.cts`, selected with
`OPENARCANUM_SOURCE_AGENT_DEPARTURE_FLOW=1`. Its `near`, `remove` and `restore`
phases use predecessor checkpoints selected by
`OPENARCANUM_SOURCE_AGENT_DEPARTURE_CHECKPOINT`. The existing
`authority-source-agent-heartbeat.test.cts` produces the completed conversation
checkpoint. Data and manifest paths stay private. Receipts use
`2026-11-13-native-agent-departure-*` under `local-data/test-results/`.

This delivery extends regression coverage and runtime evidence; the engine and
private converted modules are unchanged from the preceding living-destruction
delivery. World75, Native20, protocol40 and rules144 remain unchanged. Only1330
and1338 are enabled in the pinned private heartbeat profile. Bridge flag2315,
other cleanup branches and broad campaign enablement still need their own
runtime evidence. The earlier direct-invocation and historical scopes below
remain distinct.

## Direct living NPC destruction (2026-11-13)

The enrolled Source NPCs now have a separate authoritative lifetime owner for
SCR action68 / native43CCA0. Destruction remains independent of HP, Dying and
corpse24: original1338 can remove a conscious NPC without fabricating death or
setting corpse `Flat | NoBlock`. Mutable flags belong to the actual instance;
its prototype, loaded identity and permanent reference remain intact.

The native order is retained: already-Destroyed return, Destroy2 veto, processing
admission, Critter removal, AI/reaction cleanup, protected inventory spill,
forced animation cancellation, spell/module/presentation cleanup, then the final
Destroyed write. Reached branches requiring missing follower, AI, spell or
inventory registration owners fault and roll back. Enrollment comes from the
actual Server/World/Input factory; a script name or copied owner DTO grants no
Source authority. Animation cleanup runs before the reference population changes;
physical lifetime and Off/light/overlay writes join the same transaction.

A new original-data regression directly invokes the unchanged private readable
1338 module on William at its genuine starting distance. It verifies removal
while conscious, unchanged HP55/fatigue50, unchanged prototype/flag storage,
public lifetime `{life: 'conscious', corpseApplied: false, destroyed: true}`,
collision removal and repeated destruction as a no-op. A second scene first
partially advances his actual turn through a production frame, then proves
cancellation and shared-slot release as part of destruction. Applied undo and a
late unrelated fault restore all51 checkpoint sections exactly. Rewinding restores
his living collision; reloading removes it again. A fresh server loads the
removed state exactly and continues idle simulation without resurrecting him.
All these successful scenes tear down cleanly with no application diagnostics.

The client accepts an independent Destroyed marker for living, unconscious or
dead Source NPCs, including ordinary Source poses without a death-body clip. It
hides and excludes the instance from targeting/collision without implying corpse
placement. Checkpoint placement uses the saved lifetime, including revival on a
rewind, rather than current live Destroyed flags.

World checkpoint75 adds `originalNpcDestruction`; protocol40 and rules144 identify
this behavior. Native checkpoint20 is unchanged. Older development saves are
rejected without migration. New rules144 histories are separate from the older
completed1330/1329 conversation witnesses; no saves were reidentified.

Permanent tests are `authority-source-npc-destruction.test.cts` (opt-in with
`OPENARCANUM_SOURCE_NPC_DESTRUCTION=1`),
`original-npc-destruction-checkpoint.test.cts`, and the lifecycle/presentation cases
in `original-npc-attack-body-presentation.test.cts`. Ignored receipts use
`2026-11-13-native-npc-destruction-*` under `local-data/test-results/`; failed
attempts remain separate. The pinned private fixture enables only1330/1338 and
has no pose, flag, RNG or attachment edits.

This direct-invocation delivery verifies original1338 and enrolled turn cleanup.
The subsequent complete conversation-to-departure witness is documented above.
Bridge flag2315, protected-item spill/registry changes, other cleanup lanes and a
new full death/corpse-expiry scene remain subsequent runtime gates. No new desktop/Wine parity,
rendered gameplay or performance acceptance is implied. The earlier sections
below retain their historical version and evidence scopes.

## Forced actor-animation cancellation for live destruction (2026-11-13)

The enrolled Source Actor owner now implements native423FF0/44E160 cancellation,
a required part of eventual living NPC destruction. This is distinct from ordinary
priority interruption. Fresh Ghidra exports of423FF0,44D2F0,44D340,44E160 and4A7FB0
are checked against the current executable. A nonzero4A7FB0 DWORD returns1 before
looking up slots; otherwise the native code scans eligible physical actor slots
in ascending order and rereads the live registry after each callback. Native
false stops the scan while retaining earlier staged work. Newly allocated lower
slots do not restart the scan.

Force-abort bypasses header/priority decisions and marks8002h. The currently
executing slot is marked for its retained interpreter to finish; a noncurrent
slot cancels its event, performs reverse cleanup and frees the real slot. Unlike
ordinary44E2C0 interruption,44E160 does not consult the ordinary raw interruption
mode before its reverse cleanup. The queued-run kernel retains this distinction
with an explicit `force-abort` continuation origin. Bit8000 suppresses movement's
discarded Stand/reset path; it does not suppress goal53's rotation cleanup.

`AuthorityOriginalSpellWorld.cancelActorAnimations` calls the captured genuine
Actor owner inside the same host draft. Source control explicitly uses mode0;
no process-global or invocation-provided mode is substituted. Actor allocation,
Reference identity, same-draft payload, common opaque key, generation, selected
event and cancellation/free accounting are checked. Other animation lanes still
require their own defining cleanup adapters. This method grants no Script68
object-destruction or corpse permission.

The opt-in `authority-source-actor-force-cancel.test.cts` uses William's actual
Source enrollment, creates a real queued turn, and runs one production frame
until its direction has changed but has not reached the destination. Forced
cancellation then installs the native cleanup direction and releases the shared
turn cell/event while leaving the living actor present. Applied undo, a late
apply fault after a genuine RNG draw, and a caught wrong-actor failure each
preserve all50 checkpoint sections. Four subsequent idle frames advance1600 game
milliseconds without resurrecting the turn. Fresh processes separately restore
all50 sections of the active and cancelled checkpoints; the restored active turn
passes the same cancellation/rollback checks. All three final runs have zero
application diagnostics and clean teardown. The current-event marking decision
has numeric kernel coverage; cancellation from inside a real executing callback
is not included in these Source witnesses.

Enable with `OPENARCANUM_SOURCE_FORCE_CANCEL=1`, the existing private dialogue
content variables, and optional `OPENARCANUM_SOURCE_FORCE_CANCEL_REPORT`.
`OPENARCANUM_SOURCE_FORCE_CANCEL_ACTIVE_CHECKPOINT` selects active restoration;
`OPENARCANUM_SOURCE_FORCE_CANCEL_CHECKPOINT` selects cancelled idle restoration.
Ignored evidence uses `2026-11-13-native-script-destruction-`. The initial syntax
failure and a test expectation that overlooked rotation cleanup are preserved.

Rules143 identifies this internal engine capability; protocol39, World74 and
Native20 are unchanged. The new cancellation histories start from the genuine
spawn and are separate from the historical rules142 completed conversation.
Older saves remain rejected without reidentification. Living NPC Script68 still
needs its genuine lifetime owner, ordered critter/AI/reaction/inventory/spell/
presentation cleanup, physical Destroyed state and checkpoint/reference joins.
Distant1338 removal and1330 bridge cleanup remain unsupported; this is neither a
completed destruction path nor a desktop/Wine or wall-clock performance result.

## Original1338 near-player heartbeat and native scroll distance (2026-11-13)

SCR action90 is now exposed as `ctx.game.scrollDistance()`. Fresh Ghidra exports
and current-executable bytes resolve its name: native40E8B0 checks control DWORD
5D11C4, resolves the controlled actor through40DA50, reads effective Perception
(stat5), then returns signed `trunc(Perception / 2) + 3`. Disabled control or a
null actor returns0. It does not read a camera or viewport. The current authority
policy enables control for the running world's one canonical PC; invocation
player/triggerer and client viewport cannot supply that actor. Multiplayer
control selection remains a later engine policy. Selectors8/9 have their own
separate vicinity policy.

The genuine Source PC Resource owner now reads effective Perception from its
captured initial projection, ordered original effects and canonical current or
staged character purchases. It retains the original Human bounds and refuses a
missing intake field, later retrofit, accessor, foreign world/actor/draft or
changed seed. Reads join the enclosing transaction's ownership checks. A caught
native action90 destination-write failure also poisons that transaction, rolling
back earlier RNG, script state and presentation. The native read still precedes
the write. Named SDK and original-opcode paths share this behavior.

Private editable1338 now contains eight small named TypeScript continuations,
retaining all original entry rows and local storage identities. It reads the
native distance, adds the original margin10, compares the player's distance and
returns RunDefault while the agent is nearby. The starting PC's Perception8
produces7 and therefore a departure boundary17. Boundary tests exercise equality,
arbitrary entry rows, fresh reads and rollback when the distant path reaches
unsupported original row6 (`destroy`). No removal is replaced with a flag-only
shortcut.

A pinned private profile enables only1330 and1338. Only1338 changes relative to
the preceding1330 manifest; the copied data changes only its heartbeat whitelist.
A new rules142 history walks the PC from spawn through three saved native legs
and a final Move to William. Original1330 opens original1329 automatically;
replies2/14/18/39 set flag2132 and Dialog9 local flag2, then install1338. The real
idle clock executes1338 near the player and permits the default action, retaining
William's active object state. A fresh process restores all50 saved sections
exactly, reads7 without changing any section, then advances1600 game milliseconds
past the saved883ms heartbeat deadline and requeues it without a script fault.
Both completed runs have zero application diagnostics and clean teardown.

`OPENARCANUM_SOURCE_AGENT_DEPARTURE=1` extends the permanent original heartbeat
test with this near-player witness. `OPENARCANUM_DEPARTURE_MANIFEST` enables the
private1338 cases in `scripting-scroll-distance.test.cts`. Ignored evidence uses
the `2026-11-13-native-departure-` prefix. Two restoration harness mistakes are
preserved separately: a pause call instead of resume, and an entity-ID lookup
where the Source path was required. Neither is counted as an engine pass.

Rules142 identifies the native read and atomic destination-write boundary;
protocol39, World74 and Native20 are unchanged. Earlier rules141 approach saves
and the caught-write regression are retained as separate diagnostic history.
Older checkpoints are rejected, without migration or content reidentification.

The distant1338 removal and1330 bridge cleanup remain unsupported. Fourteen
explicit native function exports clarify43CCA0: Destroy2 veto precedes critter,
AI timer, follower/reaction, inventory, animation, spell and presentation cleanup;
OF_DESTROYED is set last. Direct critter destruction spills only invulnerable
inventory through4639E0 mode1, unlike the broader corpse path. The existing dead
corpse owner cannot authorize removal of a living Source NPC. A genuine live-NPC
lifetime/cleanup owner, physical state, reference and checkpoint integration are
still required. Broad heartbeat enablement, distant disappearance, desktop/Wine
parity, rendered facing and wall-clock performance are not accepted by this slice.

## Original1330 heartbeat invitation and conversation completion (2026-11-13)

The private editable1330 source now uses small named TypeScript continuations
and returned `loopFor`, `loopEnd` and `loopBreak` flows. All17 original entry
points remain addressable. Its loop scanner metadata matches the opcode rows
read directly from the original SCR (SHA256
`fa03c60e03c39cd81c0ea78f6a2224b05b1592713b2c2b691414ddeb25ac633e`).
The TypeScript retains the original shared flag aliases/IDs and localNumber0
storage identity; readable `objectType` and `distanceToPlayer` values distinguish
its two uses. Normal builds compile the edited source without reimporting it.

Real Source execution exposed two dormant integration faults: selectors8/9
were installed only alongside the optional reputation/standpoint roster, and
the query called `Map.prototype.values` on a genuine sealed authority registry.
Vicinity selection now binds independently when native ground order exists,
using the existing captured registry accessor. Actual Manager, script draft,
allocation leases, Find order, poses, Off state and generation checks remain.
The optional metadata mutation roster and earlier floating-speech declaration
policy keep their separate admission requirements. Rules140 identifies these
changes; protocol39 and the checkpoint layout are unchanged.

The pinned private profile enables only original1330. It changes one module
in the frozen manifest and the heartbeat whitelist in a copied data tree;
actor/attachment data, source positions, flags and RNG are unedited. A fresh
history walks the PC from `[84132,90220]` to `[84156,90220]` in three native
legs, with exact50-section checkpoint restores. A final native Move reaches
`[84160,90220]`, four tiles from unchanged William. The actual heartbeat clock
invokes1330, which calls original1329 and privately opens node1 without Use,
Talk, an owned scheduling script or a manual script invocation.

The real `ConversationSession` adapter and sockets retain one page through four
250ms production frames (8000 game milliseconds), including further heartbeat
execution. Condition26 suppresses repeated invitations. An old-revision reply
is rejected. Actual replies2/14/18 traverse nodes13/17/38; reply39 closes the
conversation, sets original shared flag2132 and Dialog9 local flag2. The next
1330 heartbeat replaces its own slot19 with1338. A saved completed state restores
all50 sections exactly in a fresh process, including both flags and the changed
attachment. Another owner and an observer receive no private page. Both runs
record zero application diagnostics and clean teardown.

The permanent opt-in `authority-source-agent-heartbeat.test.cts` uses
`OPENARCANUM_SOURCE_AGENT_HEARTBEAT=1`, private dialogue data/scripts variables,
`OPENARCANUM_SOURCE_AGENT_HEARTBEAT_CHECKPOINT` and an optional
`OPENARCANUM_SOURCE_AGENT_HEARTBEAT_REPORT`. The private module boundary test
uses `OPENARCANUM_AGENT_HEARTBEAT_MANIFEST` and covers exact row identities,
type/range/dialogue gates, fresh nested locals, replacement, rollback and world
isolation. Evidence is under ignored `2026-11-13-native-heartbeat-integration-`
receipts; earlier selector and registry failures are preserved.

This verifies the invitation and original conversation/handoff, not the later
departure or bridge cleanup. At this historical rules140 stage, original1338 still needed SCR90 and
live-agent destruction. The rules142 section above now covers its near-player
execution and the Perception-derived distance rule; live-agent destruction is
still pending. Cached Ghidra43CCA0 output checked against
current-executable disassembly shows critter/AI/reaction/inventory cleanup before
OF_DESTROYED; the item-only lifecycle cannot stand in for it. The1330 bridge
branch therefore still faults atomically at original row15 when that capability
is reached. Broad heartbeat enablement remains pending that cleanup. Controlled
awaited frames and presentation adapters do not establish desktop/rendered-facing,
Wine parity, wall-clock performance or full campaign acceptance. Older saves
are rejected; historical rules139 and earlier histories are kept separately.

## Normal native Talk after genuine Source walking (2026-11-13)

Normal Talk now uses the same supported native opening lifecycle as script-origin
dialogue. It first runs the actual Dialog9 hook, then resolves the authenticated
requesting socket when the hook issues its branded `dialog()` request. Native
admission, reaction, hostility, DLG entry, actor preparation and speech facing
remain in the hook's transaction. No encounter is started by a speech-only
SkipDefault. An explicitly unavailable owner preserves upstream hook effects
without creating a session; a wrong or retired owner faults and rolls back.

Talk retains its range checks and returns its private page in the command ACK.
It does not also publish an automatic-script page. With two authenticated owners,
the requesting second socket is selected instead of the first joined socket.
Socket, actor, speaker allocation and position are checked through preparation
and apply. Negative continuations retain the existing close/reopen lifecycle.
Rules139 identifies the behavior; protocol39 and checkpoint layout are unchanged.
Older saves are rejected rather than migrated or reidentified.

The permanent opt-in `authority-source-native-talk.test.cts` starts from a
genuine stationary checkpoint at PC `[84160,90220]`, William `[84164,90219]`.
Four real native Move commands walked the PC from `[84132,90220]` through
`84140`, `84148` and `84156` to `84160`; no source, actor pose, flags or RNG were
edited. Each completed leg was saved, and subsequent legs restored all50 saved
sections exactly. An attempted save during the earlier unfinished Use approach
was correctly rejected and remains separate evidence.

The real `ConversationSession` adapter sends Use then Talk over the second
owner's socket. Original1329 opens node1 with responses2/3/4, queues William's
native turn, remains ready through four awaited production frames, rejects an
old-revision reply, accepts a fresh UI reply to node13, then closes. The observer
receives no dialogue text, neither owner receives a duplicate automatic page,
and application diagnostics are empty. The 70 conversation unit cases also
cover Dialog9 ordering, application-flag timing, wrong-socket rollback,
unavailable owners, retirement before apply and retained Talk range.

Run the opt-in test with `OPENARCANUM_SOURCE_NATIVE_TALK=1`, the existing private
`OPENARCANUM_SOURCE_DIALOGUE_DATA` / `OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS`,
`OPENARCANUM_SOURCE_NATIVE_TALK_CHECKPOINT` and an optional
`OPENARCANUM_SOURCE_NATIVE_TALK_REPORT`. The checkpoint must have the genuine
matching content identity. Evidence uses ignored
`2026-11-13-native-talk-integration-` receipts. These are controlled awaited
production frames with a presentation adapter, not desktop/rendered-facing,
Wine parity, wall-clock performance or original1330 acceptance. Original1330's
later departure/bridge cleanup, broader hostility/refusal paths, voiced audio
and campaign coverage remain unfinished; its invitation is verified above.

## Source dialogue across production frames (2026-11-13)

The real production-frame replay reproduced a lifetime fault: opening published
revision4, the next frame published mutation5, and an otherwise valid reply was
rejected because the private offer still carried revision4. The server now
revalidates supported source/generated-close pages inside the fresh reply's
transaction. It renders the original NPC text and every offered PC response
again from current facts, compares text, speech identity and ordered options,
and reuses the page's recorded text-selection draws. It does not repeat NPC
entry effects, opening/admission, actor preparation, publication or RNG draws.
Changed text, eligibility or random ranges expire the offer without effects.

This is an actual fresh source read, not a cached world verdict or a blind
revision update. The incoming command must still pass the authoritative current
revision window. Target/code/position, map epoch and owner checks remain, and
the modern Source continuation policy additionally requires both real actors
alive/conscious and the genuine reaction slot still owned by that PC. Faults
and failed commits roll back exactly as ordinary replies do. Service/refusal
pages and hosts without this policy retain strict offer-revision behavior.

Only a privately captured source projection marks its page with
`sourceReplyRevalidation: true`. Protocol39 carries this policy; rules138
identifies the engine change. The real `ConversationSession` retains such an
already displayed page through simulation updates and uses the latest observed
publication revision for the next command. The actual page is checked by the
server when selected. Rejoin, player/authority replacement, map/script epochs,
pause, checkpoint/creation barriers and an explicit changed actor command still
invalidate the UI. Replies are never automatically retried after an uncertain
acknowledgement. Delayed page/startup delivery keeps its existing strict expiry.

The permanent Source regression now exercises the real conversation adapter,
authenticated transport and native World together. A frame between opening and
replying preserves the UI, an old-revision packet is rejected, and a fresh UI
reply reaches original1329 node13. Its optional
`OPENARCANUM_SOURCE_DIALOGUE_TIMER_SCRIPT` runs an owned scheduling fixture
against an extended private manifest: the real idle clock invokes original1329
at event19 and delivers the page without a manual publication call; four further
production frames keep it usable before a second verified reply/close. The
fixture only schedules the original module; it changes no retail code, actor,
pose, flags or RNG. Exact50-section undo and owner-retirement rollback, private
observer separation and clean teardown remain covered. The fixture's TypeScript
is strictly compiled by the existing TS7 script compiler.

Evidence is under ignored `2026-11-13-native-dialogue-clock-` receipts. Original
1330's later cleanup remains separate work; its invitation and normal Talk are covered above. The regression
awaits production frames with a controlled test interval; it is not a wall-clock
performance, full desktop/rendering or Wine acceptance result. Older saves are
rejected rather than migrated or reidentified.

## Native scripted dialogue sessions (2026-11-13)

The script-origin opening coordinator now connects the supported native services
to an actual owner session. The order is PC life admission, NPC `4AD800`, optional
PC combat-exit eligibility/write, repeated `4AD800`, reaction slot0 begin,
`4AE120` hostility, original DLG entry effects/text/options, `567460` actor
preparation, application flag, then `568540` speaker facing. The application
flag stays false during actor preparation even though NPC reaction slot0 is
already open. A negative SCR continuation closes both before reopening; its
new opening repeats PC admission against the fresh draft.

The world-owned lifecycle receives the current transaction on each invocation.
Replies retain the speech callback, not the opening draft. Script-origin
sessions preserve action4's lack of a Talk distance gate; replies still require
the same socket, actor/target allocations, positions, code, map epoch, offered
option and mutation revision. Ordinary Talk keeps its original range checks.
Native world work uses the existing bounded `runNativeEffect` quota; nested SCR
and public APIs keep their original instruction/participant limits. No quota
or memory ceiling was raised.

The explicit presentation policy is an authenticated owner-private page in
place of the legacy bubble. Speech metadata is retained on ordinary, generated,
refusal and service pages. Original `5688D0` does no audio work for speech ID−1;
that unvoiced path is admitted. A reached voiced line or nonzero native hostility
refusal faults atomically until its audio/refusal presentation and cleanup are
implemented. The coordinator never fabricates a friendly page for those cases.

The permanent opt-in `authority-source-scripted-dialogue.test.cts` uses
`OPENARCANUM_SOURCE_DIALOGUE_SESSION=1`, `OPENARCANUM_SOURCE_DIALOGUE_DATA` and
`OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS`. It invokes actual original1329 through
William's Dialog9 at the unchanged original positions, receives node1 only on
the authenticated owner, replies to node13 over the real socket and closes.
An observer receives neither the private page nor its text in public snapshots.
Applied undo and synchronous owner retirement before commit each preserve all50
checkpoint sections; a reconnected owner succeeds. The test explicitly controls
the interval and awaits a real production frame after close. Its one expected
disconnect is recorded separately from zero application diagnostics.

Rules137 identifies the new behavior; no schema/protocol layout changes or save
migration are added. Evidence: ignored receipts prefixed
`2026-11-13-native-dialogue-session-`, including `owned7169` (75 conversation and
native-budget cases) and `source7172` (the permanent real-data regression).
Earlier sections below retain their narrower isolated-service evidence.

This initial bounded script-origin session slice preceded the production-frame
lifetime and normal Talk work above. Broader close-range hostility/refusal, voiced speech,
concealment writers, original1330 Heartbeat and campaign coverage remain open.
No rendered facing, Wine parity or real-time acceptance follows from this test.

## Native dialogue speaker facing (2026-11-13)

`prepareAuthorityOriginalNativeDialogueSpeechFacing` binds the physical prelude
of original `568540` to the actual declared William and controlled PC. It reads
the speaker's canonical death state first, then asks `423300` for a current
header8-zero goal. If neither suppresses facing, it executes interruption
`(3,0,1)`, reads the two actors through their separate genuine Input roles,
computes the original `441B20` direction and requests queued `433440` turning.
Both native return values are intentionally ignored by the speech caller.
The actual turn owner retains its admission, slots, CurrentAid and scheduling.

This uses William's existing Native defender rotation enrollment. The separate
Lukan floating-speech profile is unchanged. Captured actor query, interruption
and turn dispatchers prevent replaced public methods/getters from supplying a
verdict or writer. No direct pose replacement or unrelated movement binding is
used. The real turn53 has header8 zero, so a repeated speech prelude keeps the
existing turn instead of cancelling or retargeting it.

The actual Source witness restores the genuine active attack approach, queues
William's speech turn and preserves all50 checkpoint sections on applied undo,
late failure and paused ticks. A fresh process restores the active turn exactly;
four awaited50ms production frames rotate directions4,5,6,7 and retire the goal.
A second fresh process restores the completed word/direction7 and no turn, with
all50 sections preserved. Source actors, positions, RNG and saved identities are
not edited. These isolated physical-prelude checkpoints are separate from the
main attack continuation; they do not establish a naturally opened encounter.

The opt-in regression `authority-source-dialogue-speech.test.cts` uses
`OPENARCANUM_SOURCE_DIALOGUE_SPEECH=1` with the existing dialogue data/script
variables. Optional `OPENARCANUM_SOURCE_DIALOGUE_SPEECH_CHECKPOINT` supplies a
genuine compatible input; the test checks original owner tuples, captured
dispatch, queued words, repeated-speech suppression and exact rollback.

This is a physical Source service, not the complete `568540` presentation path.
Its later script-origin integration uses the private-page policy documented
above; bubble lifetime and voiced audio remain separate work. Original1330
Heartbeat stays disabled. This isolated prelude added no layout change or
rendered-facing, desktop/Wine, close-range hostility or real-time acceptance.

## Source frame lookup allocations (2026-11-13)

The current attack-approach profile identifies structural validation and its
allocations as major costs. Raw planning now uses its captured native WeakMap
getter for private scope/observation tables and a captured native WeakRef
dereference. This removes temporary argument arrays. Every recipe, descriptor,
prototype, value, collection membership and lifetime check still runs; no
world result or validation verdict is cached. Seventeen existing adversarial
and GC cases check live mutations, copied/foreign recipes, intrinsic replacement,
nested calls and target collection after return, throw and asynchronous return.

Two alternating baseline/candidate pairs replay the same three awaited250ms
production frames from the genuine current-rules approach7122 checkpoint.
Each fresh server restores all50 input sections and produces identical50-section
output, including RNG, pending motion, resources and timers. Measurement covers
the three frames; startup/restore and final checkpoint serialization are outside
the timed interval. The normal pause command drains one further capped250ms tick
in these slow runs. The compared checkpoints include that pause boundary, for an
observed total8000 native clock units, while the table times only the three
explicit frames. Profiler timing is excluded from this table.

| Run           | Frame wall seconds | Process CPU seconds |
| ------------- | -----------------: | ------------------: |
| Baseline7134  |             11.831 |              17.825 |
| Candidate7138 |             11.515 |              16.985 |
| Baseline7139  |             11.871 |              18.333 |
| Candidate7140 |             11.489 |              16.958 |

The candidate uses2.7–3.2% less wall time and4.7–7.5% less CPU in this bounded
replay. It retains the existing512MiB Node heap,8MiB semi-space, Source data
ceiling, event-loop boundaries and gameplay order. It is the measured retained
variant, not a real-time performance acceptance. No save/protocol/rules identity
changes are needed for this allocation-only change. The resulting active
checkpoint has a separate fresh-restore/ownership/undo/failure test.

Exact frozen commands (from the repository root):

```sh
node scripts/with-local-tmp.mts python3 local-tmp/scratch/lock-state-root-2026-11-07/run3276.py local-tmp/scratch/source-frame-cost-root-2026-11-13/baseline7134-request.json
node scripts/with-local-tmp.mts python3 local-tmp/scratch/lock-state-root-2026-11-07/run3276.py local-tmp/scratch/source-frame-cost-root-2026-11-13/candidate7138-request.json
node scripts/with-local-tmp.mts python3 local-tmp/scratch/lock-state-root-2026-11-07/run3276.py local-tmp/scratch/source-frame-cost-root-2026-11-13/baseline7139-request.json
node scripts/with-local-tmp.mts python3 local-tmp/scratch/lock-state-root-2026-11-07/run3276.py local-tmp/scratch/source-frame-cost-root-2026-11-13/candidate7140-request.json
```

Requests contain exact arguments, caps and frozen inputs. Outputs are append-only;
create a new request/output name for another replay. The baseline API retains
the old raw-reader input hash; the candidate API retains the new one. The full
profile, receipts and search budget remain under ignored local evidence. Full
dialogue opening, close-range Source hostility and real-time performance remain
unfinished.

## Native dialogue hostility decision (2026-11-13)

`evaluateOriginalNpcHostility` implements native `4AE120`, which `412FD0`
consults after starting reaction slot0. It preserves the original order:
target eligibility, PC leader, target TYPE, the observer's WillKos22 hook,
surrendered-focus exception, KOS exemptions, PC reaction threshold, alignment,
decoy and the fighting-NPC fallback. The complete seventeen-DWORD AI packet is
copied/validated before a PC reaction can return early. Reaction and alignment
thresholds are inclusive. Signed subtraction and INT_MIN negation retain native
DWORD wrapping. The returned reason grants neither an attack nor a dialogue.

The captured Source entry point
`readAuthorityOriginalNativeDialogueHostility` binds the actual Server, World,
Native owner, declared William, controlled PC and transaction. NPC and PC words,
resources and locations come through their separate genuine Input roles. Party
links and reaction use current Social candidates. WillKos reads the staged
event22 attachment and executes its real script in that same transaction, with
the PC as triggerer and William as attachee. A removed/empty hook returns the
original default result. Unsupported reached operations keep their script row
and poison the enclosing transaction. KOS allegiance and exceptional invisible,
concealed, unconscious-alternative and NPC-fighting branches still require their
defining Source services; those reached paths fault explicitly.

Sixteen owned cases cover all decision reasons, branch order, thresholds,
overflow, guarded callbacks and real ScriptEngine hook lifetime/rollback. The
opt-in `authority-source-dialogue-hostility.test.cts` checks genuine Source
ownership, captured dispatch, all50-section commit/undo/failure and optional
fresh checkpoint restoration. Enable `OPENARCANUM_SOURCE_DIALOGUE_HOSTILITY=1`
with the usual dialogue data/script variables, and optionally
`OPENARCANUM_SOURCE_DIALOGUE_HOSTILITY_CHECKPOINT`.

The current actual-world witness is the far-distance eligibility return. A
separate real attack request advances the PC from `[84132,90220]` to
`[84135,90220]` over26 awaited250ms production frames, preserving William at
`[84164,90219]`, and saves the active approach under current rules136. No source,
position, RNG or save identity is edited. Distance29 still exceeds native20;
close-range Source hostility and full opening remain unverified. Frame cost is
far above real time; the run stops within the existing resource caps and keeps
its checkpoint for continuation. This delivery changes no save layout or normal
opening permissions and adds no Wine/desktop acceptance.

## William dialogue content and reaction (2026-11-13)

DLG `HA` conditions now compare effective Haggle (basic skill9), independently
of Persuasion11 and training tiers. Native `4150D0` dispatches HA through
`4C5EB0(PC,9)`: positive operands mean at least that level, negative operands
mean at most their absolute value. Zero is inclusive. Missing effective skill
facts still fault at the original record rather than implying an untrained PC.

The conversation loader accepts optional `raceReactions` converted content.
Its identified source contains the original executable hash, table address,
352-byte extent and raw table hash; adjustments are signed DWORDs in eleven
NPC-race rows and eight PC-race columns. Loading checks every cell against the
declared byte hash and retains an immutable private copy. No retail values are
embedded in the engine. The file participates in world content identity.
Modules without it retain their previously reviewed finite race pairs.

Native `4C1500` skips Beauty and the racial table for current NPC_FLAGS Aloof
(`0x20000`). The Social adapter now reads that actual pending flag instead of
hardcoding false. William's verified Gnome17190 profile includes effects82/68,
NAME6400, DESCRIPTION30272, AI packet0 and his original three points of HP
damage. His injury is preserved. This is a finite starting profile, not general
admission of damaged or effect-bearing NPCs. His display name comes from the
original module MES, not a synthetic label or the NAME field.

A private copied fixture admits the complete original1329 DLG and William as
its target without changing either actor, placement, RNG, scripts or attachment
permissions. The actual Source world projects reaction50, IN7 and alignment-150.
Read commit, applied undo and a late participant failure preserve all50 canonical
checkpoint sections; teardown releases entities, archives and timers without
unexpected diagnostics. The opt-in regression is
`authority-source-dialogue-reaction.test.cts` with
`OPENARCANUM_SOURCE_DIALOGUE_REACTION=1`,
`OPENARCANUM_SOURCE_DIALOGUE_DATA` and `OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS`.

Rules136 identifies these semantics; older-rule saves are incompatible. No save
migration or checkpoint identity rewriting is provided. The normal native
opening gate remains: repeated admission/resource refusal, NPC speech-facing,
the DLG/application handoff and private owner page/reply still need integration.
The original1330 Heartbeat remains disabled pending that complete path and its
readable-loop migration. This content/reaction witness does not demonstrate an
automatic invitation, playable encounter, new Wine parity or desktop rendering.

## Script distance (2026-11-13)

Scripts can read the native tile distance through
`ctx.game.distanceBetween(left, right)`. Converted action71 retains its writable
numeric destination:

```ts
const tilesToPlayer = ctx.game.distanceBetween(ctx.attachee, ctx.playerObject)
const originalDistance = ctx.localNumber(0)
ctx.game.actions.distanceBetween(ctx.attachee, ctx.playerObject, originalDistance)
```

Original `447220:47` resolves the FIRST left object, then the FIRST right object,
before `441AE0` reads either current LOCATION. Quantified ANY/ALL operands still
use their first object here. The registered host resolves each identity; supplied
type or location labels grant no pose. `4B96F0` computes the maximum absolute
difference of the two unsigned DWORD tile coordinates. SCR71 passes its low DWORD
to the numeric writer, so a distance above `INT_MAX` becomes a negative signed
script number. No map-equality, line-of-sight, pixel or object-radius adjustment
participates in this original operation.

The current stationary profile requires two nonnull registered objects, valid
unsigned DWORD tile coordinates and no pending travel in the transaction. Empty
quantified producers and malformed poses fault with script/row/opcode diagnostics.
Pending travel is refused across PC aliases too. A caught operation fault still
poisons preparation and rolls back earlier script/RNG/presentation changes.

A fresh Ghidra export verifies six roots against the exact local executable:
`447220`, `4451B0`, `441AE0`, `4B96F0`, `4C1110` and `460460`. Original condition26
uses NPC reaction slot0 through `4C1110`; non-NPC objects instead reach an
application callback through `460460` and pointer `5E869C`. An absent callback
returns0. An installed callback's result requires its actual application/session
state. The distance increment left condition26 for the separate implementation
documented below.

The operation appears in42 converted retail scripts, including Heartbeat1330
and departure1338. Heartbeat1330 also requires its editable source to migrate to
the already-supported returned loop API and its automatic dialogue path to be
integrated. Its current descriptor remains disabled, preserving the original
permission gate. Operation coverage alone does not certify those scripts.

Verification passes29 focused cases:9 distance,6 existing range,10 loop and4
object-type checks. The owned TS witness is strictly checked with TS7 and runs
through the actual Source-world script loader/host. From the unchanged original
spawn to William Radcliffe it returns32 through both APIs. Applied undo and a
late failing participant each restore all50 gameplay checkpoint sections exactly
except `savedAt`. A separate fresh process restores all50 sections and repeats
the query and rollback checks. Both worlds finish with zero diagnostics and
clean teardown. The production build passes all TS7 checks and compiles2,399
retail and12 owned scripts. This is a stationary query witness, with no new
movement, full Heartbeat, native desktop/Wine or performance acceptance claim.

Private evidence is retained under `2026-11-13-npc-retail-heartbeat-`:
`primary6846`, `distance6850`, `scene6853`, `restore6854`, `range6855`, `loop6856`,
`objectType6857`, `probeTypes6858` and `build6859`. Native exports remain private in
`local-data/research/2026-11-13-npc-retail-heartbeat/attempt1`. The original
editable retail sources and the ongoing combat save are unchanged.

## Dialogue state (2026-11-13)

`ctx.game.isInDialogue(target)` and original condition26,
`ctx.game.conditions.objIsInDialog(target)`, now use the native type-specific
paths. NPC16 reads its actual reaction array129 slot0 through `4C1110`; a
nonzero interlocutor handle means true. Every other original type delegates to
the application callback. It does not infer dialogue from object type, leader,
combat focus or a nonempty list of dialogue requests.

Fresh Ghidra exports trace `57C6E0` installing `567400` in callback-table slot44,
`45FD40` copying it into pointer `5E869C`, and `567400 -> 567420` reading the
selected player's application field1850. Offline selection uses player0;
native multiplayer selection resolves the supplied handle through `4A2B10`.
The current server adapter owns one controlled-player session per world. This
does not establish native multiplayer callback parity. Explicit flag setters
`567A20/567A60` and closing `5678D0` retain the separate application lifecycle.

The script host provides independent NPC-interlocutor and application-state
readers. The Source adapter captures its real Social and conversation owners;
a copied/replaced owner or one superseded before apply cannot grant a result.
The conversation service checks its genuine engine/draft and reads the pending
session candidate. Closing clears the application flag before the defining
NPC cleanup callback, as native `5678D0` does. It is visible before a negative
SCR continuation runs; reopening then creates the next session normally.
Successful reads reserve the committed session prefix through preflight. A
later participant failure restores an already applied open/close and its
private application-state projection together.

Quantified conditions still evaluate every member in native order. ANY/EVERY
use the normal nonempty condition semantics. NULL, unknown original types,
missing readers and invalid/asynchronous results fault with script/row/opcode
diagnostics. Caught failures poison the same transaction. Named capabilities
expire after preparation, and separate worlds retain separate session state.

Verification passes66 focused cases:6 condition,41 conversation integration,
11 service and8 expert-dialogue checks. The owned TS witness is strictly checked
with TS7. Actual Source-world queries exercise both readers through the loader
and `AuthorityScripts` forwarding. Fresh restore matches all50 gameplay sections;
applied undo, appended late failure and stale-owner preflight each restore all50
exactly except `savedAt`. Replacing the session owner is rejected before any
foreign supplier runs. These Source scenes have no active conversation; active,
closing and reopening behavior is witnessed separately by the owned integration
tests. All accepted scenes have zero diagnostics and clean teardown.

The production build passes all TS7 checks and compiles2,399 retail and12 owned
scripts. There is no save/protocol shape change. The original retail sources,
the ongoing combat checkpoint and Heartbeat admission remain unchanged. Full
Heartbeat1330 still requires its deliberate loop-source migration,1329 dialogue
content/admission and an authoritative automatic-dialogue path. No new complete
Source conversation, desktop/Wine or performance acceptance is claimed.

Private `2026-11-13-script-dialogue-state-` receipts retain `primary6863/6864`
(nine exact-EXE roots), `condition6866`, `source6880`, `sessions6878`,
`services6881`, `expert6882`, `probeTypes6876` and `build6883`. The earlier
`scene6870` precedes captured-owner preflight strengthening; `source6872` and
`build6877` precede the final close-order correction. Current API6879,
`source6880` and the listed build cover the retained implementation. Native
exports remain in `local-data/research/2026-11-13-script-dialogue-state/`.

## Script-initiated dialogue foundation (2026-11-13)

`OriginalConversations.prepareDialogues` can now prepare an original action4
without an enclosing Talk command. A trusted host supplies the controlled
player, its private presentation owner, a synchronous lifetime check and a
post-commit page publisher. The engine authenticates the request against the
actual action4 in its active draft before invoking that host. A nested SCR call
retains its real event origin: a Heartbeat invocation keeps point19 and does
not acquire a fabricated physical Dialog9 attachment.

The dialogue page, reaction slot, application/session state and DLG effects
share the original script transaction. Nothing is published before commit.
Applied undo, a later participant failure and an expired owner each restore
the previous state. An explicitly unavailable presentation owner produces no
session or reaction writes. A missing host remains unsupported. Existing
conversation replacement and unreviewed DLG identities also remain unsupported.

Five new owned integration cases cover the nested Heartbeat-origin request,
reply/close, both rollback paths, owner expiration, absent presentation and a
forged request in an otherwise genuine host draft. These extend the conversation
file from 41 to 46 cases. They establish the transaction foundation; they do not
establish automatic dialogue in a real Source scene or an Electron client.

All 71 focused conversation, condition, service and expert-dialogue cases pass.
The production build passes all TS7 checks and compiles 2,399 retail and 12 owned
scripts. A replay using the rebuilt engine restores all 50 gameplay checkpoint
sections and repeats the inactive Source queries, applied undo, late failure
and stale-owner rejection with no diagnostics and clean teardown. It supplies
regression evidence; an active Source conversation remains unwitnessed.

Fresh private Ghidra evidence traces the action dispatcher `447220`, nested
script runner `44B030`, installed callback `567460` and alternate callback
`568540`. The original callback includes actor admission, application state,
action interruption, facing and combat-mode handling. Those native obligations
still require their real owners and implementations. Client delivery needs a
separate owner-only transport, connection/epoch validation and renderer startup
handling. Its unfinished candidate is retained outside the build. Protocol 37,
rules v129 and the disabled Heartbeat1330 descriptor remain unchanged.

Private evidence uses `2026-11-13-scripted-dialogue-` receipts. Native exports
are retained under `local-data/research/2026-11-13-scripted-dialogue/attempt1`.
Current verification uses `sessions6894`, `services6895`, `expert6896`,
`condition6897`, `build6898`, API6899 and `source6900`. Earlier `build6891` found
the incomplete wire-version change; `build6893` found a wrongly returned test
callback value. Both failures are retained, and neither is a build pass.
The full original Heartbeat, 1329 content admission and desktop/Wine comparison
remain subsequent acceptance work.

## Joined Source dialogue actor preparation (2026-11-13)

`OriginalDialogueActors` preserves the actor sequence in native `567460`, after
its DLG/application preparation: attempt player interruption `(3,0,1)`, queue
facing through `441B20/433440`, read player concealment and complete any reached
group change, then read speaker concealment and complete that group change.
The original ignores interruption refusal. The speaker's concealment must not
be prefetched before the player's group operation finishes.

`prepareAuthorityOriginalSourceDialogueActors` binds this sequence to the actual
Server/World/Native/controlled-PC/declared-speaker/draft tuple. It calls captured
interruption and facing methods, so public method getters cannot substitute
their implementations. The read-only `45EDE0` kernel consumes current PC words
or the genuine speaker Input scope. Committed word/reaction/scheduler prefixes
remain fenced through apply. The operation supplies no page or session permission;
the opening owner still owns earlier admission, combat exit and DLG lifetime.

The original-data witness uses the actual PC and William Radcliffe, not a new
actor or placement. Both are currently unconcealed. The same transaction performs
NPC admission, combat-exit eligibility, real `4B3F20` exit and the joined actor
sequence. Combat mode clears and goal53 is queued while direction remains4.
Applied undo and late failure restore all50 checkpoint sections. Foreign tuples
reject before supplier reads, and public dispatcher getters remain uninvoked.

A fresh process restores that active state exactly. Two actual50ms async
production frames turn direction4 to3 and retire the task. Another fresh process
restores the completed state exactly. Both restored states preserve all50 sections
while paused, retain no active conversation and shut down without diagnostics.
This proves the joined physical preparation and persistence, not automatic
dialogue opening, rendered facing or real-time performance.

Reached Source concealment changes still fault: genuine flag, ART/render,
priority5 interruption, recursive follower and idle writers remain required.
No no-op substitutes those effects. The normal Server opening gate remains in
place until its DLG/application coordinator is implemented;1329 admission and1330
readable heartbeat-loop migration also remain unfinished. The new preparation
port uses existing goal53/word/save representations; World74, Native20, rules135
and Protocol38 are unchanged.

Current verification passes19 focused cases, one opt-in original-data case and
two fresh-process restore/production checks. The full TS7 build checks2,045
authored source/declaration files and compiles2,399 retail plus12 owned modules.
Private receipts use `2026-11-13-native-dialogue-actors-`: `kernels7082`,
`source7085`, API7086, `restore7087`, `restore7088` and `build7089`. The first
Source test attempted quiescent scheduler inspection between apply and rollback;
that correctly refused. Its failed `source7083` receipt remains. The corrected
test inspects the scheduler only after publication; no engine guard was relaxed.
An intermediate `source7084` pass predates the captured-dispatcher checks.

## Concealment transitions and Source frame cost (2026-11-13)

`OriginalConcealment` implements the detached native decisions in `45EDE0`,
`45EFA0`, `45EE90` and `45EE30`. CRITTER_FLAGS bit0 is IsConcealed and bit1 is
MovingSilently. The group operation changes self before acquiring the current
recursive follower list, then processes its captured order, including duplicates.
Its host must provide genuine actor, follower, interruption, ART and transaction
owners; numeric words and stable IDs do not grant those roles.

The actor change always attempts priority5 interruption before comparing artwork;
an interruption refusal alone does not cancel it. Exact mode1 selects animation5
and its last frame only after both ART status0 checks succeed. An unchanged AID
returns before flag writes. Mode0 selects Stand/frame0 and clears both low bits;
other signed nonzero modes select Stand/frame0 but set those bits. Actors unable
to act still receive the flag update. Fresh Ghidra exports distinguish `43F030`
(redraw event7 and render-flag cleanup) from `435BD0` (combat-idle/root2 request).
The latter is reached only for mode0 while in combat. Twelve focused cases cover
these paths, follower ordering/release, malformed DATA and synchronous host faults.

This kernel is not yet connected to the live Source dialogue opener. Binding
requires actual staged actor flags, CurrentAid/render invalidation, priority5
cleanup, recursive party ownership and idle construction. Full `567460` DLG
handoff,1329 admission and1330 heartbeat-loop migration remain unfinished.
Existing unsupported Source paths have not been replaced with no-op effects.

The genuine saved PC approach now also has a twelve-frame production
`advanceSimulationAsync` witness, with real event-loop boundaries and no actor,
position, RNG or save-identity edits. It restores all50 sections and advances from
`[84134,90220]` to`[84135,90220]`; William stays at`[84164,90219]` with null focus.
This is continued approach persistence, not a fighting-NPC refusal witness.

A bounded CPU profile identified planning validation as a major cost. Ordinary
DATA reads now avoid allocating a prototype-ancestry Set. Genuine loader-proxy
fallback still allocates it before traversal and preserves the original cycle,
depth, descriptor, identity, lifetime and collection checks. No validation verdict
is cached. Two alternating baseline/candidate pairs use the same checkpoint and
six explicit250ms production frames per fresh process. Only the wall-clock
interval driver is replaced; committed frame and animation-lane order stay intact.

| Run        | Six-frame wall time | Process CPU time |
| ---------- | ------------------: | ---------------: |
| Baseline1  |             35.660s |          56.160s |
| Candidate1 |             35.016s |          53.226s |
| Baseline2  |             35.195s |          53.571s |
| Candidate2 |             34.128s |          50.295s |

All50 canonical output sections, excluding `savedAt`, are identical across the
four runs. CPU time drops5.2% and6.1%; wall time drops1.8% and3.0%. These are small,
scene-specific improvements; the replay is still far too slow for real-time
acceptance. Existing heap/data/time limits stay unchanged.

Current verification passes66 focused cases and one opt-in original-data combat
exit regression, including exact50-section undo and late-failure rollback. The
full TS7 production build checks2,042 authored source/declaration files and compiles
2,399 retail plus12 owned modules. World74, Native20, rules135 and Protocol38 stay
unchanged: the optimization preserves state and the new kernel remains detached.
Desktop/Wine parity has not been rerun.

Private receipts use `2026-11-13-native-dialogue-mode-`: `production7059`,
`baseline7062`, `candidate7067`, `baseline7068`, `candidate7069`, `concealment7071`,
`build7072` and `source7076`. Fresh native exports are under
`local-data/research/2026-11-13-native-dialogue-mode/attempt1`. The first profile
launcher had a syntax error before running a workload; the first alias-lifetime
test invocation omitted its required `--expose-gc`. Both failed receipts remain;
the corrected profile and all eight alias cases pass with unchanged limits.

## Authoritative dialogue vicinity (2026-11-13)

The Source `4B3D90` binding now uses the existing server-owned
`approved-interest-regions-v1` policy. The actual controlled PC's location selects
a1280x900 region, shared by local and remote servers. The inverse isometric
projection supplies its inclusive tile enclosure, clipped to the real map.
Nonoverlapping high/low-ordered strips retain the existing21x21 maximum per
Ground query; they cover the entire enclosure without reducing its extent.
Client cameras and window dimensions are not inputs. This is an explicit modern
policy, not retail `440FF0` window-query parity.

The installed Server factory retains its actual query service privately. Only
the genuine active World/Native/PC/draft invocation can acquire it. Passive DATA
checks reject a replaced service or an accessor before invoking a getter. The
query uses real loaded Ground buckets, executable References and incarnations;
uncovered regions and unsupported allocations fault instead of becoming empty
results. Runtime focus overrides and reaction words come from the World ledger.
An actor without an override retains its actual captured Source focus, including
non-null values. The primary Native actor keeps its separate live word owner.
Social supplies current NPC fighting flags. Reached liveness checks use canonical
Resources or their supported, genuinely unbound Source readings. No missing
state is replaced with a neutral NPC assumption.

Managed list snapshots release after the decision; their independent read proofs
remain retained through apply, undo or discard. A completed-read diagnostic
contains only frozen scalar data. It is neither a current verdict nor a capability
and is not saved or sent to clients.

The current original-data witness enumerates three nearby NPCs at player location
`[84132,90220]`, including Lukan. All three actual focus values are null, and each
is read in query order. William Radcliffe at`[84164,90219]` is outside that initial
enclosure; the test does not substitute him or enlarge the search to include him.
Repeated allowed decisions leave all50 checkpoint sections unchanged. The same
transaction can then execute the actual `4B3F20` PC exit: committed combat mode
clears, while applied undo and late failure restore all50 sections. Every acquired
query cleans up. A real queued PC attack still refuses through the physical
goal19 check. Foreign Native owners, unscoped service acquisition and installed
query getters reject before supplier/getter access.

The fighting-NPC runtime witness is still in progress. It uses the original PC
approach and strike against the actual declared William Radcliffe, with no source
position, target, RNG or save-identity edits. Two bounded replay segments preserve
the active attack at genuine quiescent checkpoint boundaries. The first advances
the PC to`[84133,90220]`; a fresh process restores all50 sections exactly and
continues to`[84134,90220]`. These prove approach persistence, not an observed
fighting-NPC refusal. Earlier long probes terminated without a final report and
are not acceptance evidence. The first bounded segment used about110CPU seconds
and72wall seconds at the unchanged limits; longer replay remains segmented.

Private receipts use `2026-11-13-native-dialogue-vicinity-`: `source7045` records
the allowed decision/exit and atomic reversal; `route7042` and `route7043` record
the approach and fresh continuation. The opt-in Source test retains
`OPENARCANUM_SOURCE_DIALOGUE_COMBAT_EXIT=1`, with the private data and script
manifest paths described below. Rules135 rejects older development identities;
World74, Native20 and Protocol38 layouts are unchanged. Automatic dialogue
opening,45EE30 actor/follower mode transitions, DLG/application handoff,1329 content
and1330 loop migration remain unfinished. Desktop/Wine parity and performance
acceptance have not been rerun.

Verification passes167 focused cases and three opt-in original-data cases in
separate fresh processes. The full TS7 production build checks2,040 authored
source/declaration files and compiles2,399 retail plus12 owned script modules.

## Dialogue combat-exit eligibility (2026-11-13)

`OriginalDialogueCombatExit` implements the decision in original `4B3D90`.
Combat mode off and an actor unable to act both permit exit without querying
goals or objects. An eligible first physical slot compatible with goal19 refuses
exit. This uses `44E830` and the requested goal's actual aliases; a scan of every
slot, a maximum priority or the top frame would give different results.

The remaining branch acquires the recursive followers, then the NPC vicinity
with type mask `0x10000`. Each NPC's `NPC_COMBAT_FOCUS` is read before liveness.
A focus matching the player or any follower blocks exit only when that NPC can
act and is Fighting. Duplicate followers and NPC entries retain their original
order and repeated reads. Acquired vicinity and follower lists release in that
order on success, refusal or a provider fault. Eligibility itself changes no
combat state; `4B3F20` is the later exit operation.

Original `4AAAA0` calls `4AAB00` without a focus-output pointer. The shared helper
retains the repeated DA reads: Fleeing bit4 selects mode2, Surrender bit14 selects
mode3, then `NPC_FLAGS` bit0 selects Fighting mode1. A non-null combat focus does
not establish Fighting. Existing `441260` traversal retains the direct follower
prefix and then each direct child's complete recursive list, without deduplication.

Fresh Ghidra exports cover `4B3D90`, `4AAAA0`, `4411C0`, `440FC0`, `440FF0`,
`51CEB0`, `4B9130`, `440B40` and `4B98B0`. Notably, the retail vicinity is not
a fixed tile-radius query. `440FF0` obtains TIG game-window data, unprojects its
half-width/half-height through `4B8730`, projects that location and the subject,
and positions a rectangle using those projected coordinates and the window's
width/height. `4B9130` converts and clips it to native location limits; `440B40`
enumerates its loaded-sector objects with the native filters and list order.
A guessed radius, a global absence scan or an assumed empty headless viewport
does not reproduce that operation. Private exports and receipts are under
`2026-11-13-native-dialogue-combat-exit/attempt1` through `attempt3`.

The initial rules134 implementation of `World.canNativeDialoguePlayerExitCombat`
authenticated its actual Server,
Native owner, controlled player and transaction before reading suppliers. It
uses current PC resource/word state and the complete actual animation registry.
The reached follower traversal uses genuine current Social/Party captures and
disposes them on failure. It explicitly faults at the unbound `440FC0/440FF0`
query. That earlier gate is superseded by the rules135 binding above. No
caller-provided list, DTO or neutral NPC seed could grant an allowed
result there. Server-owned search policy and live field ownership for every
candidate NPC remain required; client camera/window dimensions must not become
authoritative multiplayer inputs. The complete opening coordinator remains
disconnected until the earlier and later native prerequisites are implemented.

Fifteen focused cases verify the decision and numeric Fighting helper, including
short circuits, duplicates, release order, malformed lists and synchronous faults.
The related admission, physical-slot, party, impact, combat-mode and checkpoint
regressions bring the focused total to162. Three opt-in original-data cases run
in separate fresh processes: combat eligibility, priority3 interruption and queued
player facing. The new witness verifies an unchanged idle decision, a real first
attack goal refusing exit, foreign-owner rejection before supplier access, and
repeated unbound-vicinity rollback. Applied undo and a later failing participant
preserve all50 checkpoint sections. All finish without diagnostics and with clean
teardown. This is not a witnessed positive NPC vicinity or opened conversation.

The full TS7 production build passes for2,038 authored source/declaration files,
2,399 converted retail scripts and12 owned modules. Scratch remains project-local
and the existing memory/time ceilings are unchanged.

Run the new witness with `OPENARCANUM_SOURCE_DIALOGUE_COMBAT_EXIT=1` and private
`OPENARCANUM_SOURCE_DIALOGUE_DATA` / `OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS` paths,
through the local launcher at the existing full-scene limits. Optional
`OPENARCANUM_SOURCE_DIALOGUE_REPORT` writes a new private receipt. Current
receipts use `source7023`, `player7024` and `turn7025` under the prefix
`2026-11-13-native-dialogue-combat-exit-`. Rules134 invalidates older development
checkpoints; World74, Native20 and Protocol38 shapes are unchanged. No historical
checkpoint identity is edited. Desktop rendering, Wine parity and performance
have not been rerun for this change. Actor/follower mode transitions, application
and DLG handoff,1329 content and1330 loop migration remain outstanding.

## Queued player dialogue facing (2026-11-13)

The Source World implements `441B20 ->433440` for its actual controlled PC and
declared speaker. Their authoritative locations select the direction. At-target,
inactive and existing-main-goal paths remain native no-ops. An accepted request
initializes self-only goal53 and queues its first event at native clock+5. The
PC owns a separate `pc-turn` payload in the common216-cell scheduler; NPC
rotation enrollment grants no PC word permission.

Original `42C440` advances one octant in ordinary mode, using the signed half-turn
choice before wrapping. A final octant still returns1 and schedules the30ms edge;
the next equal-at-entry callback returns0 and pops the goal. `42C650` cleanup
snaps to the requested direction. Both use the existing readable rotation kernel.
Fresh Ghidra exports verify those functions,433440 and4B8040. The immediate-mode
branch requires the active turn-based actor; this realtime profile takes ordinary mode.

A transient claim from the genuine World callback lets its paired PC motion
owner update the standing PC's canonical word and motion direction together,
with ordinary word/light invalidation and transactional undo. Location, offset,
body, equipment and frame are preserved. Copied claims, prototype shadows and
foreign owners grant no writer. Broader nonstanding/current-event profiles still
need their own owners. Normal post-turn idle uses the existing PC constructor.

Native checkpoint20 saves the request, continuation, Reference notifications and
common allocation. Restore joins lane, subject, slot, generation and allocation
serial to the actual PC payload. Malformed, orphaned or changed requests reject.
World74 and Protocol38 stay unchanged; rules133 rejects older development saves
without compatibility rewrites or edited identities.

The actual-data witness turns the PC from direction4 toward William Radcliffe
at direction3. First-octant undo, a later failing participant and paused clock
advancement each preserve all50 gameplay sections. The production async clock
completes the extra arrival callback and retires the goal. A fresh world restores
the active continuation, stays paused exactly, then produces the same50 completed
sections. Another process restores the completed image; at-target requests make
no changes. All finish with zero diagnostics and clean teardown. The tracked
[opt-in Source test](../@openarcanum/agate/tests/authority-source-pc-dialogue-turn.test.cts)
also verifies blocked retargeting and priority3 turn-cleanup undo/failure.

Run it through the local launcher with `OPENARCANUM_SOURCE_PC_TURN=1` and private
`OPENARCANUM_SOURCE_DIALOGUE_DATA` / `OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS` paths.
Optional `OPENARCANUM_SOURCE_PC_TURN_SAVE_PREFIX` writes new checkpoints. Keep
existing full-scene limits and run heavy jobs separately. Private receipts use
`2026-11-13-native-pc-dialogue-turn-`: `source6991`, `restore6992` and `restore6993`
record the scene and fresh restores.

Verification passes185 focused cases and two opt-in original-data cases. The
full TS7 production build checks2,035 authored files and compiles2,399 retail
plus12 owned modules. Numeric/permission coverage remains separate from the
actual-data witnesses above.

This completes queued facing, not full conversation opening. Earlier combat-exit
eligibility, actor/follower mode changes, application/DLG handoff,1329 content and
the1330 loop migration remain required before enabling the heartbeat. Desktop
rendering, matched Wine behavior and performance were not rerun.

## Native player dialogue interruption (2026-11-13)

The Source World now owns original `567460`'s player interruption:
`424070(player,3,0,1)`. This is separate from NPC admission's `(2,0,0)` and
ordinary Cancel's type-specific priority6 request. Each path arbitrates through
its own native operation, then shares only the defining attack reverse-cleanup
interpreter. Numeric slots, public poses and another actor's event grant no
cleanup permission.

The player operation authenticates the actual World/Server/Native/player/draft
before suppliers. It reads every physical PC slot and its actual payload,
including all headers in an attack stack. Native priority refusal and independent
header8 effects are preserved. Genuine noncurrent attack and idle goals execute
their existing cleanup, cancel events and retire their own allocations. Other
reached cleanup lanes and current-slot continuation writes remain explicitly
unsupported. An empty registry is a read without a new animation allocation.

Fresh exact-executable exports of `567460`, `567E30`, `4A2BA0`, `40D9F0`,
`4B3D50`, `4B3D90` and `45EDE0` refine the opening sequence. `4A2BA0` returns
true when network bit1 is clear, or its native authority counter is positive.
Thus single-player takes the authoritative opening branch, which uses forced1
player interruption and a Source location-derived goal53 turn. The separate
callback-staging branch applies when that authority result is false and network
bit2 is clear; it is not the ordinary single-player path. The selected local PC
test is an exact handle comparison, not the existence of a controlled server
player. Combat-mode bit18 and mode bit0 also remain distinct.

The opt-in
[original-data test](../@openarcanum/agate/tests/authority-source-dialogue-player-interruption.test.cts)
loads the declared Native world, enters actual PC combat mode, and interrupts a
real idle goal and a freshly requested attack. Both applied undo and a later
failing participant restore all50 gameplay sections exactly. The ordinary Cancel
path still works; HP stays unchanged. A fresh process restores the resulting
checkpoint and repeats idle interruption with all50 sections unchanged. These
worlds finish without diagnostics and release their entities, archives and timer.

Verification passes126 focused cases plus the opt-in Source case and the separate
fresh restore. The full TS7 production build checks2,034 authored files and
compiles2,399 retail plus12 owned modules. These counts distinguish numeric and
permission tests from the actual-data interruption witness.

Run the opt-in test through the local launcher with
`OPENARCANUM_SOURCE_DIALOGUE_PLAYER=1`, `OPENARCANUM_SOURCE_DIALOGUE_DATA` naming
the private declared Native fixture and `OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS`
naming its compiled manifest. Optional `OPENARCANUM_SOURCE_DIALOGUE_CHECKPOINT`
and `OPENARCANUM_SOURCE_DIALOGUE_REPORT` write new private evidence files. Use
the existing full-scene data ceiling with512MiB Node heap/8MiB semi-space; run
other heavy jobs separately.

The attack witness exercises the interruption machinery directly. It does not
prove that full567460 would admit dialogue during an attack: its earlier native
combat-exit eligibility must run first. The automatic opening coordinator still
refuses unfinished behavior. Queued facing is implemented above; earlier eligibility and application/DLG
handoff, recursive follower mode changes,1329 content and the1330 loop migration
remain required before enabling the heartbeat. No active conversation or new
desktop/Wine acceptance is claimed. Rules v132 rejects older development saves;
World74, Native19 and Protocol38 shapes stay unchanged. Private receipts use
`2026-11-13-native-dialogue-opening-`, including the actual Source test `source6970`
and fresh restore `restore6971`.

## Native dialogue admission (2026-11-13)

The server now executes original `4AD800` admission for the declared Native
defender before attempting automatic dialogue. The readable kernel preserves
native short circuits: object/critter restrictions, sleeping, active spell58,
spell restrictions, current HP, fatigue-based unconsciousness, AI mode, actual
priority2 interruption and an existing different interlocutor. A dead NPC with
SpeakWithDead bit25 returns success before the remaining checks. Surrender
alone permits admission; fighting and fleeing do not. The bypass argument skips
only AI mode and interruption. Numeric providers must return native words
synchronously; rejected asynchronous providers cannot escape as unhandled work.

`459380` searches active spell-run records, not a character stat, rendering FX
or `effect.mes`. The current Source binding proves absence of definition58 in
its genuine complete512-cell run bank, including same-draft candidates and
preflight validation. Other live definitions are allowed. An actual live58
still requires its original per-subject linked-list reader and faults explicitly;
no guessed handle offset is used. Fresh exports of `459380`, `4557C0`,
`458CF0` and `458D90` establish that distinction.

Admission authenticates the real World/Input/Native pair before reading Source
suppliers. It uses the current resource and reaction owners and the actual
animation registry. An idle actor needs no new animation allocation. A pending
goal53 turn is cancelled through its defining cleanup owner with `(2,0,0)`;
slot ordering, priority refusal and header8 retention use the existing native
interruption kernels. Cleanup needed for other lanes remains an explicit
unsupported case. The original mode reader `4AAB00` and follower traversal
`441260` were also recovered; `45EE90` confirms that changing combat mode needs
more than toggling a flag.

The actual defender fixture is William Radcliffe, prototype17190, Dialog9=1329,
Heartbeat19=1330. It is separate from the Bates guards and Sogg. The real-data
witness admits his standing state, cancels a genuine turn, reverses applied
admission and a later failing participant across all50 gameplay checkpoint
sections, then saves and restores the cancelled state in a fresh world. A real
owner socket exercises a same-transaction Off refusal through retail1329;
no page/session opens. Restoring visibility reaches the remaining opening
guard, which rolls back all50 sections. These scenes finish without diagnostics
and dispose their worlds and timers.

Rules v131 identifies the new admission behavior; Protocol38, World74 and
Native19 shapes remain unchanged. The current focused checks cover94 cases,
including the admission rules, run-bank proof, conversation transactions and
animation interruption regressions. The full production build passes all TS7
checks for2,033 authored source/declaration files and compiles2,399 retail plus12
owned modules. Historical failed typechecks and the stale
transaction test's corrected overly specific error expectation remain separate
from passing evidence. Private receipts use
`2026-11-13-native-dialogue-admission-`, with fresh native exports in
`local-data/research/2026-11-13-native-dialogue-admission/attempt1` and `attempt2`.

Automatic **opening** remains unfinished: PC priority3 interruption, Source
facing, combat-mode changes for actor and followers, and the offline application
handoff must precede a page. Heartbeat1330 remains disabled pending those steps,
its deliberate editable loop migration and1329 DLG admission. These checks do
not establish an active Native conversation, desktop/Wine parity or performance.

## Private scripted-dialogue delivery (2026-11-13)

The server now binds script-initiated pages to an authenticated, joined owner
connection. A private connection identity changes on rejoin; observers receive
none. The single controlled player uses the first eligible owner connection.
Each committed page waits for that recipient's world snapshot and is sent
directly to its socket. Conversation text, reply capabilities, character data
and journals never enter the public snapshot or an owner-wide broadcast.
Missing, disconnected or superseded owners cannot grant a new page. Delivery
also checks the conversation service's genuine private session after commit.

The client validates connection identity, sequence, actor, map, script epoch
and revision. Duplicate delivery is idempotent; conflicting sequences fault.
Pages received before join cannot poison the joined connection's sequence.
The renderer waits for startup and map projection, then rejects stale pending
pages. The existing conversation adapter validates their contents and retains
the normal reply/close capability without sending Talk or consuming a command
ID. Superseded journal and character reads cannot overwrite the delivered view.

Protocol 38 and rules v130 identify this change; World74 and Native19 checkpoint
shapes stay unchanged. Older development saves reject. No retail script source
or Heartbeat permission is changed. This remains a single controlled-player
host, not simultaneous independent co-op conversations.

Verification covers 47 conversation integration cases, 57 client transport
cases, 24 reply/close cases, 3 renderer startup cases and 2 actual localhost
authentication cases, plus 3 selected desktop IPC/compatibility cases: all 136
pass in separate sequential Node processes. The full TS7 production build also
passes, compiling 2,399 retail and 12 owned modules. These cover separate layers;
they are not a complete positive Source dialogue witness. The first original-data
socket experiment used a legacy launch against a fixture requiring Native combat declarations
and correctly failed to load. Its content/ownership checks were preserved.
The subsequent correctly declared Native world loads with a real owner socket:
unfinished native automatic admission rejects before commit, preserves all 50
checkpoint sections and emits no page, with zero diagnostics and clean teardown.

Fresh exact-executable Ghidra exports identify the remaining native obligations:

| Native function     | Required behavior                                                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `4AD800`            | Speaker object/critter restrictions, death/unconsciousness, AI disposition, priority2 admission and an existing interlocutor check |
| `5680A0`            | Offline application callback and its network handoff; this is separate from directly rendering a page                              |
| `424070`            | Genuine priority3 animation interruption before dialogue                                                                           |
| `441B20` / `433440` | Source location-derived facing and the original turn request, including its existing-goal checks                                   |
| `45EE30`            | Combat-mode changes for the requested actor **and its followers**                                                                  |

That delivery's Native PC-motion profile explicitly rejected automatic dialogue.
It cannot gain acceptance by sending a page, changing a raw pose or omitting a
required combat declaration. Full Heartbeat1330 still needs its deliberate loop
migration, 1329 DLG admission and the genuine native lifecycle above. A complete
active Source conversation, idle-timer invitation and desktop/Wine comparison
remain unverified.

Private receipts use `2026-11-13-scripted-dialogue-delivery-`; the exact native
exports are under `local-data/research/2026-11-13-scripted-dialogue-delivery/attempt1`.
`network6914` is the failed profile launch, while `native6921` is the successful
rejection/rollback boundary. API6920 supersedes API6909's earlier eligibility
checks. Final receipts `build6923` and `final6924` cover the retained code and
tests. Earlier `build6922` found two intentional invalid-version fixtures whose
inferred literal types needed widening; that failed build is not acceptance.
None of these receipts is positive native-dialogue acceptance.

## Standpoints and reputation

An explicit `rules/OriginalActorMetadata.json` declaration enables the source
service:

```json
{
  "format": "openarcanum-original-actor-metadata",
  "version": 1,
  "npcIds": ["<retained source NPC path>"]
}
```

The service requires the captured original social catalog, canonical PC 16086,
current source NPC allocations and matching component/prototype data. The roster
is content data, with no retail GUIDs embedded in engine code. Generated NPCs and
other PCs need separate source profiles. Reputation writes are not implemented;
the membership reader authenticates the original PC's null or dense signed
reputation array. A null array means empty. Missing source data is a fault.

Standpoint writes preserve the real NPC and its two `Location` objects. Original
raw operand order is low word, then high word. The interpreter sign extends the
first operand and ORs the second into the high word. Runtime locations use
`[high, low]`; the typed SDK accepts that coordinate order and performs the
boundary conversion. Neither API moves the actor immediately.

Actions45/46 use the native scalar resolver0044B960. The initial implementation
accepts an actual scalar object or a single resolved selection. Multi-object,
null and empty producers fail explicitly; the original empty resolver's result
is unproved. Genuine registered non-NPC operands are no-ops, with their allocation
proof retained through commit. Extended standpoint actions 140/141 remain
unsupported.

## Nearby actors

The same opt-in enables selectors 8/9 through genuine source ground order and
native object references. They enumerate PC/NPC allocations in original Find
order: runtime x-sector first, then y-sector, followed by each sector's linked
list order. The result retains the first 100 matching objects. Inventory,
Destroyed and Off objects are excluded. Name, rendering visibility, distance
sorting and unconscious/dead status do not filter this list.

The server uses a deterministic fixed 1280×900 vicinity geometry, shared with its
existing stock-refresh policy. This is a multiplayer authority policy; parity
with a particular retail window or client camera is not established. Pending
travel, conflicting controlled-PC aliases and prepared birth/restore registries
are rejected. Queries receive the active draft, so earlier Off writes are visible.

## Persistence and encounter scope

### Source NPC resources

An optional `rules/OriginalResourceActors.json` declaration enables selected
source NPC resource profiles independently of dialogue, animation or metadata:

```json
{
  "format": "openarcanum-original-resource-actors",
  "version": 1,
  "actorIds": ["<retained source NPC path>"]
}
```

The initial profiles cover Lukan 17106 (ordered effects 84/64) and henchman
17262 (85/71). Their original stat effects produce 38 maximum HP / 36 maximum
fatigue for Lukan, and 54 maximum HP / 38 maximum fatigue for each henchman.
The henchmen retain four points of original fatigue damage, giving 34 current
fatigue. Runtime resource changes belong to the canonical resource owner;
the imported HP/fatigue seeds remain unchanged. Explicit declarations require
the captured source catalog and matching real allocations, components,
prototypes and effect rows. A dialogue target or metadata declaration does not
implicitly grant a resource profile.

The native current-interlocutor reader now shares the pending social draft.
It observes a conversation begin or close before commit, including the close
immediately before a SCR continuation. It can read an untargeted source NPC's
reaction slot without admitting that NPC's dialogue or effective-stat profile.
Foreign/expired drafts and replaced source instances are rejected.

### NPC Walk/Run motor

The experimental server profile
`selected-source-npc17106-private-walk-run-v1` now binds Lukan's genuine source
allocation, palette1 Walk/Run ART, inventory, effective stats and canonical
resources. NPC carrying uses the actual held Armor and Key objects, separately
from the PC. Unknown item weights and unsupported state refuse execution.

Startup captures an opaque allocation proof before starting-inventory
registration replaces the registry. The later reader accepts the same leased
actors, components and canonical suppliers through that replacement; copied or
expired proofs and replacement objects cannot establish a new binding.

Each adjacent movement segment owns its private animation word, frame and
offset. Physical crossings, spatial links, lights and render invalidation share
one reversible server transaction. The original Visual and Base offset remain
supplier evidence. Current-AID, spell occupancy and public NPC presentation read
the same motion owner. A blocked frame leaves the accepted state unchanged and
releases its transaction without rebuilding the reference generation.

The optional retail-data test moves Lukan through the real Server composition,
checks his nonempty inventory and published Run frames, and finishes at the
adjacent target center. It does not enable SCR RunTo, the native movement goal
stack or a heartbeat scheduler. Its checkpoint envelope stores independently
validated physical placement and the motion owner's strict idle image. Save/Load
requires pausing with both selected actors at centered Stand, without pending
motion work. PC, NPC and retained AI placement share one sector candidate batch;
Resources, references, motion and lights restore together. No goal queue exists
in this profile; adding one must extend persistence or prevent checkpoints.
Spawning and restoration consume the actual inventory transaction's authenticated
flag replacements while retaining the same item allocations and source weights.
Same-registry item transactions now use the corresponding authenticated Input
binding described below. This preserves existing source membership and weights;
it does not admit arbitrary item mutations or new equipment profiles.

### Encounter boundary

Checkpoints use schema 54, rules v76 and protocol 19. The actor metadata envelope
stores the ordered, content-bound standpoint roster. Restore joins the existing
world transaction, preserves source cell identity and releases reservations
after the complete commit. Older checkpoint schemas are incompatible.

Lukan 1041's editable loop metadata has been migrated without replacing the
other 2,398 editable modules. The original heartbeat 2774 and dying 1043 scripts
remain retained on their source attachments. A trusted-host diagnostic can run
supported branches; this does not enable the complete encounter or its scheduled
heartbeat. Native Run and Kill remain separate source-service obligations.

The queued movement trace includes goal 0x37 (`ag_run_near_tile`), a path callback
and an NPC reaction slot gate. One parent callback compares the exact destination
`LOCATION`; that leaf does not establish completion of the whole goal. SCR 74's
literal3 is stored as scalar argument7 and copied through the goal stack. The
covered 0x37/0x35/5/6 callbacks do not select that operand; retain it opaquely
rather than treating it as an arrival radius. The running callback
sets the run bit below encumbrance four; otherwise it leaves the existing bit
unchanged. A fresh encumbered request can therefore queue walking. The parent
pushes rotation and attempt-move child goals rather than moving directly.
Dialogue continuations close the old reaction slot before invoking SCR. The
ordinary path solvers and goal transitions still need integration before
enabling source departure movement.

`OriginalActorRotation` translates the ordinary and cleanup rotation callbacks:
ordinary turns advance one octant, the final changed octant still requests
another callback, and only the following equal-facing callback finishes. Immediate
mode and cleanup retain their distinct returns. ART composition, current-word
writes and goal storage require explicit host capabilities.
`AuthorityOriginalNpcMotion` now stages the ordinary one-octant writer and its
distinct direct-facing cleanup. `AuthorityOriginalSpellWorld` owns the selected
server's explicit realtime mode0 policy and reviews the genuine world, actor,
input and motion tuple at every common transaction phase. An idle changed word
requires byte-verified original Standing ART and all eight converted rotations.
A genuine completed Walk/Run center can retain its current animation, frame,
deadline and accepted offset while turning; an in-flight segment cannot.
Rotation changes only direction bits, invalidates current-word lighting and
shares physical/common rollback. Cleanup returns1 even when already facing its
target; ordinary completion returns0 only on the subsequent equal callback.
This is goal35 cleanup; the parent's separate Standing/frame0/offset0 cleanup
still requires integration. These trusted host methods expose no ScriptGame
operation or public queued movement permission.

`OriginalGreedyPath`
preserves the native 32-tile boundary, lazy collision/restriction order, attempted
direction writes and separate accepted partial count. These tested kernels do
not yet grant a source actor permission to run the native goal stack.
`OriginalWeightedPath` now translates the fallback's 64-by-64 grid, strict
31-tile window, row-major ties, score pruning, reopening and predecessor output.
Trap, collision-soft, fire, lighting and turn costs remain separate inputs.
Unknown native soft-penalty scratch and the host's bounded work limit fault;
they do not become a successful route or a native no-path result. Ordered
world-query adapters and goal scheduling remain integration work.

`OriginalQueuedRun` now translates the ordinary mode0 goal37/35/5/6 dispatcher.
Its resumable steps retain the same accepted event time and 100-callback budget
across control, movement and cleanup boundaries. Repeated requests update the
root destination while retaining child arguments and native Run history. Fresh
enqueue uses +5 animation units; subsequent raw delays use the native scaling,
including raw30 to240 animation-clock units. Forward and reverse cleanup
preserve the native current top frame as their operand context. Normal
termination, budget exhaustion and
external interruption have distinct tails. Free resets slot flags and path flags
before the normal post-interrupt hook, while acquisition resets maximumSteps
without discarding retained path history.

The dispatcher has owned tests using the real numeric greedy-path and rotation
kernels. Source admission still requires genuine reaction/priority services,
ordered collision queries, physical callback composition, queue scheduling and
checkpoint policy. The pure module and its explicit initial path state grant no
Source RunTo permission. A pending post-free continuation must also finish before
another request or a future checkpoint can be admitted.

The existing genuine `OriginalItemBirthTerrain` loader also retains compact
original sector block masks. `captureOriginalRouteTerrainCatalog` admits only
its whole-sector AA0004 coverage; `readOriginalRouteTerrainBlocked` follows the
native mask-first check, facade walkable bit and ordinary TILENAME base metadata.
Ignoring ordinary terrain does not bypass the mask or facade checks. The query
keeps native high/low axes distinct from Source coordinates and writes no actor
Wading field. Its private arrays cannot escape through the frozen public source
summary. Existing birth/wading API shapes and identities remain unchanged, and
old sector versions retain those existing APIs while refusing the new route
scope. A future live route owner must join this content to the same genuine
world and loaded GroundSources; the content reader alone supplies no collision
or movement permission.

`AuthorityOriginalNpcPlannerInputs` separately derives the selected Lukan
profile's fire resistance from retained source bytes and the first current
inventory match for each native equipment slot1000..1008. Native equipment
slots differ from inventory UI indices. Only the captured Armor8090/8152 with
verified zero magic complexity contribute in this profile. Effective Strength
and effects84/64 come from the genuine NPC Input/catalog services. Reads inside
an active script draft reserve the ordered equipment/source facts through
apply, undo and publication, while reviewing current positions afresh at each
phase. The returned observation grants no collision, path or goal capability.

Native Kill also has more effects than hiding an NPC: its outer wrapper invokes
the damage/death cascade and writes absolute `HP_DAMAGE` to 32000 (field 0x1D), even
when inner script callbacks veto their default action. It can enqueue resting,
corpse-decay and combat-focus timers plus a death animation goal. The tested pure
ordered wrapper is available for integration; source resource, callback, timer,
animation and spatial ownership must all be present before enabling it.

Private primary evidence is retained under
`local-data/research/lukan-encounter-2026-10-20/`. The missing 427730 callback was
analyzed in an independent reflinked Ghidra project with a bounded instruction
walk. The original executable and nine original project files were verified
unchanged. Further ordinary path/goal functions and all nine direct
rotation/attempt-move callbacks were exported from independent copies. The
rotation child advances one octant per successful callback with raw delay30;
ordinary callback scheduling scales this to240 animation-clock units. These
use the usual8x scale. The animation clock separately accumulates elapsed
intervals of at most4ms, so its current value must not be inferred from the
script clock or from mode0.
Fresh enqueue uses a separate +5 path. Rotation cleanup is a separate operation.
The attempt-move cleanup computes
a standing word without installing it. Seven additional mode, center and
clock leaves are now closed against assembly and executable bytes. Their center
predicate matches the motor's existing sign checks. The weighted solver's NPC
budget uses signed32 elapsed wall milliseconds from `timeGetTime`, with wrapping
DWORD subtraction and early returns that bypass the elapsed tail. It must not
use script game time or a fabricated zero elapsed value. Ordinary realtime
mode0 and the separate cleanup mode require explicit live world policies;
raw global getters do not establish their values in our server. Full goal-stack
and ordered collision composition remain before complete movement acceptance.
Research exports alone do not prove gameplay acceptance.

## Verification

The preceding actor-scripting delivery passed 151 distinct Node cases, the full TS7 production
build and a subsequent strict test typecheck. All 2,399 retail and 12 owned modules
compile. The actual source pilot loads two independent servers and verifies
retained 2774 branches,1041's unsupported Run boundary and rollback, genuine
standpoint writes/queries, and same/fresh-server checkpoint restoration. It also
tests a late reference failure and an expected observer exception after commit.
The focused coordinator test adds two throwing observers and verifies that the
real calendar and later social/reference publishers still finish once.

The private stage contains 27,144 files, derived from the 27141-file character
skills stage. It changes the compiled script manifest, adds the revised 1041
module/source and the explicit actor-metadata rule. Source assets, placements,
attachments and eight protected saves retain their recorded bytes. All stage
files are checked before and after the actual source test. No new Electron
rendering or Wine gameplay acceptance is claimed here.

The durable local receipt is
`local-data/test-results/2026-10-20-actor-scripting/verification-attempt1.json`.
It retains successful coverage, source/stage hashes, native evidence and the
remaining Run/Kill boundaries separately from preserved failed diagnostic runs.

The subsequent source-NPC input pilot loads two independent servers, verifies
the three actors' canonical resources and pending interlocutor reads, and
restores the complete checkpoint in the same and a fresh server. Its separate
27,279-file stage adds the two explicit rules and 133 original Villager Walk/Run
suppliers; it changes no existing source assets, placements or attachments.
Every stage file and eight protected saves are checked before and after the
pilot. Artwork preparation does not establish rendered movement acceptance.

This input delivery passes 101 distinct Node cases and the full TS7 production
build, including all 2,399 retail and 12 owned script modules. Its source pilot
reports zero unexpected errors and completes server teardown. The separate
durable local receipt is
`local-data/test-results/2026-10-20-lukan-inputs/verification-attempt1.json`.
It records final coverage and process cleanup independently of preserved
unsuccessful diagnostic attempts. No new Electron or Wine gameplay acceptance
is claimed for this input delivery.

The subsequent NPC motor delivery passes 96 distinct Node cases, with five
optional GC lifetime cases skipped, and the full TS7 production build. All
2,399 retail and 12 owned modules compile. Its actual retail Server pilot
verifies Lukan's carrying, adjacent Run frames, public poses, final center and
clean teardown. The 27,279-file stage and eight protected saves remain unchanged.
The client pose tests cover authoritative frames and late clip replacement;
this delivery adds no new Electron or Wine rendering acceptance.

Source fixture test files now run in separate capped Node processes. A combined
regression process hit its data limit; the isolated files pass at the unchanged
limits, with process-memory observations retained. Failed diagnostics remain
separate from passing coverage. The current durable local receipt is
`local-data/test-results/2026-10-20-lukan-npc-motion/verification-attempt1.json`.
An explicit GC test also retains the disposed startup token and Input owner
and confirms that their Manager, maps, actors, items and source services collect.

The earlier idle-checkpoint delivery passed 95 distinct Node cases and the full
TS7 production build, including all 2,399 retail and 12 owned modules. Its actual
retail test loaded two independent servers, restored Lukan's physical location
and idle pose, and ran another adjacent segment after each Load. It verified
late common-apply rollback and retry, rejected mismatched placement and accessor
images, and left the normal calendar, generators, combat and AI services
enabled. Both servers shut down cleanly with zero unexpected errors. The
27,279-file stage and eight protected saves retained their recorded bytes.

That focused Input suite included 15 cases covering repeated new-epoch restores,
same-epoch registration, exact inventory flag replacement, forged or stale
receipts, rollback quarantine and GC lifetime. Separate owned-port tests cover
rotation and greedy-path control flow. That delivery added no automatic NPC goal
pump, complete RunTo, or new Electron/Wine rendering acceptance. Earlier failed
diagnostics and typecheck attempts remain outside its passing counts.
The durable local receipt is
`local-data/test-results/2026-10-20-lukan-npc-idle-checkpoints/verification-attempt1.json`.

Same-registry item transactions now join the exact finalized Ownership Flags
proof after References and before derived lights. The private Input receipt
reviews every captured initial item, held or unheld, against its actual written
Flags rows, and remains reserved until outer physical rollback completes. This
grants no new allocation or source admission.

This item-transaction delivery passed 41 distinct Node cases and the full TS7
production build. Its actual retail owner/observer pilot creates a genuine
ground Gold pile through a partial Drop, then picks it up and merges it through
the public command path. Pickup preserves the exact registry object, ordered
allocation IDs and Resource generation. The native writer replaces Lukan's
Key12080 Flags while his Armor8090 and Armor8152 Flags remain unchanged. Fresh
carrying and public-pose reads pass, followed by Run and same-server and
fresh-server idle checkpoint restoration with another Run after each Load. The
27,279-file stage and eight protected saves retain their recorded bytes. This
adds no complete RunTo, automatic NPC goal pump, or new Electron/Wine acceptance.
The separate durable local receipt is
`local-data/test-results/2026-10-20-npc-item-flags/verification-attempt1.json`.

The subsequent weighted-path and planner-input delivery passed 42 distinct
Node cases and the full TS7 production build, including all 2,399 retail and
12 owned script modules. Its original-data pilot reads Lukan's actual fire3
from worn Armor8090 while excluding carried Armor8152, before each manually
dispatched motion draft. It retains the public Gold pickup/merge and same-server
and fresh-server idle checkpoint checks, with zero unexpected errors and clean
teardown. All 27,279 stage files and eight protected saves remain unchanged.

The original-data pilot exposed a sparse-array mismatch absent from the initial
small fixtures. Carried Armor8152 retains damage slot0 but has no fire bit. The
native getter zero-fills a genuinely missing slot; the corrected reader validates
the full retained mask, ordered entries and payload before applying that rule.
Two regression cases cover allocated empty arrays, omitted fire among other
cells and tampering with the projected zero. Earlier failed diagnostics and
duplicate successful runs are separate from the 42-case total.

This delivery enables no queued RunTo, automatic NPC goal pump or new
Electron/Wine rendering acceptance. The separate durable local receipt is
`local-data/test-results/2026-10-20-npc-path-planner/verification-attempt1.json`.

The subsequent rotation, queued-core and terrain delivery passed 109 distinct
Node cases and the full TS7 production build, including all 2,399 retail and 12
owned modules. Its original-data pilot uses the isolated Standing-enabled stage
with 27,280 files. It verifies a real late common-apply rotation failure and
rollback, retry, one-octant publication, the next equal-facing callback, and the
exact saved word/direction on same-server and fresh-server restore. Both servers
then Run again. The full stage census and eight protected saves remain unchanged;
both servers close without unexpected console or transport errors. This pilot
was rerun after the shared terrain loader changed.

Fifteen motion cases include completed Walk/Run retarget preservation, direct
cleanup and expired-receipt rejection. Thirteen owned queue cases exercise the
real numeric rotation and greedy kernels, native delay scaling, cleanup order,
budget exhaustion and slot reuse. Eight encoded SEC/MES cases cover the terrain
reader; 68 related birth/positioning regressions retain the prior APIs and
identities. Four idle-checkpoint regressions complete the count. Repeated runs
are excluded. The native terrain and initialization exports match original PE
bytes; only the missing startup initializer required bounded clone analysis.
Original executables and all nine original Ghidra project files are unchanged.

The original-data pilot manually dispatches the motion and rotation leaves.
Completed-gait retargeting is covered by the owned genuine Source fixture, and
the new terrain query by encoded content tests. This delivery enables no live
queued RunTo or automatic NPC goal pump and adds no Electron/Wine rendering
acceptance. The durable receipt is
`local-data/test-results/2026-10-20-npc-rotation/verification-attempt1.json`.
