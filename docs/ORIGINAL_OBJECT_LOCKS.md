# Original object locks and Lock21

The engine now has the original lock/jam transitions, a saved typed Lock21
event, and a transactional flag owner for explicitly authored modules.
Portal permission uses the same recovered lock predicate.

The selected Source Native world now installs `AuthoritySourceObjectLocks` over
[verified initial Portal/Container fields](SOURCE_OBJECT_LOCK_FIELDS.md), live
References and the genuine world/ScriptEngine/Calendar tuple. Current flags feed
permission, planning, Door/Container views and atomic checkpoints. Source Door
Lock21 uses the canonical World frame writer; unchanged frame0 Containers need
no artwork mutation. Reached Container frame1, Window and off-map artwork paths
still fault explicitly. Original item-use40 and player skill14 remain unavailable.

## Verified original behavior

The supplied executable was inspected with Ghidra. Relevant entries are
`00441CF0` (lockable), `00441D40` (locked), `00441DD0` (set locked),
`00441F10` (set jammed) and `00441E90` (Lock21 callback).

| Operation      | Recovered behavior                                                                                                                                                                                                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Read locked    | Reject nonlockable objects. Busted and NeverLocked return unlocked before reading the clock. Otherwise read the hour even when Locked is absent. LockedDay applies at hours 7 through 21 inclusive; LockedNight applies outside that interval. Both timed bits together always yield unlocked. |
| Set locked     | Read the current flags. Clearing a previously set Locked bit with argument 0 queues Lock21 after 3,600,000 game milliseconds, before writing. Argument 1 sets Locked; other signed values clear it. Reread lock state afterward, including its clock query when reached.                       |
| Set jammed     | A previously clear Jammed bit set with any nonzero signed argument queues Lock21 after 86,400,000 game milliseconds, before writing. Argument 0 clears Jammed.                                                                                                                                 |
| Process Lock21 | Set Locked, clear Jammed, then close. Toggle a Portal only when currently open. For the non-Portal branch, decrement CURRENT_AID only when its current frame is 1. Return success.                                                                                                             |

The callback has no timer-origin parameter. The one-hour callback also clears a
jam; the one-day callback also locks an unlocked object. It does not run an
Unlock or Use hook, test permission or occupancy, or special-case Sticky or
MagicallyHeld. Its Portal toggle must retain the actual frame writer's effects.

Repeated unlock/jam cycles can create duplicate timers. Setting an existing jam
or clearing it does not cancel earlier events. Do not invent a cancellation,
coalescing rule or an extra `origin` field.

## Runtime ownership

`OriginalObjectLocks.ts` implements the ordered operations over synchronous,
named host ports. Its numeric data grants no Source or object authority.
`OriginalPortalPermission.ts` reuses the flag/time predicate while retaining
its original separate flag reads and Unlock ordering.

`OwnedObjectLocks.ts` owns current flags in one explicitly authored world:

- Initial declarations are copied and frozen; inherited/prototype flags are
  never the mutation destination. Only Locked and Jammed are mutable in v1.
- Every operation authenticates the actual ScriptEngine draft and defining
  object's live binding. A passive participant rechecks allocation/lifetime
  at commit after draft revocation. Same IDs in a second world confer no access.
- Repeated changes compose in one pending state. Flags, timer IDs, game clock
  and defining-owner artwork changes commit or roll back together.
- Snapshot profile `owned-object-locks-v1` stores canonical IDs/current flags
  and content identity. Restoration rejects reordered/unknown objects and
  changes to immutable bits. The containing world must coordinate its separate
  artwork snapshot and ScriptEngine restore with this prepared participant.
- Defining artwork callbacks must stage in the same draft and support undo.
  Container CURRENT_AID decoding/writing is not replaced with a guessed mask.
- Disposal revokes the flag owner. Direct calls to its timer dispatcher are
  refused; only the exact event currently dispatched by its engine is accepted.

ScriptEngine stores `{kind: 'original-object-lock', nativeType: 21, holderId}`
in its existing saved queue. It validates Portal/Container targets and the two
supported enqueue delays. The event shares sequence IDs, game time and normal
lifecycle handling with other native events and SCR calls. No actor movement
is needed to dispatch it. NULL or subsequently destroyed holders are consumed
without invoking the callback.

## Source world integration

`AuthoritySourceObjectLocks.ts` authenticates the initial native field/allocation
owner and current live Reference on operations, with a passive commit fence.
Its separate `source-object-locks-v1` snapshot contains the content/calendar
identity and current flag state. Copied owned-module data or matching IDs do not
grant Source membership. Only Locked/Jammed may change; inherited fields remain
immutable. Each world owns its own service and disposes it at teardown.

Planning captures the actual draft's pending flags and checks that exact private
state after normal draft revocation. An intervening write or rollback invalidates
the projection. Ordinary interaction policy reads committed current flags.
Inventory content eligibility continues to use the verified initial policy:
locking or jamming a container cannot make its valid contents unsavable, while
access and transfers recheck its current access policy.

The checkpoint is now **schema68 / rules100**, with protocol24 and Native9
unchanged. Source lock state is restored with scripts, references, calendar and
artwork in the coordinated checkpoint transaction. Incompatible saves are
rejected; no legacy migration is supplied. Worlds without the selected Source
owners retain explicit Lock21 refusal. These are internal host services; no
new mod SDK action or player lockpicking command is installed.

## Verification and remaining work

Sixteen lock-kernel cases cover ordered reads/writes, timed boundaries, signed
DWORD arguments, artwork-family frame extraction, duplicate events, idle dispatch,
cold restore, numeric Portal closing, late rollback, world isolation, stale
bindings, teardown, malformed saves and pending-state planning lifetimes.
Eight additional native-byte cases verify the defining Source fields. All
261 selected regression cases pass with zero skips; strict TS7 engine/test
checks, declarations and the production engine build pass.

The original 3,420-entity scene passes29 checks, seven exact public checkpoint
roundtrips across twenty views, and a fresh-host restore. It retains SCR88
immediate toggles, pending NPC Use and explicit Source item-use40 rejection.
Door Lock21 closes the actual canonical frame; frame0 Container expiry relocks
and unjams without inventing an artwork writer. Late expiry faults restore the
queue and all twenty views. Invalid immutable saved flag bits are refused.
Diagnostics are empty and teardown is clean. The controlled overdue-save test
is not a witnessed full-hour simulation or ordinary player input.

Primary exports are in `local-data/research/2026-11-07-source-lock-state/attempt1`;
current guarded receipts are `2026-11-07-source-lock-state3317-native*` and
`2026-11-07-source-lock-state3315-qa.json` in `local-data/test-results/`.
The retained failed3305 run exposed current jam/access state being used for
structural inventory validation;3307 verifies the corrected separation.

Remaining integration includes the defining Container current-AID/motion-offset/
render/redraw writers for frame1 closing, Window/off-map artwork, genuine
per-actor item-use ownership, skill14 effects, crime/witness notifications, Fate,
player targeting and Wine/rendered acceptance. No performance gain is claimed.

The socket holdout also verifies target retirement during an approach. Fixture
retirement clears tile/sector membership before releasing the entity; script
presentation lists check live registration before reading pooled components.
The earlier3310-3313 failures are retained, including the captured frame stack.
