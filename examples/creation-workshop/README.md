# Character creation workshop

This GPL-3.0-or-later module starts an owned expedition with an actually created character. It reuses the Travel workshop's two maps, real items, quests, combat, scripts and checkpoint scenario in memory.

The catalog offers eight gameplay race identities and twelve legal race/gender combinations. Each combination has its own owned portrait and a checked body binding. Human and Half Orc use the Human body; male Elf and Half Elf use Elf, their female bodies use Human; Gnome and Halfling share Gnome; Dwarf and Half Ogre have their own bodies. This reflects the original physical artwork mapping without distributing its graphics. The six owned body/gender families have different alpha silhouettes and support every workshop outfit, weapon, shield, direction and conscious, attack, hit, unconscious and death pose.

All artwork comes from procedural owned generators. The sprites are development illustrations, not converted original game assets. Retail portraits, background descriptions and datasets stay private. The first playable creation scope supports no significant background; indexed original backgrounds with unsupported effects remain unavailable. Original starting cash, item grants and the shopping phase are not yet implemented.

Create a character, accept the guide's relic quest, equip real armory items and spend the five starting Character Points. Strength +2 and Dexterity +3 prepare the existing encounter without changing its critical profile or giving free points. Defeat the guardian, return its relic for a total of 300 XP, and save/load across maps. Creation identity, portrait, racial/gender effects, purchases, equipment and the same real objects must survive the entire expedition.

Regenerate with `node examples/creation-workshop/generate.cts`. The generator reads only existing owned generator functions, never retail data or another fixture's output files. Normal builds compile the shared editable scripts into ignored runtime output.
