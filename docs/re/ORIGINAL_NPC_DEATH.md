# Original NPC death lifecycle

Status: work in progress, 2026-11-09. The declared Source Native combat backend
now executes a bounded original NPC death sequence on the authoritative server.
This is separate from the owned combat workshop and from general campaign AI.
The selected unled defender also supports one-day corpse retirement, explicit
client destruction state and checkpoint restoration. The selected defender's
native gold also supports [player corpse loot and pickup](ORIGINAL_CORPSE_LOOT.md).
General non-Gold NPC loot remains unfinished.

## Implemented execution path

A genuine bow projectile invokes the defender damage coordinator and original
`45DA20` death kernel within the same script transaction. The reached profile is
an unled NPC victim and NPC killer, with no active spell effects or worn death
spells. The kernel invokes the victim's recovered Dying attachment before the
permitted default work. Reached unsupported branches still fault the draft.

The current path includes:

- Original combat exit, death-second storage, spell-cleanup checks, realtime
  turn refresh, combat focus and unled killed/leader notification paths.
- Independent goal 31 registration with initialized native operands, reference
  notifications, original priority arbitration, and cancellation of an actual
  queued turn or supported attack/fidget through its defining owner.
- Catalog-backed death selection, sound lookup under the server-muted policy,
  frame intervals, all terminal animation callbacks, event cancellation and
  common-slot retirement. The imported visual and prototype remain unchanged.
- Original blood basic prototype 4028 construction, its resolved scenery
  prototype 4048, animation and separate decay request.
- Instance-owned corpse `Flat | NoBlock` (`0x404`) flags joined with the genuine
  Ground and lighting transaction. The server publishes the exact canonical
  body frame; no renderer clock applies damage or chooses death state.
- Original combat-focus type 26 request at 600,000 game milliseconds and corpse
  type 24 request at 86,400,000 game milliseconds. Queue validation joins each
  request to its private Resource/World result. The focus callback implements
  the original distance-based clear/reschedule kernel.

Turn, attack, death-body and corpse writes retain separate private ownership.
Projectile/reference registration renews retained death allocation leases using
the original actor lifetime. A public body packet or numeric goal ID cannot
create one of these roles. Faulted server frames retain the actual exception
for diagnostics before teardown.

## Verified original functions

| Native function              | Role                                               |
| ---------------------------- | -------------------------------------------------- |
| `45DA20`                     | Dying hook and default death sequence              |
| `4B3F20`, `465020`           | Combat exit and canonical unarmed/standing artwork |
| `44D520`, `44D730`           | Shared goal registration and arbitration           |
| `42BC10`, `42D570`, `42D6F0` | Death selection, begin and frame update            |
| `42FED0`, `42FF40`, `42FFE0` | Effects, corpse completion and cleanup             |
| `45ECE0`, `4B96F0`           | Combat-focus expiry and current-location distance  |
| `4AA8C0`, `45DE50`, `4EFFC0` | Reached unled leader paths                         |

Existing local Ghidra exports provide the primary function evidence. This
milestone does not claim a new Wine comparison or complete original-game parity.

## Runtime witness

The local full-data run loads 3,420 original entities and restores an encounter
reached through native movement and checkpoints. Its prototype 17190 defender
retains original Dying script 1744, which sets shared flag 2314 and returns
RunDefault. An explicit owned setup reduces the defender to one HP through the
actual nonlethal resource setter; the imported MOB and prototype are unchanged.
The subsequent bow projectile performs the lethal hit. This is not a natural
full-health campaign kill or a PC kill-credit test.

The run witnesses the complete 11-frame fall, terminal frame 10, server-side
corpse collision flags, matching Ground/body artwork, freed death allocation,
original shared flag, NPC focus/corpse timers and the separately published blood
object with its own timer. It finishes with zero diagnostics and clean teardown.
Local receipts are `local-data/test-results/2026-11-09-npc-death4971.json` and
`2026-11-09-npc-death4971-run.json`; the runner pins inputs before and after and
confirms that its owned process group has exited. Retail fixtures stay local.

## Client lifecycle and corpse presentation

Protocol 29 introduced `sourceLifecycle` on the generic Native NPC body.
Its conscious/unconscious/dead value is read from the actual Resource owner;
`corpseApplied` is joined to the private committed death result and physical
flags. Neither health nor the final animation frame implies corpse placement.
The client checks this marker against the same snapshot's Resources before
applying the roster. Old protocol clients are rejected.

Protocol 30 additionally requires `destroyed`, joined to the actual NPC corpse
owner. Destruction requires an already completed dead corpse. The client hides
both existing and asynchronously acquired sprites, including their renderable
state. A valid alive rewind restores visibility and collision flags without
changing the prototype. Missing or contradictory lifecycle fields are rejected.

