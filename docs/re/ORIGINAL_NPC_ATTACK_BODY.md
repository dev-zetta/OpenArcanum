# Original defending-NPC attack animation

Catalog-backed defenders now publish their actual body frames. Previously the
server supplied only a direction-only pose for these actors, leaving clients
in their imported standing animation during a counterattack. The public body
uses the existing actor word owner and verified combat catalog, including its
standing clip and original missing-art substitutions. Observer snapshots carry
the same committed frame; gameplay goals, targets and skills remain private.
Protocol 28 and content rules 103 reject incompatible clients/checkpoints.

Client tests exercise real Manager/Scene/Sprite/Pixi acquisition for Critter
and UniqueNpc bodies, every declared direction/frame, terminal death frames,
missing-art aliases, cache reuse, asynchronous retirement and Source-selector
preservation. Death artwork support is preparatory: the live NPC death,
corpse/loot and death-checkpoint lifecycle is still incomplete and retains
explicit transactional faults for operations without their defining owners.
The [defender combat exit](ORIGINAL_NPC_COMBAT_EXIT.md) now clears combat mode
and restores the standing body through that same canonical word owner; the
remaining death lifecycle is still unfinished.

The following earlier strike-frame witness describes its original bounded
acceptance; it does not by itself establish complete combat or pixel parity.

The current original-data check loads 3,420 entities and uses an owned native
movement/attack request with the actual 6117 bow. A genuine projectile hit changes
William Radcliffe's HP from 55 to 52. His counterattack publishes frame 1 of the verified
9-frame, 15-FPS Default Attack clip, with the same AID as the canonical actor
owner. Earlier and active-fight checkpoints restore that public body exactly;
another real async frame then advances the restored encounter. The setup is
explicitly authored; this is not a natural campaign provocation or pixel/Wine
parity claim.

This check also exposed a terrain-restore omission for projectiles born after an
earlier save. Terrain snapshots now use the projectile factory's genuine retained
birth partition and construction wading, including the exact restore registration.
It grants no exemption to a named or ordinary missing object. Rewinding preserves
retained allocations and the separately monotonic projectile identity floor.

The enrolled defending NPC uses the original `432700` begin and `432990`
update kernels on its own authoritative goal 19 payload. The original-map
witness reaches William Radcliffe's strike frame. The [release prefix](ORIGINAL_NPC_ATTACK_RELEASE.md)
now constructs its attack context and enters the original nearby-NPC alarm;
outgoing retaliation damage remains unimplemented.

Begin reads the real frame `+48` artwork, status, worn weapon and attack cost.
Realtime action accounting follows the original bypass. Frame timing uses
fresh authenticated NPC DX, native race and ordered stat effects, the original
Speed11 and ART timing kernels, and the real weapon query. The current slice
supports the null weapon's native speed 10. Equipped weapon speed, item spell
triggers and populated weapon effects remain explicit unsupported operations.

The NPC stat facts come from the existing Resource armor-source recipe, which
already authenticates the initial DX/race/effects. This grants no Source17208
motion role. The Speed11 minimum and maximum are 1 and 100 in the protected
executable's tables at `005B51C0` and `005B5230`; the maximum lookup still reads
native race. Timing is stored in the interpreter and synchronized into common
scheduler scratch.

Begin preserves the saved RNG draw for voice selection and the headless audio
policy. Equipment notification visits all nine actual worn slots and leaves
the defender's real native handle in the shared trigger-source pair when no
items are worn. The null-weapon effect path goes through its original kernel.

Each body word write requires a transient claim from the actual selected
`432700` or `432990` invocation. The actor owner checks the World, actor and
transaction before using it. Consumed Source reads accept only the genuine
pending writer's before/after words; the exception expires at seal/discard.
Selection and body claims remain distinct. Equal begin words still invalidate
presentation without incrementing the word revision.

Original `502BC0` / `502B50` / `502C40` use the same five frame bits for artwork
families 2, 12 and 13. The pure frame helper now handles all three, including
signed native words. Actual frame counts and motion deltas come from captured
ART. This slice accepts only a reached zero motion delta; nonzero motion still
requires the defender's physical movement owner.

Repeated incoming hits exposed two integration defects. Social transactions
now project the native impact actor's admitted NPC flag mask into its live
flag set, including `Fighting`; other actors retain their prior permissions.
The server also joins genuine actor control receipts with no word writes into
projectile frames. Actual word-writing receipts retain their existing exact
combined presentation tape requirements.

The realtime immediate-AI prefix now invokes the actual combat attachments in
native order, slot 16 then slot 15, before the priority gate. An exact private
immediate-AI claim identifies the defender and its current Source focus.
William Radcliffe's two slots are empty in this witness. Populated scripts, a different
or null focus, turn-based hooks and party-changing effects need further coverage.

The private real-map witness resumes an unmodified, genuine selected-attack
checkpoint. It verifies begin and first-update complete apply/undo/retry, a
repeated incoming hit's complete apply/undo/retry and live flag projection,
all six frame advances, and public save/load after begin and at the strike.
William Radcliffe reaches AID `D0318501` (frame 6), retaining a 66 ms interval in both
payload and common scratch. Unsupported release rolls back thirteen bounded
state projections exactly. This is a paused-host, manually stepped scheduler
witness; it does not establish ordinary full-frame retaliation, client pixels,
Wine parity or performance.

The existing Ghidra exports for begin, update, frame advancement and immediate
AI were checked against the protected executable's actual bytes. No new Ghidra
or Wine run was needed for this slice. The release-prefix follow-up reaches the additional witness
status boundary described in [Original NPC attack release](ORIGINAL_NPC_ATTACK_RELEASE.md).
Witness reactions, recipient ownership, outgoing damage, cleanup and normal
gameplay validation remain subsequent work.
