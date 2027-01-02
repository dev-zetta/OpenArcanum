# Original dialogue and party foundations

This document records the original dialogue/party foundation delivery and its
validation scope. Subsequent work connects the bounded
[live Sogg conversation](ORIGINAL_SOCIAL.md),
[source follower orders](ORIGINAL_FOLLOWERS.md),
[party travel](../TRAVEL.md) and [item lifecycle](../ITEM_LIFECYCLE.md).
The counts and missing integrations in the historical validation section below
describe that earlier foundation. No Wine recruitment parity is claimed.

## Original DLG conversion boundary

`asset-converter/lib/src/scripts/OriginalDialogue.cts` reads seven sequential
brace-delimited fields, including fields spanning physical lines. It preserves
the source entry, declared compatibility profile, SHA-256, raw fields, byte
offset and physical line/column. The returned records are sorted by original
numeric ID and deeply frozen. Conversion never evaluates expressions or effects.

| Field | NPC row, empty IQ                | PC reply, nonzero signed IQ                |
| ----- | -------------------------------- | ------------------------------------------ |
| 1     | Original line ID                 | Original line ID                           |
| 2     | Speech text                      | Reply text or macro                        |
| 3     | Alternate speech for a female PC | Female `0`, Male `1`, or either            |
| 4     | Empty                            | Positive minimum IQ or negative maximum IQ |
| 5     | Speech metadata                  | Condition expression                       |
| 6     | Original signed continuation     | Original signed continuation               |
| 7     | Effect expression                | Effect expression                          |

Positive continuations select a DLG line; zero closes; negative continuations
select the absolute SCR entry line. Effects such as `JO` and `UW` may choose a
different successful continuation, so the parser retains both independently.
NPC speech metadata is not a PC condition. The existing `indexDialogue` remains
a dependency index; it must not be used as an execution AST.

The parser intentionally requires complete decimal integers and rejects
duplicates, malformed fields, invalid genders, oversized fields and incomplete
records. Native `atoi` sometimes accepts numeric prefixes from malformed files;
this stricter import boundary does not claim that compatibility. In the supplied
archive, **701 of 709 files / 53,789 rows** pass the strict parser. Eight files
produce explicit diagnostics. Both supplied Sogg profiles pass with 185 rows.
No rejected file is silently repaired or omitted from an import result.

The local ZIP and reference DAT contain gameplay-relevant Sogg differences:
the DAT's no-wine replies continue to waiting-for-wine speech, while the ZIP's
continue to drinking speech. They also differ in one IQ threshold and text.
Imports must declare their profile and expose changes as reviewable candidates;
the parser does not choose a preferred version or overwrite editable scripts.
The server now has a bounded execution core for the original Sogg expression
subset. Readable TypeScript dialogue conversion and live host integration remain
subsequent work.

## Dialogue execution core

`server/dialogue/OriginalDialogueSyntax.ts` compiles a structural reader document
to a deeply frozen, data-only AST. `OriginalDialogueRuntime.ts` selects responses
and prepares session transitions. Neither module evaluates JavaScript strings,
loads retail files or supplies convenient world-state defaults. Diagnostics
retain the source profile/hash, original record ID, row brace position, field
index and expression offset; the reader does not supply individual field spans.

The supported conditions are CH, RE, LF, ME, IN, NI, RA, PA, WA and IA. Selection
uses signed intelligence bounds, gender, comma-separated AND conditions and
numeric source order, stopping after five accepted replies or the next NPC row.
LF reads the live Dialog attachment's 32-bit flags; original NAME IDs remain
distinct from prototype IDs. Inventory/follower, reaction, met-memory and area
facts must be supplied explicitly by a reviewed authoritative host.

Effects become named requests: reaction adjustment, attachment flags, join,
wait, dismiss, unwait, following distance, combat, floating speech and NPC sheet.
G/E/K/B remain typed host text/action requests. The core does not invent greeting
text, admission results, barter, combat, wine consumption or a character-sheet
capability. Unknown tokens, unsupported argument/control forms and unverified
generated replies produce located errors. Structural token coverage is separate
from host capability coverage and witnessed gameplay.

NPC entry effects are staged once per visit, before the host supplies facts for
the response scan. Refreshing an issued page cannot rerun them. Session
generation/visit counters and selected source IDs bind each pending response;
the host must compare these against its current private session. These counters
are deterministic replay guards, not network credentials. JO/UW success uses its
explicit success line. Refusal retains the ordinary continuation behind a
host-generated acknowledgement and does not manufacture membership success.
Floating speech, NPC sheet and barter require their declared host handoffs.