The client installs session-owned life and detached corpse flags. Original NPC
collision follows the explicit `NoBlock` action, including the interval after
lethal damage while the fall is running. Corpses sort below standing actors on
the same tile. Dead/unconscious targets reject attack and conversation clicks.
Roster omission, alive rewind, map reset and teardown restore the original
flag descriptor and life state; retired pooled allocations cannot restore into
replacement objects. Imported Source/prototype data remains unchanged.

The protocol-29 full-scene witness uses a real loopback Socket.IO observer,
rejects protocol 28, and receives all 18 sampled committed frames plus the
initial alive snapshot. It verifies separate dead/falling/corpse stages,
matching Resources and the original script/blood/timer behavior. The final
server receipts are `2026-11-09-npc-client-death5011.json` and its `-run.json`.
The clock is manually advanced through genuine asynchronous committed frames;
the automatic interval is disabled in this test. A separate focused Node client
replays the captured rows through actual Manager, GameMap, Scene, Sprite and
Pixi with the original prototype 17190 JSON, original atlas rectangles and
decoded original PNG data. Collision, terminal frame, sort order, stale-target
rejection and exact cleanup pass. This is structural client acceptance, not a
GPU screenshot or Wine pixel comparison. Its local receipts are
`2026-11-09-npc-client-replay5015.json` and its `-run.json`.

## Checkpoint lifecycle

World 73 / Native 13 / content rules 105 now preserve the supported NPC death
through active fall and completed corpse states. Old schemas are rejected;
there is no save migration. Capture runs after pausing has finished its final
native frame, using the actual committed Resource and World death owners.
The required `originalNpcCorpse` field separates historical death requests from
their eventual timer consumption. Its actor, HP sequence, original deadline and
consumption clock must join the prepared Resource and ended death goal. A veto
records consumption with `destroyed: false`.

The image preserves the original Source/content identity, lethal HP sequence,
death result, initialized goal 31 data, notification bytes, current body word,
common allocation and deadline, explicit corpse flags and type 24/26 requests.
Restore reacquires the genuine actor, references, scheduler key and Resource
epoch through the actual Server/World/Native transaction. Saved numeric data
cannot independently create these owners. Original ART checks the restored
frame and interval; the actor-word and death images must agree. Default death
excludes competing defender attack, fidget and turn bodies. An initial focus
request cannot disappear before its first deadline.

Corpse restoration owns only its instance flag delta, preserving the original
prototype and overlay flags. Rewinding to an alive checkpoint removes that
delta and the death timers and restores the original script state. Retained
blood from the later history is published as inactive to an existing viewer;
a new viewer learns nothing about that inactive history. Identity budgets and
connection disclosure history remain intact.

The fresh full-data approach and bow encounter produced a genuine current-schema
mid-fall save. Separate cold runs load both that save and a completed-corpse
save, warm-load them again, resume the fall when needed and re-save the result.
They verify matching Ground/body/flags, original script flag and timer deadlines,
rejection of incompatible or inconsistent data, and alive rewind. A once-only
fault in the outer campaign receipt after genuine Source/reference application
also verifies complete checkpoint rollback, retaining the original private NPC
death result identity, frame, flags and queues. No Native owner is substituted.
Both final runs finish with zero diagnostics, unchanged input hashes and clean
teardown: `local-data/test-results/2026-11-09-npc-save-final5061.json`,
`2026-11-09-npc-save-final5062.json` and their `-run.json` supervisor receipts.

## Corpse retirement prerequisites

The shared `OriginalCritterRemoval` kernel now implements the original
`45E180` Critter-removal dispatch, `4AA8C0` waiting-follower resume and
`45E040` follower-list removal. The actual PC corpse path and the supported
unled NPC killed-notification path call these kernels. Affiliated NPCs still
require their real party, timer and animation writers; numeric callbacks
cannot create those owners.

The original ordering matters: NPC removal first resumes a waiting follower,
then removes the current relationship. Resume clears bit 8 and `NPC_LEADER`,
cancels matching type 17 events and recruits using the captured leader. Its
mode 0 alone checks recruitment eligibility. Follower removal shifts the tail
of `CRITTER_FOLLOWER_IDX` after the first match; missing membership still runs
the relationship cleanup. Flags and concealment are read after their preceding
callbacks, preserving unrelated changes. Lists above the explicit 4,096-entry
execution bound fault the enclosing transaction rather than truncate work.

Focused tests cover callback order, duplicate and absent list entries, waiting
eligibility, shared relationship changes, native faults and synchronous-port
contracts. The existing Ghidra C/ASM for these functions and the PC helper were
reviewed, and their raw function bytes match the current original executable.
The local evidence receipt is
`local-data/test-results/2026-11-09-critter-removal-evidence5074.json`.
That earlier milestone established the removal prerequisite. The live expiry
witness below adds destruction acceptance for the selected profile; nonempty
loot and Wine parity remain separate work.

