# Original follower loyalty

The authoritative hybrid now schedules healthy Source followers' loyalty
checks automatically. `AuthorityOriginalFollowerAi` owns cold game-clock
recurrence, genuine Follow requests and transactional warning/departure state.
The current profile requires an unbound Heartbeat19 and a direct nearby PC
leader. Warning/departure text selection has a separate kernel. Native queued
facing is available in the reviewed noncombat Source PC profile; connecting
live speech, audio and floating presentation remains unfinished, as does full
native event10/default-AI orchestration.

This is a bounded hybrid gameplay feature. It does not provide complete
campaign AI, equipment selection, combat, mind control or far catch-up behavior.

## Warning primitive

`OriginalFollowerLeader.stageOriginalFollowerLeaderCheck` implements original
`004ADB50`. It consumes all three `CRITTER_FLAGS2` markers before any bypass:
`CheckReactionBad` (`0x01000000`), `CheckAlignGood` (`0x02000000`) and
`CheckAlignBad` (`0x04000000`). Other bits survive. The caller separately owns
`NPC_FLAGS.CheckLeader` (`0x00010000`); the primitive preserves that bit.

Reads follow native order and remain lazy:

1. Mind control permits the current controller, or a PC ancestor when the
   controller lookup fails. A resolved different controller does not query the
   ancestor. These branches are covered in the kernel; live spell/controller
   providers are not yet admitted by the Source adapter.
2. Persuasion Master and forced followers bypass warnings after consuming the
   markers. They do not read the AI packet, reaction or alignment.
3. A marked reaction warns when it is **at most packet threshold +20**.
4. Otherwise alignment warns only in the marked direction and when its
   difference is **greater than the corresponding tolerance −100**. Equal
   alignments use the bad-direction branch. Additions and subtractions retain
   signed32 wrap, including at unusual packet boundaries.

Results retain original admission identities: `0` allowed, `1` too good,
`2` too bad, `3` reaction. This buffered warning differs from the unbuffered
follow/admission check at `004AD950`; warning never dismisses a companion.

`OriginalConversationState.stageFollowerLeaderCheck(id, draft)` supplies the
actual pending direct-follower membership, flags, reaction, Source AI packet,
effective NPC alignment and canonical campaign/progression PC prefix. It
requires the bound engine, a live draft and the reviewed active follower.
Unreviewed spell/controller state faults instead of inventing a controller.
The captured protected closure shares the existing Script/Party/Reaction
transaction. It exposes neither a network command nor a new script opcode.

Negative reaction adjustments now place their recheck flags in the pending
candidate immediately. A nested check sees them, consumes them once, and a
later negative adjustment re-arms them. Sealing must not replay already
consumed effects. Positive adjustments do not re-arm the marker. Failed
preparation, late application failures and committed undo restore the flags
and all associated state.

Rules **194** updates development content identity. Enrolled AI maps use
version7, including their saved follower timers. World schema89, Native25,
campaign2 and protocol48 retain their formats. Older content
identities reject; development save migration is not provided.

## Follower standing-art admission (2026-11-17)

`scripts/import/import-npc-rotation-art.mts` captures an original NPC's standing
art independently of its combat animations. It shares the combat importer's
MOB/PRO, original name/fallback-table and atlas conversion path. The output
contains `rules/OriginalNpcRotation.json`, raw suppliers and all eight standing
atlases; it contains no combat declaration. Existing output remains editable:
identical imports are no-ops and changed imports produce separate candidates.

Run it through the local scratch launcher:

```sh
node scripts/with-local-tmp.mts node scripts/import/import-npc-rotation-art.mts \
  ARCHIVE NATIVE_MOB NATIVE_PRO SOURCE_ACTOR_ID PRIVATE_OUTPUT
```

The authority captures an explicitly declared recruitable Sogg's immutable
standing art during the original loader window. `OriginalNpcRotationArtContent`
checks the genuine Source allocation, effective MOB/PRO fields, original ART,
palette, converted metadata and all eight decoded atlas images. The follower
runtime retains that Source-bound content separately from the Native defender
and movement rosters. `readStandingArt` provides immutable clip data, with
its identity included in saved timer compatibility. Readers are released after
capture; content and Source metadata are disposed with the server. Missing
declarations leave this optional capability unavailable. A foreign actor,
changed Source binding or disposed owner cannot supply the clip. This admission
retains its initial-map binding; migrating the future turn writer needs a
deliberate ownership transfer.

