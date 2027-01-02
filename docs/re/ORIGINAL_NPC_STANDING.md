# Original NPC standing and repeat checks

Current continuation: the defender root cleanup now passes its real Source
apply/undo/retry gate. Empty-stack cancellation and post-interrupt behavior remain
open. See [NPC root cleanup](ORIGINAL_NPC_ROOT_CLEANUP.md).

The defender's goal-19 `42BD40` callback now uses the original operation order:
read the selected row's literal animation argument, transform the current AID,
select frame zero, check ART existence, install the word, store frame+48 and
read ART timing. Successful metadata sets the interval to unsigned native
`1000 / fps`; metadata failure reports the error and uses 100 ms. Missing ART
does not install a word or change timing. A zero FPS value remains a fault.

`OriginalActorAnimationSelection` contains this numeric control flow. It grants
no actor, word, damage or scheduling authority. The actual World callback
requires the selected defender event and frame; its existing private body-word
claim authorizes only the genuine ActorAnimation owner in that same draft.
The current combat catalog already contains the required original standing
clip. No artwork declaration, save field, actor position, clock, RNG or flag
was modified to reach this branch.

The unchanged original-map encounter witnesses the current word changing from
`0xd0320501` to `0xd0300001`. Actual binary-validated standing metadata supplies
5 FPS and the frame interval becomes 200 ms. Frame+48 stores the installed
word. Whole-operation apply/undo restores all fifteen bounded state projections;
retrying the same selected event produces the same VM state. HP/fatigue remain
unchanged. This demonstrates server state and timing, not client pixels.

The subsequent `429760` repeat query preserves original laziness. Combat mode
is read first, then `40DA20` checks the actual object's native type. This NPC
returns false before any PC auto-attack, target-status or turn-accounting
backend is used. The complete numeric driver's other branches already have
owned tests; this adapter does not manufacture a PC policy or a repeat command.

The public server replay still accepts fourteen 16 ms frames, then reaches
the next `42B090` root-cleanup dependency after standing and the NPC repeat
query. The dedicated selected-event diagnostic also verifies fifteen-view
rollback of that unsupported cleanup operation. Its original-clock-only
continuation is not presented as a publicly restorable full-server checkpoint:
the modern AI clock must advance with the complete public server pipeline.
The public clock-entry checkpoint and its replay remain the valid resume path.

Root cleanup needs the defender's actual standing/concealment word reset,
screen-offset reset/invalidation and genuine animation slot lifecycle. AID
ownership alone does not establish screen-offset or movement permission. The
VM also retains an inactive post-interrupt continuation before final retirement;
the existing active-frame assumptions must be replaced with the correct
lifecycle rather than skipping cleanup or freeing the slot early. Post-interrupt
fidget/AI work needs the corresponding real owner when reached.

Physical fleeing, full attack retirement, positive defender hit/damage, actual
Dodge, populated effect/script coverage, client/Wine parity and performance
remain subsequent work. Cached Ghidra exports for `42BD40`, `429760` and
`40DA20` are byte-checked against the protected executable. No new Wine or
Ghidra run is claimed for this slice.
