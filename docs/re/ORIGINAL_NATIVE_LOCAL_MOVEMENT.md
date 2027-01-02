# Native local movement

The declared native Source actor can now receive an offline local-location
request and execute original goal7, turn53 and walk5 in the existing common
animation scheduler. The Native owner remains the actor's sole movement and
current-artwork writer. This is a server engine capability; campaign scripts,
player commands and AI do not automatically acquire a new movement operation.

The hybrid AI can now [interrupt this movement for an eligible hostile attack](ORIGINAL_NATIVE_COMBAT_HANDOFF.md).
It uses the actual native priority/cleanup path and retains ongoing combat.

## Request and execution

`OriginalNativeMoveRequest.ts` implements the recovered `004341C0` request.
`requestAuthorityOriginalSourceMove` requires the actual paired World/Native
owners and a live host transaction. The current admitted mode has inactive
action accounting and an actual null Social interlocutor. Active combat-mode
accounting remains an explicit unsupported boundary.

The request creates root7 with its packed target LOCATION and signed frame40
value, then registers it through the existing allocation and event path. An
existing compatible root7 preserves its cell, child frames, opaque value and
deadline. A different destination changes only the root LOCATION and sets the
common path's changed bit; an identical destination does not reschedule it.

Goal7 plans through the actual Source planning services and original solver
limits. It initializes frame78 from the first direction before pushing turn53.
The turn uses the actor's admitted original artwork and writes frame48
separately. Walk5 uses the existing movement motor, tile crossings, collision,
placement and reference services. Arrival centers the actor and cleans up the
common goal. Cancellation performs turn cleanup through the same transaction.
Unsupported child goals and accounting branches continue to fault explicitly.

Checkpoint schema65, protocol23 and native image3 remain current. Written
`turnDirection` is an optional exact frame field; a turn53 frame requires it.
It is never reconstructed from an animation word or zero-filled when absent.
Content identity continues to reject incompatible engine/content combinations.

## Verification

The current protected executable matches eight cached Ghidra function bodies,
including request/admission, path planning, turn selection/update/cleanup and
the inactive rotation-mode gate. Each of the complete 512-byte tables for5,
7 and53 also matches. Goal7 has aliases4,3,55; the similar table for goal4 is
not substituted for it. Private primary receipt:
`local-tmp/scratch/native-local-move-root-2026-11-04/primary1638.json`.

Original-data Server runs use the genuine declared prototype17208 actor at its
loaded position, without changing original MOB/PRO coordinates or saved frames:

- Source648 restores an actual turn, reaches walking, and saves/loads the active
  walk with nonzero screen offsets.
- Source650 saves a further bounded walking segment. Source651 restores it,
  reaches destination `[84131,90218]` with offset `[0,0]`, frees its native goal,
  and passes a completed public save/load.
- Source654 verifies installed retarget undo/retry, preparation-fault rollback
  of world state and saved RNG, identical-target deadline preservation, and
  active retarget public save/load.

The runs yield between production clock frames and retain the existing memory
and time ceilings. Earlier incomplete/assertion-only probes are retained as
diagnostics, separately from completed acceptance. These are bounded headless
engine witnesses; they do not establish responsive gameplay, client pixels or
a new Wine behavior comparison.

## Remaining work

The native NPC target binding and pursuit foundation still needs a witnessed
in-range NPC attack, genuine NPC release/projectile/damage recipients, broader
path/accounting branches and campaign AI acquisition. The local-location
request does not remove the recovered solvers' distance limits or replace
weapon damage with SCRIPT60 effects. General RunTo, multiple simultaneous
combat actors and multiplayer combat acceptance remain separate work.