Actual Sogg17256's MOB overrides resolve `CURRENT_AID=0x2b100800` to
`art/critter/hgm/hgmv1xaa.ART`, SHA256
`6b4a26b00e2ab2df72a1a50da4337ff0fe4458524f7768f533260e454e9eb921`.
It has eight rotations, one frame per rotation,6 FPS and zero motion deltas.
The private23-file import preserves original data. A separate reflinked test
world adds its four missing raw suppliers and extends the rotation declaration;
the preexisting converted standing metadata and atlas files match exactly.

The original-data follower replay checks this proof through actual recruitment,
loyalty changes, committed undo, Run frames, pause and checkpoints. It does not
enroll Sogg in the Native Actor lane, change its current word, or manufacture a
combat role. The queued-turn handoff below adds a separate execution owner while
retaining the AI pose. Live warning/departure callbacks, bubbles and audio still
need their complete transaction and presentation composition. Headless asset and
simulation checks do not establish rendered, Wine or audio acceptance.

Verification:145 focused tests pass, including standing-only imports,
preserved edits and missing/ambiguous suppliers. Six original-data scenarios
cover the admitted clip, optional no-art behavior, the existing Native defender
turn and two fresh continuations from the same active-Run checkpoint. All54
checkpoint sections match between those continuations, excluding `savedAt`.
The private world retains the same compatibility-heartbeat exclusions and
authored inn spawn described below; these checks do not broaden campaign scope.

## Native queued follower facing (2026-11-17)

The reviewed noncombat Source PC Walk world can enroll the genuine Sogg17256
standing clip in its shared animation registry. This is a separate `follower`
role; it grants no Native defender, damage, destruction or NPC movement role.
`AuthorityOriginalFollowerAi.prepareSpeechFacing` is a trusted host port for
the original physical speech prelude. It uses actual actors and resources,
preserves dead/main-goal skips, and requests native priority2/goal53 after the
outer priority3 interruption. It does not itself emit text or audio.

The queue uses the existing216-cell scheduler and original433440/423560 control,
including its initial unscaled5-unit event and the row's30ms continuation.
Normal committed simulation frames execute42C440/42C650. No direct Visual or
sprite-direction assignment substitutes for that queue.

The AI brain remains the sole public pose and Ground current-art supplier.
The animation registry's standing word is a **queue cache**, not a competing
CurrentAid writer. Before a new request, the registry adopts the actual centered
idle AI word; its old cache can legitimately differ after Follow movement.
Actual native word writes produce a sealed pose tape. World and follower-owner
claims authorize a prepared AI facing change from that tape, committed and
undone with the same scheduler, actor cache and light frame. Finalization uses
the engine's finalizing authority instead of reopening the revoked live draft.
Follow and loyalty callbacks remain suspended while that actual turn is retained.

Saved active turns must agree with the validated AI candidate: no Follow/main
goal, centered idle pose and the same current word. Dormant caches may differ;
the AI candidate still supplies restored positions and offsets. The active-subject
reader accepts own DATA only; full native payload/generation validation remains
with the animation owner. These are new content rules, not new save/protocol
formats or old-save migration.

The converter combines `CRITTER_FLAGS` and `CRITTER_FLAGS2` names in one
`Critter.flags` set. Facing reconstructs the two native words separately, so
loyalty markers in word2 never become invalid word1 flags or rotation blockers.
Foreign owners, Servers or worlds cannot mint rotation claims from copied DATA.
Physical action admission reuses the existing native `originalCritterCanAct`
predicate with actual numeric object/critter/spell flags and canonical resources;
it does not infer native liveness from modern combat labels.

Actual-data replays witness a completed native turn, resumed Follow with real
Run frames, active-Follow checkpoint restore, normal completion and automatic
departure. The departed NPC retains the last AI pose. Its next request adopts
facing1 while the old queue cache still holds facing2, then normal native frames
turn it to2. Registration committed undo, conflicting saved poses, pause,
same-server restore and two identical fresh active-turn continuations cover the
handoff. Ground/passive observations agree with the AI word; imported Visuals
remain unchanged. The existing Native defender turn and modern no-art follower
profile are separately checked.

