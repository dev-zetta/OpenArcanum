# Original NPC witness perception

The defender's release now runs the existing `4AF260` sight and `4AF470`
hearing kernels for an actual nearby witness and either actual combatant.
This reuses their native numeric costs and evaluation order. Zero means the
subject was detected; both costs must be nonzero for the witness to skip its
response as unperceived.

The Resource service already had a read-only Source-NPC HP policy. It now
captures optional fatigue and Perception terms at the same genuine initial
allocation. Parsed ordered effects supply effective CN, WP, level and PE;
the verified fatigue formula and special modifiers supply maximum fatigue.
PE retains the native 1..20 bounds. This supplies no canonical resource,
combatLife projection, mutable effect, damage or status-write ownership.

The actual planning reservation selects the unbound Source actor and pins
its current Source documents, Manager allocation, raw stats and fatigue
operands. Fatigue/PE reads are allowed only during that reservation's unsealed
body. Added observations join its existing preparation/apply/undo validation.
Missing initial projections remain unavailable even if equal fields appear
later. Changes to observed CN, PE or fatigue invalidate the reservation.
The existing HP-only result shape remains unchanged.

Facing reads ordinary component-owned Critter art only after the World rules
out a separate Native motion/rotation or AI writer. Every current visual
selector must match the packed current AID; an obsolete raw word beside
changed selectors is rejected. Position comes from the actual component's
signed tile coordinates. Combatants retain their existing canonical readers.

Sight and sound paths use the actual Editor geometry service and immutable
Source terrain from the genuine Server factory. Reading terrain grants no
active Native body, callback, planning-scene or actor-write capability.
The native maximum-PE flag is PE greater than 19. Prowling chance/modifier
branches still require their own services; they are not replaced with zero.

The real unchanged-checkpoint replay witnesses the guard with effective PE
11 and fatigue 44/48, after its actual Source effects. The archer is in
direction 3 from the guard's current rotation 4. Sight uses a clear ray with
cost 0 and returns 0. The original alert driver therefore skips hearing and
runs the guard's `4AA620` threat response. Its combat mode, flags, hook and
focus are now staged through actual World/Social owners. The full release
then reaches the archer's separate last-attacker writer. See
[Original NPC witness threats](ORIGINAL_NPC_WITNESS_THREATS.md).
The guard remains outside the canonical Resource ledger throughout.

Public save/load, all thirteen bounded fault-rollback projections and server
teardown pass. The sight result is real-map evidence. Hearing is wired and
its pure arithmetic is tested, but it is not witnessed in this scene. A
committed threat reaction, committed release callback, outgoing NPC damage,
ordinary full-frame combat, client pixels, Wine parity and performance remain
unproven. Existing Ghidra exports were compared with the protected executable;
no new Ghidra or Wine run was needed for this slice.
