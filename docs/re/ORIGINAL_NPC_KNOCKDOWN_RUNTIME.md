# Original NPC knockdown runtime

This is an experimental implementation under active development. The numeric
kernels, checkpoint codec, rendering and production build have verification;
a full original-data critical hit followed by NPC recovery has not passed yet.
Do not count this as playable NPC knockdown or general combat acceptance.

## Implemented path

An outgoing PC19 strike with critical flag `0x80` requests knockdown on the
actual declared NPC defender. The request remains inside the selected PC
release transaction. It runs two ordered worn-item scans, then the original
`435A90` priority 5 interruption and separate priority 3 forced constructor
arbitration. The supported reached interruption is the NPC's own fidget;
other interruption kinds report an unsupported operation and roll back.
Worn items whose spell is 10000 clear the original trigger source. Other item
spells still require their defining caster.

The new self-only common allocation owns goals 62/63, its own planning stamp,
original Reference notification snapshots, native scratch and scheduling.
NPC CurrentAid writes have a dedicated World/ActorAnimation claim. PC, death,
primary attack or copied public context objects cannot grant that permission.
Commit, rollback, publication, disposal and checkpoint restoration include the
new allocation. Final transaction preflight checks its actual common cell and
Reference ownership again.

The normal `4B4390` critical physical-effect branch requests knockdown before
its final HP/fatigue setters. The coordinator preserves that order. A later
fault must roll back the complete request and resource changes together.

| Original behavior  | Implementation                                                    |
| ------------------ | ----------------------------------------------------------------- |
| `435A90`           | Prone/dead gates and ordered request/constructor arbitration      |
| Goal 62 / `42E4B0` | FallDown7, frame0, native clip timing and frame updates           |
| Goal 63 / `42E590` | Conscious/can-act gates, GetUp8 and native timing                 |
| `42CC80`           | Original status gates, action-frame flag and final-frame exit     |
| GetUp cleanup      | Standing-word transformation and separately owned centered offset |

The realtime path is implemented. Turn-based accounting, non-10000 worn spells,
external interruption of an active NPC knockdown and other reached-but-unowned
operations remain explicit faults.

## Artwork and checkpoints

`00503E50` changes animation bits while retaining the native weapon bits.
The private William Radcliffe catalog now explicitly captures both unarmed and Default
FallDown/GetUp roles. Original missing-art resolution maps those Default roles
to the same unarmed resources; the server never fabricates an unarmed word.
The public importer produces eleven captured roles without duplicating the
shared ART/atlas payload. Existing seven combat clips remain unchanged.

The client presents the authoritative fall/get-up frames with the explicit
conscious life marker. Knockdown does not grant corpse flags or visibility
changes. Playback keeps source visuals and prototype flags unchanged.

The candidate uses World checkpoint 74, Native checkpoint 19 and rules 129.
Protocol remains 37 because no new wire fields are needed. Native checkpoints
have a nullable `npcKnockdown` record with its self-only goal, allocation,
Reference snapshots and initial registration data. Invalid actor/target
substitutions, common lanes and missing Reference rows are rejected.
The enlarged art catalog changes content identity. Older saves are incompatible.

## Verification and remaining acceptance

The production build passes, including 2,399 converted retail script modules.
Focused tests check 62/63 codec round trips and tampering, original numeric
knockdown behavior, private owner boundaries, and real Sprite acquisition.
Client tests cover Default weapon bits selecting unarmed FallDown/GetUp art,
all frames remaining authoritative, and unchanged conscious/collision state.
Five retained native function windows match the local retail executable bytes.
These static and focused checks do not establish end-to-end NPC execution.

A fresh original-data world uses one canonical owned Fate reward, choice 2,
combat mode and the normal original Attack request. It advances through real
production async frames and checkpoints at the existing process budget.
An independent process restores all 50 gameplay sections exactly except
`savedAt`, retains the Fate reservation and continues movement with no game
diagnostics. The route now reaches William Radcliffe and witnesses a damage-only critical.
The next critical executes stun0x40, including seven cycles and exact active
restoration; see [NPC stun](ORIGINAL_NPC_STUN.md). The live knockdown0x80 witness
remains pending.
No position, HP, RNG,
object key or Reference GUID has been edited to shorten the encounter.

The previous pre-critical checkpoint cannot be adapted by changing schema and
content labels: rules also contribute to immutable object/Reference identity.
Those diagnostic adaptations were rejected and are excluded from acceptance.
The original checkpoint is preserved.

Still required: witness the actual critical release and goals 62/63, verify
fall/get-up and post-interrupt cleanup, exercise applied undo and late failure,
and restore/resume an active NPC knockdown in an independent world. Then run
the native client scene. No new Wine visual comparison or performance claim
is made here. Long-route combat responsiveness remains unfinished.

Private receipts use `local-data/test-results/2026-11-13-npc-knockdown-runtime-`.
They separate failed diagnostics from successful build, focused tests and
ordinary approach checkpoint/resume. Retail inputs and generated game content
remain ignored private data.