This slice requires one reviewed healthy Source Sogg, the initial map, realtime
noncombat and the private Source PC Walk profile. Other NPC motion/defender
rosters are not promoted to it. Party transitions and facing now compose through
the combined candidate described below. Live warning/departure callbacks use
the optional Sogg speech profile below. Source-map migration,
spell/controller states and full native NPC AI still need their own ownership.
These headless checks establish no Wine, rendered bubble or audio acceptance.

The larger turn harness initially exhausted its unchanged512 MiB heap while
retaining checkpoint candidates across validation steps. It now releases those
images and yields jobs between completed transactions and failed validations,
never inside a transaction. The same scene passes at the same limits; failed
receipts remain available under `local-data/test-results/2026-11-17-follower-queued-turn-*`.

## Party changes and queued facing in one transaction (2026-11-17)

A queued turn can now be requested in the same ScriptDraft as a Party change.
Native callbacks that write a facing and change Party state also commit one
final AI brain. The native tape still authenticates each rotation; a copied
transaction, accessor array or caller-supplied direction cannot authorize it.
The AI world candidate incorporates that authenticated idle rotation after the
Party transition. It does not install a second stale brain after Party commits.

The animation finalizer includes retained queue cells even when their word is
unchanged, such as the initial five-unit delay. This validates the Party
candidate against the real queued pose without treating cache adoption as a
public word setter. Unchanged standalone cells add no AI write. Facing must
preserve the sealed spatial movement tape, centered idle state and absence of
main/pending goals. A competing spread request or relocation of that actor
remains unsupported; no movement goal is silently discarded to allow speech.

Actual Source Sogg checks cover waiting and new turn registration together,
committed undo, active-turn save/load and pause. The callback rehearsal uses
production Script/Calendar/common-clock ticks and the scheduler's actual next
event. It dismisses Sogg in the same draft as a real native word setter, checks
committed undo, injects a fault after the complete world applies, and retries
successfully. Ten owner snapshots cover AI, Social/Party, Scripts, Resources,
Calendar, native actor payloads, common scheduler, lights, Ground and runtime
references. Live rollback uses detached owner diagnostics; full checkpoints
remain restricted to paused, centered PC state. Normal frames finish the turn,
and paused checkpoint restoration validates the completed result.

Rules195 changes content identity without changing save or protocol formats.
This closes the Party/facing composition gate. The live profile below connects
original silent warnings and departure bubbles using this common transaction.
Voiced lines still require a separate audio owner. Initial-map,
healthy noncombat Sogg and standing-art ownership limits remain in force.
Headless transaction checks do not establish rendered or Wine/audio acceptance.

## Live Source follower speech (2026-11-17)

The explicit `source-sogg-follower-bubbles-v1` configuration in
`rules/OriginalFloatingSpeech.json` enables the reviewed healthy Sogg17256
profile. It uses the same private byte-verified font229 descriptor as the
existing Lukan bubble path. The declaration and font identity participate in
content compatibility; retail text and font assets remain private. Other
follower profiles keep their null presentation callback.

The actual noncombat branch checks native45D790 action availability and grants
a synchronous, owner-bound callback claim. That claim alone permits selecting
and publishing a warning or departure. Speaking admission uses current flags,
canonical resources, the complete Source spell58-absence proof and pending
interlocutor state. It retains the native nonzero admission bypass without
manufacturing a Native NPC AI context. Sogg's separate verified actor/art tuple
supplies the role; the Lukan Script Float guards are unchanged.

Selection reads the **current staged attachment31**, including removals or
replacements, and its admitted DLG program. The original Sogg2102 warning and
departure overrides have blank audio fields. They retain speech ID−1 and are
silent, as supplied; no voice playback is invented. A selected voiced line
faults and rolls back until an audio owner exists. Literal overrides preserve
their native lack of macro expansion. Generic MES placeholders resolve current
examined names lazily from the captured actors and pending meeting memory.

