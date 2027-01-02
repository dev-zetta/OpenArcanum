# Sogg recruitment and waiting in the original game

The December 5, 2026 reference uses the original Shrouded Hills installation
under Wine 11 on a private Xvfb display. The launched executable SHA-256 is
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
The executable matches the Ghidra export and the source of the alpha import.
The [local oracle workflow](ORACLE.md) describes the launcher and its Win32
input receipts.

## Native setup and Charisma 8 refusal

The session started from the preserved normal-play Shrouded Hills arrival save
with Merwin Tumblebrook, Charisma 8, zero unspent points, and Virgil already in
the party. Normal movement, the inn door, and ground clicks reached Sogg in
the Shrouded Hills Inn. After asking for his name and about town, the player
asked him to join. He refused. A native quicksave confirmed that Virgil was
still the only active follower, Sogg had no leader, and Sogg was at town tile
`[84191, 90239]` in the alpha coordinate order.

The next stage uses a controlled copy of that just-created quicksave. It grants
one unspent point by changing one byte at offset `597494` in `SlotAuto.tfaf`.
The change is in stat slot 21 of the single PC's `CRITTER_STAT_BASE_IDX` in
`maps/Arcanum1-024-fixed/mobile.mdy`. The change preserves Charisma 8, level 1,
204 XP, the native save directory index, and all other bytes. The separate
fixture receipt records both hashes and the exact field. The character record
and array were parsed with the original format reader and the stat slot was
cross-checked against the [pinned stat enumeration](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/stat.h#L9-L38).

## Native recruitment, waiting and fresh reload

After loading the controlled save, the original Character panel showed
Charisma 8 and one unspent point. Using the normal Charisma control produced
Charisma 9 and zero unspent points. Sogg agreed to join when asked again. His
portrait appeared beneath Virgil's, and the next native save recorded both
followers and Sogg's leader link to Merwin.

The player opened Sogg's orders through his portrait, asked him to wait, and
closed the dialogue. His portrait disappeared. The native save showed that
Sogg had moved while following, then remained at `[84191, 90243]` with his
leader and the WaitHere bit. Only Virgil remained in the active roster.

Normal travel through the Temple Door took Merwin and Virgil to `[83, 98]`.
The game quicksaved in the temple. A fresh Wine launch loaded it through
**Last Save**, used the interior Temple Door, and quicksaved outside at
`[84178, 90220]`. The saved state shows the same town placement, leader and
WaitHere bit for Sogg before travel, in the temple, and after the fresh return.
The native type-17 event retained its absolute deadline across those three
saves. It moved from `data.sav` to the inactive town's `TimeEvent.dat` and back
when the town reactivated. The alpha scenario similarly preserves the waiting
actor's own town tile and deadline. The desktop alpha route asks him to wait
on the initial town tile `[84191, 90239]`.

The supplied game files passed the original 4,305-file verification. The
oracle's preexisting Last Save was restored byte-for-byte, and the dedicated
Wine and Xvfb sessions were stopped. The local receipt verifies 134 native
input receipts and hashes for 12 captures. Wine ran with the existing 8 GiB
data cap, and the save reader ran with the 512 MiB Node heap and 8 MiB
semi-space caps.

## Dialogue data and executable comparison

The native engine used DLG1644 from the installed DAT. The alpha import used
DLG1644 from the supplied local ZIP. A comparison of all six fields found the
same values in the 22 records covering the tested refusal, join and Wait
paths. Reply 62 selects refusal 76 at Charisma 8, reply 44 requests ordinary
admission and successful continuation 73 at Charisma 9, and reply 195 requests
Wait and continues to 211. The complete files differ at records 81, 123, 126,
and 214. [Dialogue analysis](re/ORIGINAL_DIALOGUE_AND_PARTY.md)

Pinned Ghidra evidence shows that successful admission appends the same NPC to
the active follower array and records the leader. Wait removes that entry,
retains the leader, sets the WaitHere bit, and schedules a game-time event
for ordinary untrained Sogg. The unchanged native duration table and Sogg's
prototype select two game hours. The executable's map-transition recursion
also checks the WaitHere bit before admitting a follower to the move.
[Follower rule evidence](re/ORIGINAL_DIALOGUE_AND_PARTY.md#mutable-party-ledger)

The private receipts are under `local-data/test-results/2026-12-05-alpha-party/`.
`ghidra/executable-proof.json` pins the recruitment, Wait and timer witnesses.
`ghidra-teleport/executable-proof.json` pins the map-transition branch that
reads `NPC_FLAGS` and skips WaitHere members. `wine/dialogue-comparison.json`
records the two dialogue hashes and the exact records compared. `wine/report.json`
indexes the native inputs, captures, fixture provenance and save-state readings.
