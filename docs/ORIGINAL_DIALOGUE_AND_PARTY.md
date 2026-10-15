# Original dialogue and party foundations

This document records the original dialogue/party foundation delivery and its
validation scope. Subsequent work connects the bounded
[live Sogg conversation](ORIGINAL_SOCIAL.md),
[source follower orders](ORIGINAL_FOLLOWERS.md),
[party travel](TRAVEL.md) and [item lifecycle](ITEM_LIFECYCLE.md).
The counts and missing integrations in the historical validation section below
describe that earlier foundation. No Wine recruitment parity is claimed.

## Original DLG conversion boundary

`asset-converter/lib/src/scripts/OriginalDialogue.cts` reads seven sequential
brace-delimited fields, including fields spanning physical lines. It preserves
the source entry, declared compatibility profile, SHA-256, raw fields, byte
offset and physical line/column. The returned records are sorted by original
numeric ID and deeply frozen. Conversion never evaluates expressions or effects.

| Field | NPC row, empty IQ | PC reply, nonzero signed IQ |
| --- | --- | --- |
| 1 | Original line ID | Original line ID |
| 2 | Speech text | Reply text or macro |
| 3 | Alternate speech for a female PC | Female `0`, Male `1`, or either |
| 4 | Empty | Positive minimum IQ or negative maximum IQ |
| 5 | Speech metadata | Condition expression |
| 6 | Original signed continuation | Original signed continuation |
| 7 | Effect expression | Effect expression |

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
[host transaction contract](SCRIPTING.md#host-driven-dialogue-transactions).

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