The callback stages genuine priority3/goal53 facing and an allocation-bound
line in the same transaction as loyalty, flags, timers and Party state. It
uses `authority:original-floating-speech`, not private conversation/chat text.
Publication follows the matching snapshot. Failed or undone transactions
publish no line. Native empty text now clears the current allocation's bubble
without allocating an empty replacement; protocol49 explicitly admits that
wire behavior. Rules196 and follower policy2 identify the new execution path.
The AI/world/save schemas retain their formats; old development identities are
rejected rather than migrated.

Actual-data checks witness original warning12053 and departure12017, real PC
floor movement, queued octants1→2 and2→1, complete native turns after departure,
ten-owner undo and a fault after world apply. Paused active-turn restoration
starts a fresh presentation session and keeps the native continuation. Bubble
text and sequence state are ephemeral; restoring cannot replay an old warning.
Owned network/bitmap tests cover empty clears, stale sessions, allocation
retirement and current native AID updates. These checks are distinct from
rendered in-game, Wine, audible or full-campaign qualification.

The older dialogue-only Lukan end-to-end fixture stops at the public Talk
Native-input-pair guard on both the committed pre-change engine and this
increment. That gate remains open; it is not reported as a passing natural
conversation route. A separate actual SCR1041 entry15/Float400 slice verifies
the affected literal bubble host, dedicated transport, normal frames and
save/load without weakening that guard or creating a synthetic Native role.

The private stage adds only the existing original font and the explicit
configuration to the preserved standing-art fixture. Its compatibility
Heartbeat1330/1338 exclusions and authored inn spawn remain unchanged. Full
event10/default NPC AI, far catch-up, equipment/perception/combat, other NPC
roles and Source-map migration remain subsequent work.

## Native branch and full agenda limits

`OriginalFollowerNoncombat.runOriginalFollowerNoncombat` now implements the
follower branch's port order, including the wait and post-Follow main-goal
gates, ignored-capacity admission, refused-disband warning continuation, fresh
flag writes and distinct departure/warning presentation callbacks. It captures
`CheckLeader` before Follow, as the executable does; a later newly set bit does
not make that invocation enter the warning branch. A null float callback
avoids active/text/RNG reads, and inactive actors suppress presentation after
the state change. The enclosing owner must supply genuine current ports and
the common transaction. The kernel has no scheduler of its own; the hybrid owner below supplies its
current runtime ports and common transaction.

`OriginalConversationState.readFollowerAdmission` reads the actual pending
direct follower with capacity ignored. `stageFollowerDeparture` performs the
voluntary membership transition and marks Jilted. Extraordinary Charisma can
refuse it without poisoning the draft. Unreviewed spell/controller effects
remain unsupported. Neither method supplies animation eligibility or emits
speech. The new Party `depart` operation is separate from waiting expiry and
generates no reaction penalty.

Successful join, unwait, wait and dismiss operations now publish their
membership bits into the pending flag candidate immediately. This matters
when a forced join is followed by a native warning check in the same script:
the check must see ForcedFollower and bypass its social thresholds. Waiting
then removes ForcedFollower and sets WaitHere before any later nested read.
Sealing still reconciles the final membership image; preparation and committed
undo preserve the existing shared transaction.

The fresh original executable export of `004AC380` establishes this order:
combat deactivation; wait-here gate; follow-goal request; `00423300` main-goal
gate; unbuffered follow check with capacity ignored. An unsuccessful voluntary
disband can still reach the warning branch. That branch clears `CheckLeader`
before calling `004ADB50`. A successful departure instead sets `Jilted`.

Do not consume markers on every hybrid follower tick. The native animation
gate can defer the check. Do not reuse waiting-timeout jilting: it has a
separate reaction penalty. Voluntary disband at `0045DFC0` has extraordinary
Charisma and resolved-mind-control refusal paths.

The original caller also distinguishes leaving text (`00413A90`) from warning
text (`00414290`). The inspected community C reconstruction calls warning text
in both branches; the original executable calls the two different functions.
Warning text chooses ranges5200–5299,5300–5399 or5400–5499, after the native
speaking gate, and generic resolution at `00418780` tries the NPC override
before gender-specific MES and saved RNG selection. The bounded owner schedules
state changes and departure. The speech-selection kernel below now covers
speaking admission and text selection; the owner still supplies a null
presentation port. Full native event10, queued facing, audio and presentation
need runtime integration and witnessed behavior.