`ScriptEngine.prepareDraft()` supplies the atomic script side of that adapter:
LF writes and negative SCR continuations share the current attachment/candidate,
and reversible reaction/party/session participants can join the commit. The
opening SCR's `prepareDialogues` hook receives the same active draft so NPC entry
effects need no recursive transaction. Private publication occurs after commit;
delivery faults cannot roll back or replay a consumed choice. See the
[host transaction contract](../SCRIPTING.md#host-driven-dialogue-transactions).

The foundation checks compiled all 185 rows in each supplied Sogg profile and all 41
override rows without copying retail text into public tests. A separate actual
SCR1644 witness confirmed pending slot9 LF31 selects entry217 and that the then
unsupported wine-destruction continuation rejected earlier staged state. These
are headless controlled-input checks. Original Talk UI, complete reaction/met
services, generated text, live recruitment, dynamic follower AI and party
travel/save integration remain unfinished.

The combined regression suite passes 1,255 Node tests, including 16 owned
dialogue-core cases and 12 shared-draft cases. Strict TS7 checks cover 601
authored source/declaration files; production builds compile 2,399 original
SCR modules and six owned modules. UI validation passes 114 cases / 985
assertions. These checks validate the declared core and existing gameplay,
not a live original conversation. Native original temple travel/save-load,
owned travel and character creation regressions also pass without application
errors or failed asset requests; fresh-host original ownership restoration
passes separately.

## Reaction and meeting-memory boundary

Read-only checks of 41 supplied-executable functions and four tables establish
the next service's contract. Reaction reads combine stored NPC reaction with
the PC's effective beauty/race term, reputation and PC reaction effects, after
the hostility check and before the mind-control floor. The supplied executable
applies those effects to the PC; the supplemental community source currently
passes the NPC at that call. An original base reaction of 50 is insufficient as
a runtime result. For the explicitly checked unchanged Human PC16086/Sogg
profile, Beauty8 contributes -7 and the race term is zero, producing 43. New
effects, reputation, hostility, fate or controller state require actual service
support rather than missing-field defaults.

Meeting memory uses ten parallel slots: slot0 is the current interlocutor and
slots1..9 are persistent memories. Beginning dialogue preserves first-meeting
checks; closing attempts to retain the PC and its stored reaction. Full memory
evicts only a strictly weaker deviation from 50, with stable index tie-breaking;
it does not use LRU or timestamps. Null identity slots may legitimately retain
old reaction/time values. The verified timestamp stores a second within the
original clock's minute, and the verified retention routines implement no
cooldown or decay. These findings are source evidence for the next world-owned
reaction/met ledger, not a claim that live conversations already use it.

## SCR dialogue hooks

The server ScriptEngine now supports `objFollowingPc`, `objJilted` and staged
`dialog` requests when the host supplies the corresponding services. The SDK
also exposes `game.leaderId`, `game.isJilted` and `game.startDialogue`.

- Immediate leader handles remain separate from active party membership. A
  waiting NPC retains its leader, and NPC-led follower chains retain their IDs.
- `objFollowingPc` compares immediate handles, including original null/null
  equality. `objJilted` uses the shared nonempty every/any selector rules and
  counts only NPCs.
- Requests carry DLG identity and entry separately from SCR source row,
  attachment slot, NPC and PC identities. Non-PC triggerers do not open dialogue.
- Host preparation stages a reversible session change. Script state, attachment
  headers, object Off changes, travel and session changes share the commit and
  rollback boundary. Private events must be published only after commit.
- Missing services and unsupported speaker types fault explicitly. Two openings
  in one transaction are rejected; transient conversation sessions are not
  written into script checkpoints.

`AuthorityScripts.prepareDialog` invokes the current object/event attachment at
original Dialog slot `9`, preserving its saved flags, counters and removal.
These capabilities are opt-in host APIs; AuthorityServer does not yet install
an original conversation service.

## Mutable party ledger

`PartyMembership.ts` is a world-owned pure authority kernel. It preserves ordered
reciprocal follower arrays and each registered NPC's immediate leader, following
or waiting state, forced flag, jilted flag and optional game-time wait deadline.
Accepted snapshots are immutable. Prepared changes are stale-checked and can be
rolled back; strict restore rejects duplicate, dangling, cyclic and inconsistent
relationships. NPC objects and their inventory are never recreated by this kernel.

Admission takes explicit trusted reaction, alignment, level, training, capacity
and mind-control facts. It preserves the executable's return codes and order:
mind control; Master bypass to capacity; competing leader; forced follower;
reaction; alignment; level; ordinary capacity. Reaction equal to its threshold
rejects. Alignment equal to its tolerance is allowed. NPC level equal to the PC
level plus its packet offset rejects. Expert/Master adds one follower slot;
Master still respects ordinary capacity. Unresolved mind control checks for a
PC ancestor through the existing NPC leader chain.

Waiting removes active membership and frees ordinary capacity while retaining
the leader. Unwaiting rechecks admission. Forced followers do not count toward
ordinary capacity. Sogg's verified wait index `2` means two game hours; any
Persuasion training advances that to one game day. Extraordinary Charisma or
mind control prevents the timeout. Due waits have deterministic ordering;
timeout produces a staged reaction adjustment and jilted state. Scheduler,
reaction, AI, entity placement and checkpoint integration remain necessary.

## Sparse original regions

Large converted maps can declare a bounded rectangle without changing their
identity, full dimensions, sector paths or absolute tile coordinates:

```json
{
  "width": 2000,
  "height": 2000,
  "startLocation": [84191, 90238],
  "loadedSectorRegion": { "x": 1315, "y": 1409, "width": 1, "height": 1 }
}
```

The rectangle and start location use runtime axes. Original X/Y are reversed
once at the conversion boundary. The example gives coordinate metadata only;
it does not assert that its start tile is walkable in a particular source profile.

Client and server eager loading enumerate the declaration. A world may load at
most 4,096 declared sectors; pathfinding rejects queries requiring more than
262,144 local grid cells before allocation. SectorGrid stores absolute sectors
through local grid offsets. Tiles outside the region stay unavailable even if
a stale sector is cached. Direct loads and landings outside the region reject,
and a missing declared sector remains an error. Region metadata is included in
the existing content identity. This is finite region support, not dynamic world
streaming or complete outdoor-map coverage.

## Evidence and next acceptance

Private local research checks 22 supplied-executable function exports and 34
fixed instruction witnesses across recruitment, dialogue and leader traversal.
It also checks original MOB/PRO/SEC attachments and records ZIP/DAT differences.
This separates static original evidence from automated owned fixtures.

Final validation passes **1,152 Node tests**, strict TS7 checks for 581 authored
source/declaration files, production builds, 2,399 compiled original SCR modules
and six owned modules. Native creation (66 click/type inputs), owned travel (56)
and actual original Bates stairs pass without runtime errors or failed requests.
Observer privacy, fresh-host character restoration and process cleanup pass;
screenshots retain readable inventory and the settled original map. These native
regressions exercise existing gameplay, not the unfinished Sogg conversation.

The next playable acceptance must use actual Sogg and armor identities, original
Shrouded Hills geometry and temple exits: CH8 refusal versus CH9 recruitment,
capacity refusal, dismissal/rejoin, Follow across the temple transition, Wait
remaining on its actual map, and fresh-host checkpoint restoration. It still
needs readable dialogue source conversion, private server conversation sessions,
reaction facts, mutable AI ownership, transactional follower placement and party
save integration. Original dialogue macros and campaign-wide expression/effect
coverage remain subsequent work.

## SCR floating-speech boundary

The [Lukan persuasion witness](ORIGINAL_SOCIAL.md#dialogue-registration-and-the-lukan-persuasion-route)
covers the original reward conversation. After local flag8 is set, another Talk
reaches SCR1041 row15: `floatLine(400, attachee)`, followed by SkipDefault.
SCR action23 and the DLG expression `FL` remain separate execution paths.

Seven foundation copied-project native batches retain the exact caller,
helpers, callback registrations and immediate speech suppliers:

| Batch                            | Original entry points                                                                          |
| -------------------------------- | ---------------------------------------------------------------------------------------------- |
| FloatLine                        | `0044B1F0`                                                                                     |
| Filename/resource/scalar helpers | `004CEE60`, `00412E10`, `0044BA70`, `00412F40`                                                 |
| Callback setters and DLG lookup  | `004446E0`, `00444990`, `0045FD40`, `004CEDC0`, `00416AB0`                                     |
| Speech callback                  | `00568430`                                                                                     |
| Speech and Talk callbacks        | `00568540`, `0057CC70`                                                                         |
| Immediate speech suppliers       | `004D62B0`, `004D5FE0`, `004D6160`, `005688D0`, `00423300`, `00433440`                         |
| Text-bubble core                 | `004D5B80`, `004D67F0`, `004D6350`, `004D63B0`, `004D6410`, `004D5EB0`, `004D5F10`, `004D6210` |

The private reports are under
`local-data/research/lukan-encounter-2026-10-21/` in the corresponding
`script-float-line-targeted-analysis-attempt1`, `script-float-helpers-attempt1`,
`script-callback-setters-attempt1`, `script-speech-callback-attempt1`,
`script-speech-talk-callbacks-attempt1` and
`float400-immediate-suppliers-attempt1` and `text-bubble-core-attempt2`
directories. The first text-bubble attempt refused two missing definitions;
the second used bounded clone-only analysis for those authenticated entries.
Original executable and
project guards remained unchanged. The FloatLine body is 401 bytes/122
instructions; its stack-probe-degraded C is not an argument-signature proof.
The caller ledger is assembly-led. It takes the first ordered eligible PC,
resolves the line and selected targets, then calls the presentation bridge.
Native `005688D0` returns immediately for speech ID−1, with no audio call.
The speech path may also use `00433440` to enqueue turning goal `0x35`;
that queue behavior is a required capability, not an instant-facing shortcut.
The text-bubble core uses tile LOCATION and object offsets for placement,
including viewport-dependent alternatives. A sprite-head anchor would not
reproduce it. Text duration comes from the original setting; the current finite
client profile starts with the reviewed default of six seconds.

The installed SDK now exposes optional synchronous
`ScriptHost.floatingSpeech.floatLine(request)`. It receives the actual script
identity, invocation/source snapshots, draft and scoped lazy line/target
resolvers. Only `actions.floatLine` accepts optional `() => operand` arguments;
ordinary JavaScript arguments remain eager. Scalar NULL and target order are
preserved. Compound selectors13/14 explicitly refuse until their nullable
appended handle can be represented. Missing services, invalid/async results,
host faults and retained resolver use inside an active invocation poison the
transaction; staged effects use the existing rollback/publication boundary.
See [the SDK boundary](../SCRIPTING.md#floating-speech-host-boundary).

Native `0057CC70` invokes SCR slot9 before any external encounter begin;
only return 1 enters follower/default Talk routing. The service now permits
SkipDefault with no Dialog request as a closed interaction without reaction
begin/close or met-memory changes. Actual Dialog requests begin the encounter
in the Engine's pre-existing deferred preparation phase after the hook. That
phase is the SDK transaction model, not native inline Dialog4 timing parity.
Unimplemented RunDefault routing explicitly refuses, active pages require
explicit close, and negative DLG continuation close/reopen behavior is retained.

The earlier [foundation receipt](../local-data/test-results/2026-10-21-script-talk-foundations/attempt1/verification.json)
records **356 cases in 37 fresh processes**, a TS7 build of 1,471 authored
files, 2,399 converted retail scripts and 12 owned scripts, and the Source
Lukan socket witness at Engine `125275cf` / rules76. That Source run covered
natural persuasion rewards, unsupported RunTo rollback, ownership/stale-request
fences and same/fresh-host idle save/load. It predates the following floating
speech components and does not certify them or a displayed Float400.

The bounded `firstPcAround` helper selects type15 before any result cap,
preserving sector/Find order and native eligibility under the explicit fixed
1280×900 authority-window policy. It retains allocation, draft pose/Off,
pending-world and loaded-coverage fences; it does not substitute the controlled
PC for the first eligible result.

The installed [numeric model](../@openarcanum/agate/src/shared/scripting/OriginalTextBubble.ts)
keeps eight slots, native replacement and strict expiry, duration changes,
ordered invalidation/flag intentions and LOCATION+OFFSET placement. The client
preserves native clear → show → duration composition. The
[font buffer owner](../@openarcanum/agate/src/client/ClientOriginalTextBubbleFont.ts)
uses the installed font229 raw indexed ART through the canonical decoder. Its
ASCII/RGBA8 profile reproduces flags0x98 wrapping, centering, advances, shadow
and final red-color-key conversion into real 200×200 upload buffers. The
[PIXI copy layer](../@openarcanum/agate/src/client/ClientOriginalTextBubbleSprites.ts)
clips only the source buffer and translates its screen-space destination;
measured/model rectangles can remain 201 pixels wide. Cropped views are owned,
source buffers are borrowed, and no CSS font or sprite-head anchor is used.

The [Source host](../@openarcanum/agate/src/server/authority/AuthorityOriginalFloatingSpeech.ts)
retains genuine Scripts/Nearby/References/Social/content/Ground owners and
publishes staged immutable lines only after the Script transaction commits.
The finite profile admits literal NPC text with no effects, no audio and only
printable ASCII plus LF. Empty or unsupported text/content refuses before
staging. Its [facing adapter](../@openarcanum/agate/src/server/authority/AuthorityOriginalSpeechFacing.ts)
now uses the world's [actor-animation registry](../@openarcanum/agate/src/server/authority/AuthorityOriginalActorAnimation.ts)
for Lukan's native priority-2 goal `0x35` (decimal 53). Native `00568540` skips
its facing prelude when the actor already has a root goal whose header word
at +8 is zero; otherwise it interrupts at priority 3 and calls `00433440`.
The [queued-turn request](../@openarcanum/agate/src/server/authority/OriginalQueuedRun.ts)
preserves the NULL/equal-facing, actor-admission, combat-owner, root-header and
priority gates before acquiring a fresh slot. The reviewed `0045D790` and
`0045D800` gates retain current life/fatigue and actor flag requirements.
The caller ignores the turn-request return and publishes speech immediately.
Subsequent animation-clock events turn one octant at a time; there is no instant
rotation or wait-for-turn presentation shortcut. The selected word owner,
Standing ART, allocation, Source Inputs, AI/Casting/Pool exclusions and common
rollback boundary remain required. SCR23 and DLG `FL` remain separate
capabilities; this does not enable general NPC goal or RunTo scheduling.

The [Source input owner's native-turn query](../@openarcanum/agate/src/server/authority/AuthorityOriginalNpcMotionInputs.ts)
reads current life, HP and fatigue while retaining fresh allocation/world
bindings, canonical Source DATA, semantic flags, Resource profile/revision and
draft Off checks before and after provider calls. Its ordinary reservation
and nonreentrancy gates remain in force. The query computes no carried weight,
speed, capacity or encumbrance and grants no inventory or movement permission.
The full movement reader retains reciprocal Ownership and carrying validation.
Each turn query reads current facts; it caches no validation verdict.

The [107-case receipt](../local-data/test-results/2026-10-21-original-floating-speech/attempt1/verification.json)
is historical evidence for the earlier inert modules and explicit private
SDK-host injection. It records eight fresh test processes, including the real
Source literal400/gender/lineage/publication/late-undo witness, plus a complete
TS7 build of 1,479 authored files, 2,399 retail scripts and 12 owned scripts.
It did not activate the normal Server/transport/client path described below.

Activation now comes from optional `rules/OriginalFloatingSpeech.json`, with
version1, profile `source-lukan-literal-bubbles-v1` and a font descriptor
`{path,sha256,byteLength}`. The declared raw ART must be the reviewed 21,122-byte
font229 (`fc88f695a07daf048888fd9101751c473a9af33dbe5115a0a68627c38f930fd8`);
the staged path is `Original/Fonts/229/Flare12Font.art`. Server checks the actual
bytes and includes the declaration identity in content compatibility. This
profile requires the current Source Travel registry and reviewed controlled-PC
motion owner. Existing PC-motion map-activation/travel refusal remains. With
no declaration the SDK host remains absent; with one, genuine Source owners
are constructed after startup publication, without a private fixture injection.

Protocol 19 adds snapshot `originalFloatingSpeech` state (font descriptor,
fresh sessionId and reached public actor projections) and the dedicated
`authority:original-floating-speech` batch. Lines carry the published revision,
script/map epochs and stable allocation-derived actor identity. Server sends
the current snapshot first and delivers the batch only to that snapshot's
delivered sockets; it does not use the HUD channel. Lines are ephemeral and
never enter checkpoint schema55. The declared animation registry persists
its separate authoritative turn state; successful restore starts a fresh session
and discards old presentation lines; map/session reset and stop retire presentation.
Legitimate Off/retired actor projections and pending lines are pruned, while
Source-owner/content/structural faults still refuse.

The [client controller](../@openarcanum/agate/src/client/ClientOriginalFloatingSpeech.ts)
is attached through the actual ClientEngine/PixiRenderer path. It retains the
current world/map/session, joins a unique full Source path to a genuine Manager
allocation lease, and refuses removed, pooled or ambiguous actor bindings.
The actual declared ART is loaded through AssetLoader with exact hash checks.
Eight owned bitmap buffers and cropped views render under the screen-space
stage. LOCATION+OFFSET anchors pass through the actual map transform; the
explicit `screen-pixel-fixed` policy moves anchors with uniform positive camera
zoom while keeping bitmap pixels unscaled. Async map/font replacement retains
only matching incoming-session events and disposes superseded resources.

A full Source client launch exposed a shared Sprite load race: an initial load
could finish after a newer pose load superseded it, leaving Scene attachment
with no ready artwork. [Sprite readiness](../@openarcanum/agate/src/client/Sprite.ts)
now follows the latest versioned load before
[Scene](../@openarcanum/agate/src/client/Scene.ts) reads its type or attaches it.
NPC pose updates await the initial load and then consume the latest pose;
current-load failure rejects all waiters even when older pixels remain cached.
Five [owned Scene/Sprite regressions](../@openarcanum/agate/tests/sprite-scene-readiness.test.cts)
cover shared loading, replacement ordering, queued NPC poses, failure and
allocation/map retirement. These checks supplement the activation verification
below.

Native rendering diagnostics also found unnecessary GPU submissions for floor
art and light masks outside the viewport. The client now culls only original
ground Tile sprites with its known geometry-preserving callback; custom render
hooks, masks and expanded effects keep ordinary drawing. Camera transforms and
artwork bounds are checked each frame, and map retirement restores the prior
culling flags. Picking, object state and depth order remain independent.
LightLayer likewise skips only finite, strictly offscreen mask bounds, retaining
its final ambient-buffer parity. These are rendering optimizations; Source
identity and population checks are unchanged.

The closed [clock2 primary batch](../local-data/research/lukan-encounter-2026-10-21/text-bubble-clock-attempt2/exports/report.json)
retains GameLib402580 → 52DFA0 (`timeGetTime`) → Map40EE20 → text-bubble4D5EB0,
plus main401560/menu541590 loop and pause45B320/45B340 bodies. The presentation
DWORD739E60 is separate from the paused 8× TimeEvent clock. Elapsed52DFC0 is
`min(u32(end-start),0x7fffffff)`; expiry is strictly greater than duration.
The client deliberately uses `floor(performance.now()) >>> 0` at receipt and
every render, including authority pause. Receipt-origin age and network-delay
handling are explicit modern MMO policy, not original arrival/timing parity.

The declared Source4 scene is
`local-data/workshops/source-lukan-talk-attempt4/data`. Its
[optional socket witness](../@openarcanum/agate/tests/authority-source-lukan-floating-speech.test.cts)
uses `OPENARCANUM_SOURCE_LUKAN_FLOATING_SPEECH=1`: natural persuasion rewards
set local flag8, then ordinary Talk branches through SCR1041 entry0 to Float400.
For the actual desktop launch, leave `OPENARCANUM_MODULE` unset, select that
path with `OPENARCANUM_DATA_PATH`, set `OPENARCANUM_DEVELOPMENT_MAP=Arcanum1-024-fixed`
and `OPENARCANUM_SCRIPT_MANIFEST=local-data/workshops/source-lukan-talk-attempt4/data/scripts/arcanum/manifest.json`,
then use `node scripts/with-local-tmp.mts node scripts/launch/electron-launch.cts --source-pc-walk`.
The scene retains the separately authored nearby PC map entry and unchanged
original NPC records; it does not prove arrival from the retail start location.

The earlier [closed activation receipt](../local-data/test-results/2026-10-21-floating-speech-activation/attempt1/verification.json)
used schema54/rules76 and predates queued speech turns. It records **164 focused cases in 13 fresh processes**, a complete TS7 build of
**1,490 authored files, 2,399 retail scripts and 12 owned scripts**, and the
actual Electron/WebGL checks. Owned floor fixtures retain the full framebuffer,
picking, pan/zoom, overhang and fallback behavior while reducing batch submissions
from 29 to 4. Fourteen owned light-mask cases check exact pixels and render-pass
counts, including Dark ordering and viewport tangencies.

That earlier Source4 native-input run completed in 95.961 seconds with no
application errors or failed requests. Its natural reward route saved GF1015,
LF8 and LF11, then the next Talk displayed original Float400 through the real
server, channel, client allocation and Font229 bitmap renderer. A captured
1280×900 PNG contains the visible bubble; the bubble subsequently expired at
6,210 ms while authority remained paused. Startup counted 16,137 floor sprites,
with 15,399 culled and all retaining their visibility/renderability flags.
The supervisor verified all 27,283 staged files, eight protected public save
files, built products and owned-process cleanup. These are finite correctness
checks under software rendering, not a hardware performance measurement or
matched original-game pixel oracle.

Client mods that change floor geometry during rendering should attach their
callback to a common ancestor of that floor artwork. The unknown callback then
keeps ordinary drawing for that branch.

The [queued-turn socket witness](../@openarcanum/agate/tests/authority-source-lukan-speech-turn.test.cts)
uses `OPENARCANUM_SOURCE_LUKAN_SPEECH_TURN=1` on the same declared Source scene.
Its current natural-route check earns the actual persuasion rewards, moves the
PC through the public Move command, and publishes Float400 before the first
queued turn octant. Both sockets check snapshot-before-line delivery and
intermediate/final directions. The Source fault is injected during queued-turn request staging, and explicit
queue undo/retry checks that state before a drain step rotates the word. Kernel
tests separately cover step undo; a Source drain fault after a rotated-word/light
update remains a separate witness.

Current checkpoints require **schema55/rules77**, with **Protocol 19**.
The witness pauses and saves an active goal53, restores it in the same and a
fresh server, then completes its remaining octants through accepted Server clock
ingress. A completed-state fresh restore retains the final direction. Saved
words, frames, targets/deadlines and animation-event accounting restore without Float400
replay or reward regrant. PC movement must still be centered and idle for these
checkpoints. Controlled clock ingress in that authority fixture is separate
from natural-wall-clock native UI observation.

The accepted natural-input UI scenario uses actual canvas movement to force
the three adjacent directions `6 → 5 → 4 → 3` after the immediate Float. It
observes coherent intermediate on-screen turns without replacing the bubble's
bitmap or local receipt timestamp. A coherent main-stage Font229 bubble is
visible during public Pause at the current pose; local expiry then occurs
while the actual world pose and animation clocks remain frozen. After public
Resume, an independent coherent main-stage Sprite draw reaches the final
target with speech inactive and no replay.

This native run closes in 159.443 seconds. The screenshot request age is
5,942 ms; its asynchronous completion read is 6,424 ms. Completion may follow
normal local expiry. The 1280×900 PNG visibly contains the paused text, while
the independent Main-frame observation supplies coherent paused-draw evidence.
The strict expiry check observes 6,576 ms. The observer detaches with no errors,
and the supervisor confirms unchanged staged assets, protected saves, built
products and owned-process cleanup. No renderer errors or failed asset
requests are reported.

The paused pose is already at the target in this UI run
(`pausedIncomplete=false`). That comparison does not inspect the private
active queue. The Source authority witness above supplies active-goal pause
and Save/Load evidence; natural-wall-clock UI observation supplies separate
packet, rendering and presentation-lifetime evidence.

The experimental Source PC-motion policy admits the existing native Healing
Salve Use while centered, idle and already within its verified range. The
[Source compatibility check](../@openarcanum/agate/tests/authority-source-actor-animation-casting-clock.test.cts)
uses the public command: it consumes the real Food item, retains the pending
Salve while Lukan queues a turn, freezes both during pause, applies one Heal and
completes both queues. Consumption and force-removal join the retained genuine
item-lifecycle coordinator. No PC item approach or broader item-use profile is
granted.

The current pump commits Casting due work before draining actor-turn work.
Casting and actor animation retain separate allocation/event stores; sharing
the clock does not establish original global ordering for mixed deadlines or
equal-time events. General NPC goal scheduling and broader mixed-owner behavior
remain separate work.

The current final source set passes **267 distinct focused/socket cases in
21 files**. The 22 fresh test processes execute 275 passes, including eight
repeated focused cases. The strict production build covers **1,495 authored
files, 2,399 retail scripts and 12 owned scripts**; that single build also
provides desktop compilation evidence. Owned GPU checks retain the exact
29-to-4 ground submission comparison, all 14 light-mask cases and the existing
bubble/pixel checks without renderer errors.

The [bounded queued-turn milestone receipt](../local-data/test-results/2026-10-21-queued-actor-turns/attempt1/verification.json)
records the final source set, focused/socket results, build, owned GPU checks
and accepted native-input run. The native scenario uses SwiftShader and bounded
waits; wall-clock Source responsiveness in that software renderer is neither
an original-game timing oracle nor a performance result. The earlier rendered
Source4 receipt remains historical. Audio, broader text/effect/macro/PC-speaker profiles,
DLG `FL` and active heartbeat/death combat remain unimplemented or separately
gated. The opt-in [Source SCR74 departure host](ORIGINAL_NPC_QUEUED_MOVEMENT.md#opt-in-source-scr74-host)
passes the natural public dialogue229 departure through unchanged 1041, the full
24-tile route, late rollback/retry and completed same/fresh Save/Load. A separate
real scheduled-SCR probe passes candidate-clock ordering and finite host
refusals. The [scripted-run receipt](../local-data/test-results/2026-10-23-source-scripted-run/attempt1/verification.json)
records 372 cases across 28 files and the complete production build. This uses a
Source variant without the owned Float declaration; combining the two NPC word
writers remains unsupported. No matched original pixel oracle, real-time
responsiveness or complete Lukan encounter is claimed here.

## Shared original turn requests, 2026-11-17

PC dialogue facing and ordinary queued NPC turns now use the same pure
[433440 request kernel](../@openarcanum/agate/src/server/authority/OriginalTurnRequest.ts).
It preserves the supplied original executable sequence: current rotation, active
actor admission, combat actor identity if reached, main-goal query, goal53
initialization, a second main-goal query and registration. The second query
captures the original scratch result; a changed result still reaches
registration with the initialized direction. No current ART or direction is
written by this request. Each genuine PC/NPC owner retains its own DATA,
allocation, event scheduling, rotation callbacks and transaction.

Constructor refusal returns native1. Failed registration returns native0.
The PC path previously returned1 for both, and omitted the second query. The
shared kernel fixes those discrepancies. NPC registration and event scheduling
remain distinct: a failed schedule can retain a registered candidate without
a due event. Kernel diagnostics are separate from these native return values.
Synchronous-provider and completed-guard checks reject asynchronous callbacks,
guard replay, replaced results, swallowed faults and deferred guard invocations.

The retained private Ghidra exports are
`local-data/research/2026-11-13-native-pc-dialogue-turn/attempt1/exports/00433440.c`
and the corresponding assembly/raw bytes. The original-data PC witness checks
a queued request without a pose write, real goal53 rotation, cancellation and
step undo, late transaction faults, pause and production-clock completion. Its
checkpoint comparisons cover all54 current state sections except `savedAt`.
Capacity refusal is verified through the owned request kernel; the original-data
scene does not deliberately exhaust the real animation registry.

Rules197 identifies this execution change. Protocol49 and checkpoint schema89
remain unchanged. Broader Source dialogue still requires genuine independent
multi-NPC inputs and lifecycle owners. The existing Native input-pair guard
remains enforced; this work does not restore public Talk in older dialogue-only
Lukan stages or qualify rendered conversations, voiced audio or Wine parity.

## Shared Source actor inputs, 2026-11-17

`readOriginalSourceActorState` supplies detached dialogue/AI facts for every
explicitly admitted Source Resource profile: PC16086 and NPC17106, 17262,
17139, 17208, 17190, 17092 and 17256. It joins the actual canonical HP/fatigue
reading to current object flags, Script Off, native location and current
critter/spell words. This does not automatically register additional actors or
grant spell, combat, movement or dialogue execution permission.

The defining Resource owner now exposes an authenticated physical-word read.
Its captured PRO/MOB/effect/allocation recipe authenticates the real actor;
passive DATA checks reject replaced getters before consuming flag storage.
The converter combines CRITTER_FLAGS and CRITTER_FLAGS2 names in one FlagSet.
The read restores the original words: Sogg retains NoFlee in C1, while
CheckReactionBad, CheckAlignGood and CheckAlignBad occupy their separate C2
bits. The other admitted physical profiles retain their verified zero words.
Unknown physical changes refuse explicitly. No missing field becomes zero.

A registered Native World remains responsible for its current simulation
words; an expired binding cannot fall back to physical defaults. Unbound
reads use the authenticated physical words, including committed Social
markers. These are physical inputs; a future independent dialogue owner must
also join its reached pending Social/AI operations to the current transaction.
The common state reader derives sleeping from the current native Sleeping
bit rather than declaring every bound actor awake. This adds no sleep writer.

Follower facing now consumes this shared input instead of rebuilding flags in
its own reader. The current Native dialogue lifecycle also uses the shared
facts. Its existing actual Native input-pair guard remains in place; ordinary
multi-NPC Source Talk still needs independent admission, interruption, combat
exit, hostility, facing and persistence owners. The selected spell-state
reader retains its existing PC/Gnome execution-profile restriction.

Owned Source fixtures exercise all seven NPC families, C2 marker combinations,
canonical life, pooled reuse, disposal, method shadows, replaced getters and
caught-fault RNG rollback. Actual Sogg runtime checks compare these facts with
the genuine Social ledger before and after warnings and checkpoint restoration.
Rules198 identifies this change; schema89 and protocol49 remain unchanged.
These checks do not establish rendered dialogue, voiced audio or Wine parity.

## Independent Source NPC admission, 2026-11-17

`prepareAuthoritySourceDialogueNpcAdmission` executes original4AD800 for a
genuine current-map Source NPC and the controlled PC without requiring a
combat defender. The real Server/World/Script/Resource/Reference/Social tuple
authenticates the operation. Input scopes close synchronously; copied roles,
foreign allocations, async bodies and escaped readers cannot supply an owner.
Server and World input identities remain checked through transaction commit.

The operation preserves the original admission kernel and its native reason
codes. Current NPC_FLAGS comes from the actual pending Social ledger, not the
initial PRO/MOB value. Spell58 absence uses the real casting/run bank. Current
interlocutor reads include changes staged in this draft. The actual common
scheduler supplies goal slots; priority2/secondary0/forced0 interruption can
clean up an enrolled Source goal53 through its genuine actor-animation owner.
It does not replace a pose or infer permission from a copied handle.

An empty common registry does not establish that a hybrid Follow goal is absent.
A pending SO request already owns a main request before its first due frame,
even while the older active-only observation remains false. A new authenticated
activity read distinguishes that state. Reached hybrid movement or other
unimplemented goal cleanup still faults explicitly and rolls back the draft;
neither pending nor active movement is silently discarded. The actual Native
defender retains its existing defining input and cleanup path.

The Native dialogue lifecycle now calls this entry point while retaining its
existing complete-lifecycle input-pair guard. This delivery implements NPC
admission and supported interruption, not full public Source Talk. Independent
PC interruption/facing/persistence, broader NPC cleanup and the remaining
hostility/presentation lifecycle still need their actual owners. In particular,
the old dialogue-only Lukan stage is not declared playable by this change.

The opt-in source follower replay has an `admission` mode. It admits actual
Sogg and the second Source NPC in the same world without a Native combat pair,
interrupts a genuinely queued turn, verifies committed undo and a late fault
against all54 checkpoint sections, and rejects actual pending Spread Out work
without losing its saved RNG or goal. That refusal survives checkpoint restore.
It opens no conversation page. Owned activity tests verify receipt/owner
authenticity and stale observations. Rules199 identifies this change; schema89
and protocol49 are unchanged. Rendered dialogue, voiced audio, original Wine
comparison, full default NPC AI and campaign coverage remain separate gates.

The resource client now accepts the already-declared Sogg82+71 profile. The
real conversation replay exposed its missing client allowlist entry before
joining; the transport regression retains public-roster, detached-data and
profile-timeline validation. Older hybrid-AI integration fixtures now send the
current protocol and check schema89/current rules rather than obsolete values.

## Independent Source player interruption and turning, 2026-11-17

The Source player now has dialogue interruption and goal53 request owners
independent of a Native combat pair. The actual Server/World tuple, controlled
PC motion/content, real current-map speaker and current Script draft remain
mandatory. Original424070(3,0,1),441B20 and433440 use their existing verified
kernels. The Native entry points retain their original role checks and share
the actual player execution; no synthetic defender or input pair is created.

Facing queues the real common scheduler goal and rotates through the retained
PC motion/current-AID writer on production events. It never writes a target
pose immediately. Standing body, artwork and direction remain owned by that
writer. The standalone path requires centered idle locomotion; interruption
of the older standalone walking service still needs its actual cleanup owner.
Unimplemented animation lanes continue to fault rather than lose work. These
actor operations do not open a conversation or replace the remaining567460
opening, hostility, concealment and presentation lifecycle.

An active standalone turn uses version2 of the existing coordinated PC motion
payload, alongside the original common scheduler checkpoint. Idle payloads
retain version1. The parser retains canonical goal53 initialization, direction,
self, state, notification bytes, physical timing and exactly one due event.
Only complete event boundaries are saved. The real outer Source restore
generation authenticates the controlled PC and candidate Reference allocation;
its child reconstructs runtime pins and joins the actual restored common cell.
Apply, undo, publication and quiescent registry renewal retain the genuine
allocation leases. Numeric saved handles never select an actor factory.

Rules200 identifies this behavior; outer schema89 and protocol49 remain
unchanged. Older rules/content identities are rejected as usual. The opt-in
`pc-dialogue` replay checks actual queued turns with no Native combat image,
full-state rollback, cancellation, pause, same-world and fresh-process restore,
mid-turn restoration and event-driven completion. Its hostile images check
direction, identity, notification and scheduler disagreements. This remains
headless execution evidence, not rendered dialogue, speech audio, Wine parity
or full independent public Source Talk.

## Independent Source conversation lifecycle, 2026-11-17

Original Talk and scripted Dialog9 can now open an independent Source
conversation through the actual Server/World, controlled PC, canonical NPC,
Social ledger and authenticated connection. A combat participant is no longer
required for this route. The Native route retains its real Native bindings and
combat-exit owner; both routes share the original hostility kernel and real
player execution rather than constructing a substitute defender.

The Source lifecycle preserves the original order: player liveness and NPC
admission, reaction encounter, hostility decision, prepared DLG, player
interruption/facing, concealment checks and speaker speech/facing. Reached
NPC_FLAGS and interlocutors come from the current Social draft; canonical
resources and words come from the actual Resource owner. The Source AI packet
and prototype come from its authenticated immutable catalog. WillKos22 invokes
the real current attachment in the same transaction. Unimplemented allegiance,
perception, refusal speech, concealment removal and voiced audio still fault
explicitly. A Source PC in combat or the older standalone walking service
requires its defining exit/cleanup owner.

Speaker turning requires a genuine independent ART/pose enrollment. It uses
the existing actor-animation owner and the actual follower or Source motion
reader/writer, including the original dead/main-goal short circuits. Unknown
actors never receive a fabricated pose writer. Main Follow work still needs
its supported interruption owner. This is not complete campaign dialogue
coverage or permission to run additional spells, combat or AI operations.

The opt-in `authority-source-conversation` witness uses original Sogg1644 and
the original recruitment DLG, real owner/observer sockets, public Use/Talk
and the client ConversationSession with a presentation adapter. Actual queued
turns establish a nontrivial starting orientation. Opening queues both player
and NPC facing; original choices recruit Sogg after production frames, while
private pages stay off observer snapshots and stale replies fail. A committed
original Dialog9 also reaches the real private client event and UI session;
restoration rewinds that encounter before the public recruitment sequence.
Committed
undo, an injected late opening fault, expired-owner refusal, an NPC missing its
pose owner and post-recruitment restore compare all54 saved state sections.
No Native combat image is supplied. Rendered desktop conversations, voiced
audio, original Wine comparison and broader stage/campaign qualification
remain separate gates. Rules201 pins this change; schema89/protocol49 remain.

## Follower conversation interruption, 2026-11-17

Original Source conversation admission now stages cleanup of the actual hybrid
Follow owner, including pending Spread Out requests and moving children. It
authenticates the runtime, actor allocation and current AI activity; a copied
receipt cannot authorize cleanup. Patrol, combat, pending-door and fault states
still require their defining owners. No native common slot is fabricated for
the modern hybrid Follow implementation. Original4AD800 still requests
priority2/secondary0/forced0 before the remaining physical goal checks.

The reviewed Follow header has priority2 and header8 zero. Movement cleanup
430F20 restores Stand/frame0 without changing the physical offset. The hybrid
cleanup therefore discards its accepted request/path/child but retains the
last committed position, offset and facing. Subsequent goal53 facing uses the
actual queued-turn owner at that offset; it does not snap the NPC to tile
center. AI remains the follower pose writer. Saved active turns must agree
with the genuine validated AI word and placement candidate.

Cleanup, queued facing and any same-draft Party transition are folded into one
final AI replacement. Preparing a conversation does not mutate a live brain.
Failure or committed undo restores the original pending/moving work together
with the rest of the transaction. Original Social flags and loyalty timers
remain under their existing owners.

The opt-in Source conversation replay additionally exercises pending Spread
Out and real moving Sogg frames, public Talk, actual queued facing, same-draft
Wait/Party composition, stale/copied/foreign cleanup receipts, rollback and
active-turn save/restore. A fresh-process replay loads the off-center turn and
checks its continued result against the original host. Private reports retain the original physical offsets
and compare all54 checkpoint sections. Rendered/Wine fidelity, complete native
Follow scheduling, pending portal cleanup and full campaign AI remain open.
Rules202 identifies the change; schema89, AI7 and protocol49 retain formats.

## Dialogue at a waiting door, 2026-11-17

Source dialogue can now interrupt a genuine hybrid Follow child waiting to
open a door. The actual AI owner verifies the retained path/selection/action
and stages cancellation in the existing unified AI candidate. It does not
invoke the door’s Unlock/Use or opening effects. Other navigation/combat
tasks remain outside this adapter. Once the synchronous opening action has
begun, its private scope refuses this waiting-task shortcut; current-action
interruption still needs its defining owner.

The original-data witness uses Sogg, the unchanged original inn door and
original packet31 permission. Normal Follow reaches and traverses the door;
original Sogg1644 dialogue cancels a restored waiting task and keeps the door
closed. Waiting and cancelled checkpoints, committed undo and a late fault
compare all54 saved-state sections. See [follower evidence](ORIGINAL_FOLLOWERS.md#waiting-door-dialogue-and-recurrence-2026-11-17).

## Player walking interruption, 2026-11-17

Source dialogue now joins the actual standalone PC Walk/Run service. A
synchronous World invocation authenticates the Server route and the retained
Motion/AID owners. Preparation stops the real moving body at its last accepted
location and screen offset, restores Stand/frame0, removes the route and marks
its command interrupted. The original dialogue lifecycle then queues goal53
through the existing common scheduler. No common movement slot is fabricated
for the standalone route. Its deferred interaction is retired with the route;
it cannot execute after the conversation interrupts it.

At an actual committed movement crossing, the arrival caller recognizes only
the private receipt for cancellation of its exact route. Dialogue from that
position-callback chain can therefore finish normally without advancing the
retired route. Other unexpected route or map replacements still fault. The
receipt participates in undo; a public command-status value grants no permission.

The join participates in the same Script transaction as NPC admission, Party
effects, dialogue and facing. Undo or a late failure restores the moving
prefix, route and command. A copied or expired invocation cannot authorize
cleanup. Source dialogue pose checks are independent of the combat-only
planning owner. Native combat and unsupported task lanes retain their existing
defining cleanup policies.

Idle PC motion checkpoint2 records the retained signed screen offset. The
actual Source restore generation reconstructs it alongside the standing word
and any queued turn. Ground and Light candidates use that validated offset
before installation. Centered-only operations still require a center; Native
idle checkpoints keep their centered restriction. Old motion images are not
migrated. Rules204 and the updated standalone motion policy pin the change;
outer schema89, Native25, common AI7 and protocol49 retain their version numbers.

The opt-in `player-walk-dialogue` original-data replay begins a real public
move, advances actual native frames and opens Sogg1644 during movement. It
checks cleanup undo/late-failure hashes over14 live owner projections, then
all54 stopped checkpoint sections, pause and event-driven turn completion.
An owned position-event hook invokes the genuine Sogg script inside the real
arrival caller to check cancellation on a crossing. It establishes the host
continuation, without claiming discovery of a retail tile/dialogue attachment.
Headless replays do not establish rendered/Wine timing parity, full standalone
moving checkpoints or complete campaign behavior.

## Source player combat-exit decision, 2026-11-17

The original4B3D90 eligibility kernel now has an independent Source entry
point. Its read scope authenticates the actual Server/World, controlled PC,
Script draft and live allocation. It does not require an NPC execution role.
Native callers retain their existing Native tuple checks and share the same
kernel and operand readers.

The original lazy order remains: a player outside combat or unable to act
allows exit; a compatible goal19 refuses it; otherwise current loaded NPCs
may block exit by actively fighting the PC or any recursive follower. Focus
is read before activity. A current World reaction overrides its original
Source seed; an absent override never turns an original non-null focus into
null. NPC flags and party links use the current Social draft, and life uses
the canonical Resource or authenticated planning-life owner.

An immutable post-startup server factory supplies the actual Ground,
References and static-query services. A transient World invocation authorizes
the reached vicinity read. Read scopes hold generation, allocation and input
checks until transaction completion, then release them on publication, undo
or failure. The server uses its approved interest regions in place of the
original local TIG window; desktop/Wine window parity is separate work.

Source dialogue now consumes this eligibility decision. It grants no stance
change, current-action cleanup or conversation page by itself. The independent
combat-mode writer remains required before an actually combat-enabled Source
PC can complete that route. The existing Native writer and its execution
checks remain intact. Rules205 pins behavior; saved version numbers are unchanged.

The original-data witnesses compare Source and Native decisions and loaded-NPC
traces using real Native combat state, including an actual attack-goal refusal.
That fixture supplies real combat state rather than inventing a Source stance
writer. A separate world with no Native combat participant checks the Source
read, lazy mode-off query behavior, stale-world rejection, all54-section undo/
failure equality and restore. These are eligibility and lifetime checks, not
full independent combat, rendered dialogue or campaign acceptance.

## Standalone player combat stance, 2026-11-17

The Source PC's existing original `4B3F50`/`4B3F20` command now uses a player
factory independent of the selected NPC. The factory captures the actual
Server, World, player, Manager, maps, resources, inventory, References, Ground
and spatial journal after startup. Motion checks consume the command's own
binding. No Native participant or NPC execution permission is manufactured.

The shared `4B3F80` kernel still owns the transition order: change the combat
bit, transform the actual current ART, validate its frame, perform both ART
installs and start or stop the original idle goal. The current unarmed profile
verifies the real inventory has no worn items. It does not supply guesses for
unsupported equipment, active player actions, local turn UI or music. Headless
audio has its explicit muted policy; it is separate from client sound schemes.
The retained Ghidra export's 915 bytes for `4B3F80` match the protected original
EXE. This is reuse of verified binary evidence, not a new Wine observation.

Idle callbacks acquire physical services while their real draft is active and
retain checks through commit. ART, Ground, lights, scheduler cells, combat state
and cleanup commit or roll back together. Ordinary entity registration rebuilds
the existing idle allocation's pins and notifications; it preserves its numeric
identity and current-word provenance. Resource projections read the standalone
World's actual flags, including during the current transaction.

PC checkpoint version 3 saves stopped physical motion, optional player turn,
stance, ART revision/provenance and the idle's initialized DATA, notifications,
deadline and state. Loading authenticates the real Source generation, restores
the common scheduler allocation, and rebuilds pins and current-word provenance
from that allocation. Unknown flags, foreign/duplicate cells, missing events,
in-flight callbacks and inconsistent frames are rejected. World schema 90 and
rules 206 reject incompatible saves; Native combat retains its separate schema.

Original scripted dialogue can use the standalone eligibility reader, leave
combat and remove idle in the same transaction as its conversation. Explicit
read leases share one participant while retaining every original check and
release; the fixed 32-participant host limit is unchanged. Dialogue pose checks
consume the completed exit command's pending ART through its defining owner.
Explicit
stance commands retain script-epoch checks. This completes the reviewed unarmed
stance and idle lifecycle; independent attack execution, broader equipment,
in-flight Portal/action cleanup, complete combat/AI/campaign behavior and rendered
or Wine parity remain separate work.
