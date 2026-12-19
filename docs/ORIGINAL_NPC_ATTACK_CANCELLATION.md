# Original defender attack cancellation

The subsequent [NPC idle handoff](ORIGINAL_NPC_FIDGET.md) now completes physical
retirement, genuine fidget admission and pending-goal Save/Load. The account
below records the earlier cancellation milestone and its then-open boundary.

The real William Radcliffe attack now passes the last-frame pop, event cancellation,
reverse-cleanup and logical-free transitions. Its post-interrupt call reaches
the required `435BD0` NPC fidget backend, which remains unsupported. Its Source
visibility state, resources and actor allocation remain unchanged.

| Boundary                | Retained frames | Active | Flags  | Next phase      |
| ----------------------- | --------------: | ------ | ------ | --------------- |
| Pop                     |               0 | true   | `0x43` | cancel-events   |
| Cancel animation events |               0 | true   | `0x43` | reverse-cleanup |
| Finish reverse cleanup  |               0 | true   | `0x43` | finish          |
| Logical free            |               0 | false  | `0`    | post-interrupt  |

The original Run bit survives cancellation. Empty stacks are accepted only for
the VM's precise last-pop cancellation state. An inactive retained payload must
be the real event-origin post-interrupt continuation, with completed reverse
cleanup and a positive callback count. Ordinary empty callbacks, obsolete event
links and arbitrary inactive payloads remain errors.

The original registration DATA stays Attack18 even after replacement by
Attack19 and after that frame is popped. The checkpoint codec and Source restore
therefore recover self/target from that immutable DATA and verify them against
the real references and allocation leases. The selected event, physical cell,
frame interval, notification identities and generation remain joined. No absent
frame, operand or unknown stack byte is fabricated. Existing checkpoint fields
and Native version 7 are retained.

Successful completion releases the event before its common allocation and
releases retired runtime leases only after full publication. Undo retains those
leases. The witnessed combat case has not reached that successful completion:
the common cell and in-flight event remain retained while its mandatory fidget
effect is unresolved. Logical free is not a claim of completed physical slot
retirement or a completed gameplay frame.

The original `4B4320` post-interrupt routine is modeled separately. It preserves
NULL/non-critter returns, the second type read for NPCs, `5FC22C`/combat-mode
short-circuiting and the lazy DB-bit-2 read. The current World owns a disabled
local-turn-actor policy. The actual combat NPC reaches `435BD0`; that operation
faults explicitly and rolls back rather than being replaced by a no-op.

The replay starts with the unchanged public paused checkpoint at clock
`778000`. It accepts 113 original operations across 15 original-clock frames.
Each of the four new boundaries restores all 15 recorded state views under undo
and reproduces the same state when the original event is retried. Real transient
images pass the strict Native checkpoint DATA roundtrip. This is not a new
public Save/Load acceptance after the original-only clock loop; modern AI has
not been synchronized by that diagnostic harness. The entry Save/Load does pass.

The next implementation must recover the genuine NPC fidget constructor,
arbitration, slot reuse, body-word updates and lifetime. Cached original
`423560 -> 44E2C0 -> 44CF20 -> 4B4320` shows why the retiring actor handle must
survive clearing the native slot. Verify first-free reuse and generation/event
ordering when admitting fidget; do not allocate a substitute slot merely to
avoid the retained event. Client pixels and general playable combat remain
unverified. Full production verification still awaits the execution permission
requested for the blocked script compiler subprocess.

Local evidence: `local-data/test-results/2026-11-06-npc-cancellation-scene2491.json`
and `local-tmp/scratch/npc-cancellation-root-2026-11-06/`. Retail input, saved
actors, positions, RNG and clocks were not edited to choose this outcome.