## Speech selection (2026-11-17)

`OriginalFollowerSpeech.resolveOriginalFollowerSpeech` implements the selection
path at `00414290` (warning) and `00413A90` (departure). It uses the existing
`004AD800` admission kernel with its native nonzero bypass argument. That skips
AI-mode and priority2 interruption checks only; physical flags, spell58,
spell flags, life/fatigue and the current interlocutor still gate speech.
SpeakWithDead retains its native early return. The caller supplies actual
actors, reviewed current services and a common synchronous transaction.

After admission, `00413360` captures speaker/listener object contexts through
`00443EB0`; it does not eagerly examine names. It runs even for invalid native reason words. Invalid reasons return
null without reading generic-text facts, overrides or RNG. Null represents the
native empty text and speech ID−1; it does not itself authorize skipping the
outer float callback. Malformed provider results and unsupported content fault
instead of masquerading as an empty native result.

| Reason | Meaning            | Warning range | Departure/refusal range |
| ------ | ------------------ | ------------- | ----------------------- |
| 1      | Alignment too good | 5200–5299     | 1600–1699               |
| 2      | Alignment too bad  | 5300–5399     | 1700–1799               |
| 3      | Reaction           | 5400–5499     | 1800–1899               |
| 4      | Existing leader    | Empty         | 2600–2699               |
| 5      | Capacity           | Empty         | 2700–2799               |
| 6      | No followers       | Empty         | 2800–2899               |
| 7      | Level              | Empty         | 2900–2999               |

`OriginalDialogueText.followerWarning` selects the new warning ranges; departure
shares the existing `refusal` selector. Both use the original `00418780`
override identity `trunc(start/100)+11999`. An override wins before MES or RNG,
selects the listener-gender variant, copies literal text without macro expansion
and preserves its speech ID. Otherwise selection uses `gd_npc_m2m`, `m2f`,
`f2m` or `f2f`, even for dumb actors. MES selection consumes inclusive
`random(0,count−1)`, including a single-entry range, substitutes examined names
and returns speech ID−1. The existing reviewed resolver requires a contiguous
range prefix and faults on sparse data rather than reproducing an invalid
native MES lookup.

The owned tests cover all reason mappings, native admission order, deferred
context reads, all directed genders, override precedence/audio IDs, macros,
faults and synchronous providers. They compose the noncombat kernel's callbacks
with this selector and check that null/inactive presentation performs no speech
reads. An owned guard verifies the transaction-port requirement for undoing a
draw after text failure; this does not grant a new authority transaction host.
The private data check resolves160 combinations against original MES and
compiled Sogg overrides, records provenance/text hashes and keeps retail text
outside the repository. Its gender/name inputs are owned test facts; it is not
a live actor, Wine, audio or renderer test.

Fresh original-executable exports additionally cover `00413360`, `00418870`,
`004AD800`, the UI callback `00568430` and its speaking path `00568540`.
The last path requests actual queued goal53 facing after priority3 interruption
when the speaker is alive and lacks a main goal. Speech does not wait for that
rotation. Existing Native facing admission is tied to its declared defender;
Sogg needs a genuine animation owner compatible with managed Follow and with
finishing a turn after departure. An immediate direction edit or a private chat
message would not establish that behavior. Live `AuthorityOriginalFollowerAi`
remained server-muted at that milestone. The live profile below now uses its
genuine follower animation owner. The initial unwired text kernel required no
save/protocol/rules bump.

Private research: `local-data/research/2026-11-17-follower-speech/primary1/`.
Verification receipts use the prefix
`local-data/test-results/2026-11-17-follower-speech-`.

## Shared physical speech prelude (2026-11-17)

`OriginalSpeechFacing.stageOriginalSpeechFacing` now supplies the control flow
from `00568540` to both existing authority hosts. A null listener skips every
actor read. Otherwise death is read before the main-goal query; either a dead
speaker or a header+8-zero main goal skips facing. The reached branch performs
priority3 interruption, samples the direction afterward, then calls the
goal53 constructor. Native interruption and request refusal returns are ignored;
they do not suppress the outer caller's presentation. Unsupported provider
faults still propagate through the shared transaction. This physical prelude
does not replace speaking admission, network delivery, text or audio.

