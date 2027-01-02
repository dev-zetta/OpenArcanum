# Character creation workshop

This GPL-3.0-or-later module starts an owned expedition with an actually created character. It reuses the Travel workshop's two maps, real items, quests, combat, scripts and checkpoint scenario in memory. Its two editable waystones also exercise destination Wading and private townmap discovery for the created character, using independently authored source bytes.

It inherits the travel workshop's complete owned MapList/JMP suppliers and
`rules/OriginalJumpPoints.json`: camp `[3,1]` jumps to expedition `[3,9]`,
expedition `[3,10]` returns to camp `[3,2]`, and camp `[1,10]` uses the native
current-map destination **-1** to reach wet `[12,10]`. MapList keys **5000/5001**
correspond to runtime IDs **1/2**; raw positions transpose once from the original
axes. The existing authored exits and waystones remain available. These are
independently authored bytes, not copied retail exits. See the
[source-backed jump delivery](../../docs/re/ORIGINAL_JUMP_POINTS.md) for the
headless checks and visible travel-workshop verification scope.

The catalog offers eight gameplay race identities and twelve legal race/gender combinations. Each combination has its own owned portrait and a checked body binding. Human and Half Orc use the Human body; male Elf and Half Elf use Elf, their female bodies use Human; Gnome and Halfling share Gnome; Dwarf and Half Ogre have their own bodies. This reflects the original physical artwork mapping without distributing its graphics. The six owned body/gender families have different alpha silhouettes and support every workshop outfit, weapon, shield, direction and conscious, attack, hit, unconscious and death pose.

All artwork comes from procedural owned generators. The sprites are development illustrations, not converted original game assets. Retail portraits, background descriptions and datasets stay private. The first playable creation scope supports no significant background; indexed original backgrounds with unsupported effects remain unavailable. Original starting cash, item grants and the shopping phase are not yet implemented.

All sixteen purchased skill ranks and the raw technology counter start at zero.
Racial skill modifiers remain separate. Combat reads the created character's
current Melee and Dodge values from progression, including governing attributes
and purchased ranks; it grants no fixed Melee 12 / Dodge 2 baseline.

For the Human, Half-Orc or Half-Ogre example, allocate one point to Dexterity
during creation and accept with four points unspent. In Character, buy two
Melee ranks and two Dodge ranks. Dexterity9 permits both second ranks; at
Dexterity 8 they exceed the native governing-stat cap. The resulting effective
values are 8/8 for Human or Half-Ogre and 10/10 for Half-Orc because of its racial
modifiers. Other races have different starting attributes and effects, so check
the authoritative skill rows before spending.

Accept the guide's relic quest, equip real armory items, defeat the guardian,
and return its relic for the existing total of 300 XP. Rewards do not grant a
level in this short expedition. Save/load across maps to retain creation
identity, racial/gender effects, purchased ranks, technology points, equipment
and the same real objects. This profile enables skill purchases; active actions
for the other fourteen skills remain separate work.

Regenerate with `node examples/creation-workshop/generate.cts`. The generator reads only existing owned generator functions, never retail data or another fixture's output files. Normal builds compile the shared editable scripts into ignored runtime output.
