# Original defender combat skills and melee dispatch

The defending NPC's goal 19 release now invokes the original combat-skill
kernel with its own Source/Resource facts and saved RNG. It does not borrow
the attacking archer's private Native callback. Skill 2 uses the original
packed investment, governing-stat ceiling, training, forced-melee flags and
chance formula. The target's current AID and status remain Native-owned;
its previously staged flee status is retained during the skill query.

Armor uses the target's actual first-match worn slots 1000 through 1008,
including empty slots and non-Armor items. Ordinary and magic contributions
precede the outer armor-effects fold; derived Dexterity armor is separately
folded, added and clamped by the existing original kernel. Aptitude, when
reached, uses the actual actor and loaded Source sector.

Lighting uses the existing object-color owner. A missing cache runs the
original point query with authenticated Ground/Reference allocations, current
target LOCATION/offset, complete Source SEC coverage, actual sector exterior
and private palette/node lists. Only a scalar Native status tape with unchanged
pose can coexist with this query. No Native planning capability or supplied
brightness constant is manufactured. The color cache update joins the same
transaction and is included in rollback verification.

Dodge is connected through a separately initialized skill-1 invocation for
the actual recipient, preserving late status tests and saved RNG. It has not
been witnessed in this encounter: the attack misses first. Aimed, positive
Backstab, target-awareness, weapon-strength/ranged and successful-Dodge
presentation branches retain explicit unsupported ports where their genuine
services are still missing.

A new bounded Ghidra export of `4B3770`, on an independent project clone,
recovers the melee dispatch sequence. Ordinary misses select item sound 5,
play it, run immediate AI for NPC victims, then dispatch any weapon events.
Hits instead dispatch object events, prepare critical damage, apply damage,
play normal/critical sounds and evaluate the original fire-retaliation branch.
Its fixed fire value occupies damage slot 3 (native 50h). The typed driver
preserves this order; its ports grant no actor, damage or AI authority.

The actual unchanged release-entry checkpoint witnesses:

- William Radcliffe has packed Melee 0, effective skill 0, training 0 and chance 25.
- The archer's armor is 8: base 0, folded base/worn contribution 7, derived
  Dexterity contribution 1. All nine original worn slots are queried.
- The target's initial color is absent. Four light sectors and one contributing
  palette sample produce RGB `0xffffff`; original brightness arithmetic returns
  254. The color/render-word candidate is staged through its genuine owner.
- Skill rolls are 95 and 21. Special-stat 5 folds the critical-failure threshold
  10 to 10. The result is processed (`nativeReturn=1`), with flags 0: an ordinary
  miss. Dodge is skipped; the release's context flags remain `0x50000`.
- Melee selects sound 4010 for the null weapon and follows the actual server's
  muted playback policy. `4A84F0` runs on the Native archer through its own
  authenticated invocation. Combat hooks 16 and 15 use the actual attachment
  lookup. The first eligible root goal is 19, priority 3, so original `4A8570`
  defers equipment/recovery/target/dispatch work after those hooks.
- The release completes its original weapon-effect and hit-FX checks. Its
  retained null weapon produces no weapon effect; the miss produces no hit FX.
  Taunts follow the existing headless presentation policy.
- The complete miss commits. Guard flags/focus, archer flee status/reference,
  ordered hostility memory, object colors and saved RNG survive public
  save/load. Whole-operation apply/undo restores fifteen bounded projections,
  including the guard's physical flags, and retry produces the same gameplay
  trace. Only the private point-light invalidation generation increases.

This verifies a committed original-map melee miss, its queued continuation and
the reached public server frames. It does not certify a complete attack
lifecycle or general combat. Standing now commits with original ART timing and
passes whole-operation undo/retry; the NPC repeat check runs. The current
post-attack boundary is `42B090` root cleanup. Positive hit/damage, actual Dodge, armed events,
critical/reflected damage, physical fleeing and client/Wine comparisons remain
subsequent work. See [Native melee AI](ORIGINAL_NATIVE_MELEE_AI.md).