`AuthorityOriginalSpeechFacing` uses actual canonical Lukan HP for the native
death branch instead of rejecting dead speakers before it. Its Source tuple,
allocation, resource-prefix, pose and exclusive-writer reviews remain required.
`AuthorityOriginalSpellWorld.prepareNativeDialogueSpeechFacing` keeps the actual
declared Native defender/PC inputs, captured dispatchers, Source read leases and
same transaction while using the shared flow. Neither host acquires a new actor
role through this refactoring.

Eight owned tests cover lazy branches, all directions, exact priority arguments,
refused native results, direction sampling after interruption, synchronous
providers and guard rollback. Constructor composition proves that scheduling53
does not edit the pose synchronously and that repeated speech preserves its goal.

The opt-in `authority-source-dialogue-speech.test.cts` now checks54 checkpoint
sections and can run the accepted turn with
`OPENARCANUM_SOURCE_DIALOGUE_SPEECH_RUN=1`. In the private original-data scene,
William Radcliffe turns4→5→6→7 over seven normal25ms async server frames. His tile,
offset and nonrotation AID bits remain fixed. A fresh server restores the active
turn and reaches identical final values in all54 sections. A separate fresh
completed-world restore verifies the persisted public `sourceBody.currentAid`
and that same-direction speech has no saved-state effect. Native bodies use
`sourceBody` rather than the alternative `sourcePose` projection.

Preparation, committed undo, late failure, priority/dispatcher ownership,
repeated speech, pause and clean teardown also pass without diagnostics. This
is a headless Native physical-turn witness using the existing declared defender
and the original-data module. Seven frames do not qualify full-world/campaign,
Wine, rendered bubbles, audio or performance. Dead-speaker branch behavior is
covered by the owned kernel checks; this scene does not kill or make a corpse
speak. Private receipts use `local-data/test-results/2026-11-17-speech-facing-`.

Rules191 changes development content identity. AI7, World89, Native25,
campaign2 and protocol48 retain their formats. Sogg still uses the managed
hybrid Follow pose path, and both existing facing owners reject competing AI
writers. He needs a genuine Source ART/word handoff and saved animation ownership
that survives departure. No NPC tuple, visual direction or main-goal result is
substituted here. The later queued-turn and live speech profiles above now
provide that handoff for the reviewed Sogg role.

## Source follower art projection (2026-11-17)

The hybrid owns Sogg's accepted locomotion pose. Where original query services
are enabled, Ground and passive planning must observe that pose's art identity,
including direction and frame. Previously the passive AI supplement supplied
offsets only, and original Ground queries could fall back to the immutable
imported Stand AID while the follower was running.

`OriginalFollowerContent` now carries the source catalog's verified initial
unarmed Stand identity as optional `standingAid` in the locomotion profile.
Validation requires Critter family2, an unarmed Stand/frame0 seed and matching
ordinary body type. The read-only projection preserves body, gender, armor,
shield and palette, and derives animation0/1/6, direction and the admitted frame
from the accepted state. Authored profiles without a source identity retain
their existing offset-only behavior.

`AuthorityAi.originalCurrentAid` reads that live state. Passive capture follows
the actual brain, immutable profile and selected clip data directly without
calling replaceable pose getters. Captures retain world/allocation and data
freshness checks and expire after an actual frame or disposal. Original query
planning now consumes the art supplement. Ground's canonical provider and the
planning join reject overlapping AI and Native word owners. Existing Native
writer, actor-role and art validation requirements remain in force.

No loader Visual or raw object field is edited, and no extra mutable AID is
saved. The restored pose and immutable content determine the word. This is an
observation capability; it does not confer a native setter, slot, animation
callback or standing-art admission for queued53. The ownership handoff needed
for live follower speech is still subsequent work.

### Witnessed scope

