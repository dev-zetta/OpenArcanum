# Combat workshop

This isolated GPL-3.0-or-later module contains owned procedural art, authored JSON and editable TypeScript. Start it with `npm run start:combat`. It is a development encounter, not a converted retail map or a claim of complete campaign combat.

The player starts outside the sparring partner’s vision range. Inspect the nearby armory and take equipment. Equip leather, a sword and a shield for the ordinary equipped encounter; the fixed two-handed axe requires a free shield slot and applies the original low-Strength penalty. Click the red-coated partner or choose **Attack** to walk into melee range and strike once. **Cancel** stops the approach or cancels a strike before impact. Pause freezes movement; finish or cancel the approach before Save/Load. The hostile partner uses the shared Utility AI and behavior tree to approach and attack.

Both characters start with neutral attributes 8 and level 1. The player now has zero purchased skill ranks and five Character Points. Spend one on Dexterity, two on Melee and two on Dodge for DX 9 and effective Melee/Dodge 8. The partner retains its authored melee skill 8 and bare-handed attacks. The player's active skill profile takes precedence over the fallback Combat.json values; those values grant no invested points. All sixteen ranks are purchasable, but active actions for the other fourteen skills remain unfinished. A technical rank also increments raw Technology Points; save/load and rewinding restore that counter with the build. See [skill rules and boundaries](../../docs/CHARACTER_SKILLS.md).

Original hit, critical, dodge, damage and attack timing mechanics remain active. The explicit `owned-mundane` critical outcome profile covers damage adjustment, stun, knockdown and knockout; retail injuries, magical effects and equipment destruction remain later work.

All twelve player armor/shield/weapon appearances support directional Stand, Walk, Attack, Hit, Unconscious and Death artwork. Animation frames visualize server state and never apply damage. Checkpoints preserve actions, RNG, life state and the once-only encounter reward.

The sparring partner has `staggerOnHit` enabled in `Combat.json`. Losing health or fatigue to a melee hit interrupts its current swing and briefly prevents movement and attacks. The stagger is saved per actor and expires after 1,600 game milliseconds. A module can enable this reaction on individual actors.

At 35% health or less, the partner falls back to its starting post. It holds that tile and can defend against a visible opponent in melee reach. Healing above the threshold restores normal pursuit once it has returned. Module authors can set `combat.retreatAtHealthPercent` per NPC in `AiProfiles.json`.

For a sparring partner who waits for the player to land the first damaging hit, add `"retaliateForGameMs": 7200` to its `combat` profile in `AiProfiles.json`. An actual health or fatigue loss from the configured opponent starts or refreshes that NPC's window. The NPC still needs a valid sighting and follows its usual retreat and leash rules. When time runs out, it finishes any swing already underway and stops initiating attacks against that opponent. A pause freezes the remaining time, and save/load preserves it.

Use the recovery station at **[2,7]** after combat to restore health and fatigue. Its [TypeScript script](scripts/recovery.ts) reads the authoritative deficits and heals them in one transaction, with a private message and saved use count. A full-stat use grants nothing. Checkpoints can preserve recovery or rewind the wounds and use count. This free owned station tests the shared resource APIs; retail potions, resting and natural HP recovery remain unfinished. See [health recovery](../../docs/HEALTH_RECOVERY.md).

Regenerate deterministic readable files and archives with `node scripts/with-local-tmp.mts node examples/combat-workshop/generate.cts`. The generator reuses only the inventory workshop’s owned floor, box and movement art in memory. It does not read retail files or copy its scripts, quests, NPCs or rules.

Run `npm run build:scripts` after editing the station. Normal builds compile it into ignored output and preserve the editable TS.