The prerequisite full-data replay passes the genuine bow kill,
original Dying script, mid-fall save/load, terminal corpse flags, blood birth
and retained type 24/26 requests across 22 frames. It reports zero diagnostics,
unchanged input hashes and clean teardown in
`local-data/test-results/2026-11-09-npc-removal5078.json` and its `-run.json`
supervisor receipt. The four focused regression files pass 53 tests; the new
20-case removal file and the entire engine compile strictly with TS7.

## Selected NPC corpse expiration and world time

`AuthorityOriginalNpcCorpse` binds the genuine Server, World, Native defender,
Resources, inventory, References, Ground and lighting owners. The original
`45EB50` callback spills ordinary inventory before `43CCA0` invokes Destroy2.
A veto consumes type 24 while preserving the corpse. Permitted destruction
runs the reached removal, AI-event, reaction-PC, animation, spell and presentation
steps, then installs the instance-owned Destroyed bit last. Current admission
proves that this defender has no owned type 10 events; reaching an actor with
such an event still requires its complete cancellation owner.

The ordered reaction lookup can legitimately enroll Social state after removal.
The adapter recaptures and checks the real party capsule after those callbacks;
it does not weaken the existing Source, Script or Party checks. The finalizer
observes the genuine Script candidate clock after gameplay draft methods have
been revoked. A dead NPC's consumed Resting7 event is not recreated.

The host-only `passGameTimeAsync` advances at most one game day through the
actual clock, calendar, RNG and timer transaction while leaving animation time
unchanged. Due timers retain due/id order and run at the resulting clock;
rescheduled events use that clock. Pause, movement and unfinished frames are
checked. This is a modern world-time primitive, not verified native player Rest
or a replay of every missed AI interval.

The real 3,420-entity witness verifies default expiry, Ground `0x405`, explicit
public destruction, prototype preservation, focus26 tombstone discard, warm
save/load, malformed-save refusal, complete restore rollback and alive rewind:
`2026-11-09-npc-corpse-expiry5127.json`. A fresh server then cold-loads the
retired NPC, expires its blood on the next day and restores both states:
`2026-11-09-npc-corpse-cold5132.json`. Each has a `-run.json` supervisor receipt
with unchanged inputs and a departed process group. Both finish with zero
diagnostics and clean teardown.

The actual Destroy2 slot also runs original ReturnAndSkipDefault1893 and
preserves its veto through warm save/load (`2026-11-09-npc-corpse-veto5135.json`).
An owned script deliberately faults after staged shared state, RNG and a private
message. The queue, day-long clock change, physical flags and exact private
death result roll back before normal fault teardown
(`2026-11-09-npc-corpse-fault5136.json`). That injected case intentionally emits
diagnostics. Neither case modifies the original MOB, prototype or script modules.

The defender's original inventory is empty. The real spill kernel is called,
but these runs do not demonstrate a nonempty item or gold spill, pickup or loot.
They also do not establish concurrent PC/NPC retirement in one draft.

Current verification passes 250 tests across 15 isolated files, strict engine
and new clock-test TS7 checks, and production engine, desktop and UI builds.
The UI build retains its chunk-size/timing warnings. The aggregate repository
build still has the previously recorded broad typecheck and legacy script
compiler blockers; those gates were not bypassed or rerun with larger limits.

## Nonempty gold on the declared defender

The earlier expiry witnesses above use the original empty inventory. Rules106
adds a separately authenticated fixed NPC Gold recipient and original carrying
capacity. The new real-data encounter funds the living defender through the
currency service before movement and combat, preserves its gold through the
original death and fall, and spills the same positive pile at expiry. Default
expiry, Destroy2 veto and a fault after the spill retain their original order.
See [Source NPC gold](ORIGINAL_NPC_GOLD.md) for provenance and the distinct
runtime/save/rollback acceptance scopes. The later [corpse-loot
milestone](ORIGINAL_CORPSE_LOOT.md) adds real player approaches, private
inspection, native Gold Take and Pickup. Ordinary equipment remains subsequent
work.

## Remaining work

- Non-Gold NPC inventory, additional corpse profiles and protected-item behavior;
  general affiliated NPC removal and owned type 10 cancellation.
- PC killer XP, reputation and witnesses; affiliated/fleeing victims; additional
  NPC profiles, active spell/worn effects, failed goal allocation and nonzero
  death-frame motion. Combined PC/NPC death restoration needs its own runtime
  witness beyond the separately tested paths; simultaneous retirement currently
  faults explicitly.
- General current-field exposure for stored death metadata, full death-specific
  kernel rollback witnesses, live focus expiry, Wine parity and performance.
  Checkpoint rollback acceptance above does not establish lethal-hit rollback.

The timer requests, pure kernels, strict compilation, focused tests, loopback
encounter and Node presentation replay are different verification scopes. None
establishes full campaign coverage, GPU pixel parity or interactive client
acceptance.