The actual-source runtime fixture now has a Source PC Walk/query mode. A public
Charisma purchase and trusted host join use real Social/Party admission; public
multi-NPC Native conversation entry remains unsupported. A public floor move
then drives actual Follow movement. Eight observed Sogg Run frames agree across
the replicated pose, Ground AID and passive AI capsule while the imported Visual
retains `0x2b100800`. For example, Run/frame1/direction5 projects `0x2b106980`.
Movement retains actual tile registration and defers loyalty markers while its
real main goal remains active.

A paused checkpoint preserves a running frame. Same-server restoration and
two fresh servers recover its exact word and offset. Eight subsequent normal
25ms async frames in both fresh servers produce identical final values in all54
checkpoint sections, excluding `savedAt`, including the eventual centered Stand.
The same-server continuation image is also restored and checked. The existing
modern-PC public recruitment/automatic warning/departure scene and the separate
declared Native combat defender's physical speech-turn scene pass as regressions.
All five actual-data runs report no diagnostics and clean teardown.

The Source PC Walk fixture keeps its authored inn spawn, current compiled SCR
modules and disabled unrelated compatibility heartbeats1330/1338. Its private
PC Walk owner is distinct from the full Native combat movement lane. Modern-PC
worlds do not automatically acquire Native Ground/query services. The fixture
uses no fabricated main goal, live position or NPC mutation role. This evidence
does not qualify full-world/campaign, rendered bubbles, audio, Wine or measured
performance. The standing/rotation asset admission and managed-writer handoff
are not established by read-only art projection.

Rules192 changes development content identity. AI7, World89, Native25,
campaign2 and protocol48 retain their formats. Private receipts use
`local-data/test-results/2026-11-17-follower-art-`.

## Main-goal and timing verification

The original Follow header at `005A85D0` has a zero DWORD at offset8, so
`00423300` considers that slot a main goal even while the follower is near.
The retained Near-wait phase is intentional. The fifth row calls `00433270`;
its original executable requests four action points, whereas the inspected
community C version requests two. `004B7CD0` returns true outside turn-based
combat, and the animation driver `00423560` selects the row's **true** branch:
`0x10000000` with a100ms delay, restarting the goal. Its false branch is
`0x90000000`, terminating the slot. Callback observer `00423550` is a return-only
stub and does not invert the result. The initial suspicion that real-time
near goals should finish was rejected by this instruction/table evidence;
the existing follower movement behavior is preserved.

Fresh exports also cover event10 processing (`004AD200`), its delay helper
(`004AD5D0`) and proximity gate (`004AD420`). Hook/default-AI processing,
near/far behavior and saved recurrence must be connected together. Existing
hybrid think intervals alone do not reproduce that scheduler.

## Automatic hybrid runtime (2026-11-17)

`AuthorityOriginalFollowerAi` extends the existing `original-follow-v1` policy
in worlds with the canonical Source Resource host. Legacy worlds without that
host retain their existing follower policy. The owner binds the actual World,
AI partition, ScriptEngine, Social state, controlled actor and Resource service;
no process-global timer state or substitute native NPC context is installed.

- Cold deadlines use the original250..5000 game-ms distance delay directly.
  They are checked on normal host frames and coalesce an overdue callback once
  per frame. This does not claim the full native event10 queue or initial jitter.
- Initial and newly requested Follow goals use real AI state. Active/pending
  main goals defer admission and marker consumption. The verified Near-wait
  behavior is retained. Accepted animation children continue on ordinary ticks.
- Nearby healthy followers with no Heartbeat19 use the native follower branch.
  Waiting, unrecruited, absent, Off or unavailable actors retain their timers
  without invented default-AI actions. Unsupported physical/spell states reject.
- Timer, Follow, reaction/flag and Party changes share one Script transaction.
  Follow's participant is ordered before Social's membership replacement;
  read-only Follow undo does not overwrite the Party rollback's AI state.
  Publication failures halt rather than attempting to undo published effects.
- Loyalty changes invalidate stale private command views. Presentation remains
  muted without the explicitly declared live Source speech profile above.
- Timers are saved under the fixed home AI service, independently of the
  follower's current map. Whole-world restore validates roster, identity,
  deadlines and counters. Pause preserves deadlines and teardown releases owners.

Sogg17256 gains the reviewed82/cause2 and71/cause0 resource profile. His actual
HalfOgre seeds and immutable `NoFlee` flag are checked. Only the three Social C2
markers may accompany that physical seed. Existing native HP/FT formulas supply
life state; enrollment adds no melee damage writer or Native combat actor role.

