# Original dialogue and party foundations

This milestone prepares original Sogg Mead Mug recruitment and travel between
Shrouded Hills and its Panarii temple. It adds tested converter/runtime kernels;
**original conversations and recruitable followers are not connected to the
gameplay UI yet**. The existing owned guide and pre-owned companion retain their
current behavior. No original recruitment interaction under Wine is claimed.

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
Readable TypeScript dialogue conversion and runtime expression coverage remain
the next integration step.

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
needs a readable dialogue compiler, private server conversation sessions,
reaction facts, mutable AI ownership, transactional follower placement and party
save integration. Original dialogue macros and campaign-wide expression/effect
coverage remain subsequent work.
