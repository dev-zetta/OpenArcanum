# Combat workshop

This isolated GPL-3.0-or-later module contains only owned procedural art and authored JSON. Start it with `npm run start:combat`. It is a development encounter, not a converted retail map or a claim of complete campaign combat.

The player starts outside the sparring partner’s vision range. Inspect the nearby armory, take equipment, and approach the red-coated partner. Equip leather, a sword and a shield for the ordinary equipped encounter; the fixed two-handed axe requires a free shield slot and applies the original low-Strength penalty. Player attack requests require adjacency. The hostile partner uses the shared Utility AI and behavior tree to approach and attack.

Both characters have neutral attributes 8 and level 1. The player’s authored melee skill 12 is capped at 7 by Dexterity 8; the partner has skill 8 and bare-handed attacks. Spend the five starting character points to raise Strength to 10 and Dexterity to 11 for a stronger equipped character. The improved Dexterity raises the effective melee skill cap to 11. These authored encounter statistics remain separate from character progression. Original hit, critical, dodge, damage and attack timing mechanics remain active. The explicit `owned-mundane` critical outcome profile covers damage adjustment, stun, knockdown and knockout; retail injuries, magical effects and equipment destruction remain later work.

All twelve player armor/shield/weapon appearances support directional Stand, Walk, Attack, Hit, Unconscious and Death artwork. Animation frames visualize server state and never apply damage. Checkpoints preserve actions, RNG, life state and the once-only encounter reward.

Regenerate deterministic readable files and archives with `node examples/combat-workshop/generate.cts`. The generator reuses only the inventory workshop’s owned floor, box and movement art in memory. It does not read retail files or copy its scripts, quests, NPCs or rules.