Movement can emit several centers/offsets for one actor in one AI update.
The spatial journal preserves the full ordered path; object lighting now receives
one final placement per actor. Its `offsetOnly` status is true only if every
operation for that actor was offset-only. This fixes the duplicate-placement
failure found by the actual-follow replay.

### Witnessed scope and outstanding acceptance

The opt-in `authority-source-follower-runtime.test.cts` uses actual Source Sogg
and original dialogue through an authenticated owner connection. It purchases
Charisma, follows the first-meeting recruitment branch, and then witnesses
scheduled warning-marker consumption and voluntary departure. Reaction changes
are explicitly authored test intentions, not a campaign quest walkthrough.
It checks timer/departure committed undo, pause, malformed timer images, stale
reply rejection, all54 checkpoint sections and fresh-server continuation.
A separate actual public floor move witnesses Follow acquisition, deferred
markers during its real main goal and active-goal checkpoint restore.

The private focused fixture refreshes the2399 compiled scripts from current
editable TS, selects an authored inn spawn near Sogg, deselects the paired Native
combat/attack/motion declarations, and disables the unrelated compatibility
heartbeats1330/1338. Original actors, attachments, Source suppliers and historical
worlds are preserved. This is the modern Source PC profile; it is not Native PC
movement/dialogue or full-world acceptance.

Full-world diagnostics remain open: historical compiled scripts still use the
old loop API; refreshing them exposed a heap-cap failure around Heartbeat1330's
nearby-query path. Its precise memory cause is not isolated. A long Native PC
approach exceeded the unchanged300-second replay budget. Native dialogue currently
requires its declared defender tuple and rejects Sogg. Earlier oversized-step
and unfinished-movement assertion diagnostics are retained separately from the
passing bounded follower checks. No heap cap was raised. Wine, visual, audio and
performance qualification are not established by these headless replays.

## Evidence and limits (2026-11-17)

Fresh bounded Ghidra exports cover `004ADB50`, `004AD950`, `004AC380`,
`0045DFC0`, `00414290` and `00418780`. Full raw function bodies match the
protected original `Arcanum.exe` (SHA256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`).
Extraction uses an independent copy of the analysis project; original project,
executable and retail data remain unchanged. Private receipts are under
`local-data/research/2026-11-17-follower-loyalty/` and
`local-data/test-results/2026-11-17-follower-loyalty-*`.

Kernel tests cover thresholds, direction, precedence, bypass read order,
unsigned flag preservation, signed arithmetic and invalid observed values.
Owned authority tests cover shared pending state, later re-arming, isolation,
foreign/expired drafts, changed membership and rollback.

The opt-in `authority-source-follower-leader.test.cts` loads the actual Sogg
instance, purchases Charisma normally and joins through normal admission.
Actual quest1000/+50 and quest1002/−400 rewards mark both alignment directions;
an explicitly authored −10 reaction intention leaves reaction33, above the
departure threshold15 and within warning35, and marks the reaction check. The real
Source adapter returns warning3, clears all three markers, preserves the
leader and separate `CheckLeader`, and restores all54 checkpoint sections
after committed undo and a late fault. A fresh server repeats the primitive
from the saved marked state; same-server restore, pause, one resumed async
simulation frame and teardown are checked. No actor, AI packet, original quest
definition or position is replaced. These are trusted host intentions, not
original quest dialogue, automatic AI, Wine, renderer or audio acceptance.

The subsequent opt-in `authority-source-follower-noncombat.test.cts` starts
from actual reaction33 and verifies that following remains permitted. A
further authored −20 adjustment makes reaction13, and actual ignored-capacity
admission refuses with identity3. Voluntary departure removes the direct
leader and AI binding and sets the real instance's Jilted flag, preserving
reaction13 without an additional timeout penalty. Original directional/check
markers survive the departure branch. Source rollback, all54 sections,
same/fresh restore, pause and resumed-frame checks cover these lower services;
the harness supplies no fabricated Follow/main-goal decision. Automatic
event10 integration and visible departure/warning dialogue remain open.
