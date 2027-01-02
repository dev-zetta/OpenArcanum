# Original goal registration and initialized frame data

This describes the supplied protected executable, not a complete interchangeable
native memory image. Runtime ownership and immutable Source identities remain
separate from numeric slot/record data. Original exports stay private.

## Defender ray, range and attack transition

The declared defender executes original continuation4294A0/4294F0 and range
admission429960 against maintained Ground order and current Source facts.
Successful range produces control74000013; the same genuine frame now becomes
Attack19, preserving initialized Attack18 DATA and all operand identities.

Original-data replay verifies both the replacement and native damage45 startup
through apply/undo/retry and public save/load. The active effect is restored
against its actual NPC owner. Full retaliation still needs the defender's
body/weapon writers and later lifecycle paths. See
[the checkpoint evidence and limits](ORIGINAL_NATIVE_COMBAT_CHECKPOINTS.md#defender-attack-replacement-and-active-damage-restoration).

## Initialized goal data

44D500 delegates to 44D3B0 with interruption disabled. The initializer writes
selected fields of a 376-byte (94 DWORD) record. Unwritten stack words remain
unknown. Current movement7 and Attack18 semantic frames derive from that actual
initialized DATA through createOriginalAttackRequestFrame.

| Byte offset         | Known meaning                        | Initial value                     |
| ------------------- | ------------------------------------ | --------------------------------- |
| +0x00               | Goal type                            | Requested type                    |
| +0x08 / +0x0C       | Self handle                          | Actual actor Reference            |
| +0x10 / +0x14       | Target handle                        | Zero; assigned by the request     |
| +0x18 through +0x2C | Remaining three object operands      | Zero                              |
| +0x40               | Range/value operand                  | -1                                |
| +0x50               | Previous artwork operand             | -1                                |
| +0x70               | Word used by the exclusion predicate | Zero                              |
| +0x90               | Frame90 word                         | Zero                              |
| +0x98               | Sound operand                        | Zero; request may write signed -1 |

The old semantic request frame used -1 at +0x90. The corrected initializer
preserves native zero while keeping +0x40/+0x50 at -1. Mutable semantic frames
do not mutate the original initialized record. This projection grants no actor,
common slot, callback, writer or scheduler authority.

## Registration order

44D520 delegates to 44D540 with its third argument zero. The current engine
uses the authoritative server's explicit offline legacy-network policy.
44D540 checks its processing gate and delegates the local path to 44D730.
Other original peer-network branches require separate providers.

44D730 checks its registration gate and self object Destroyed bit before
allocation. With the allocate argument 1 it calls 44CCB0; the alternative path
validates an existing AnimID. The local allocation/registration sequence is:

1. Allocate a real physical slot and return its three-DWORD AnimID.
2. Set current state 0, a native -1 control word and self handle; OR caller flags.
3. Copy the 94-DWORD goal record into the root at RunInfo+0x38 and point BF8 to it.
4. Capture five object notifications in self/target/block/scratch/parent order.
5. Apply 44C840 active-goal accounting and the GoalAdd diagnostic.
6. For goals 18/19, notify the target only when self equals the actual local PC.
7. Build a type 2 animation event, compute delay 5 through 45A950, then choose the
   real-time queue or the distinct turn-based inactive-actor queue.

The model retains only known initialized words, never invented native stack
padding. A scheduler cell alone is not an executing payload or a Source role.

## Allocation and active-goal accounting

44CCB0 scans physical slots in ascending order, choosing the first with active
mask 0x1 clear. It writes slot identity, a new serial, network revision 0 and flags 1,
clears selected control/operand words and notification prefixes, and increments
the active allocation count. Exhaustion is a normal native failure with a
diagnostic and overflow flag. Physical scratch not reset by this routine must
retain its slot history; generation/serial checks stay distinct from slot index.

44C840 adds one contribution when the added node priority is greater than 1,
header+8 is zero and 44C9A0 does not exclude the current goal. 44C8F0 performs
the corresponding guarded subtraction. 44C9A0 checks active RunInfo, current
node header+0x10 mask 0x1 and current frame byte+0x70 mask 0x80. The last offset is
byte+0x70, not byte+0x1C; decompiled int-pointer arithmetic uses DWORD units.

40D9F0 compares against the actual local-PC handle. It is not merely an object
type test. 436AB0 resolves the actual last AnimID, calculates the self actor's
encumbrance and sets slot flag 0x40 only below category 4 on the offline path.
Its legacy-network behavior is separate.

## Current evidence and remaining work

The declared defender owns an independent Attack18 registration and mutable
Attack18/19 payload, separate from its attacker's Payload/Native writer. Native checkpoint image **7** retains its
initialized DATA, five notification records, operand References, shared Core
identity, mutable execution state and selected-event continuation. An unjoined
preparing registration still cannot publish.

A genuine original-data projectile now commits a nonfatal hit on William Radcliffe:
HP **55 -> 47**, fatigue **50 -> 48** and XP pool **160 -> 140**. Its original
Source damage seeds remain unchanged. The defender registers flags **0x41** and
its own event at native clock +5. Its real target-alive callback **429450** runs
and retains the selected event in the control phase.

The impact can interrupt a standing turn while updating the projectile pose.
The Server/World now join the actual sealed defender word receipt with the
projectile's motion tape before one common light/overlay candidate. Every
additional defender mask must match the actual writer tape. Party views are
retired and recaptured around the original Social enrollment and authorized
flag writes; their detached relationships must remain equal.

The private replay uses a paused host and explicit Native transactions, with
the real combat/resource and Utility AI clock ticks. Public save/load preserves
both the committed hit and the selected defender callback. A genuine callback
commit/apply, undo and retry restores all 13 observed state views exactly.
The defender ray, range and same-frame Attack19 replacement now commit and
survive save/load. The private active-goal count is reconciled and reconstructed
from the validated retained frames. Normal full-frame combat remains separate.

Damage45 may belong to the controlled PC or the genuinely enrolled defender.
Its overlay words require the matching World-owned goal, actor, effect and
content; unrelated FX remain refused. The running NPC damage play now survives
apply/undo/retry and public save/load. Its client pixels remain unverified.

Strict TS7 passes. The regression selection covers the added replacement and
existing authority/control cases. Native image 7 rejects
older Native6 images; outer checkpoint 65, protocol 23 and the script module
format remain unchanged. Defender fallback-path, body, movement and weapon
providers, general combat, client visual parity and real-time performance remain
unfinished. The existing protected-executable exports remain the semantic basis;
this increment adds no Wine or Ghidra acceptance.

The original constructor and nine registration exports previously matched 662
protected-PE instructions across ten complete bodies. The request still derives
its semantic frame from the exact initialization record; registration grants no
access to another actor's Native writer.
