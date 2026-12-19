# Authoritative equipment

The owned Inventory workshop now supplies an armory with a sword, a fixed
two-handed axe, leather armor and a shield. Take them from the armory, equip
them from **Your inventory**, and use **Draw weapons** to change stance. Walk
while wearing them; Stand and Walk use the same server-selected loadout. The
armor class and weapon Strength penalty are computed by the server. Attack,
damage, resistance and death execution are the next gameplay work.

This is an explicitly authored mundane equipment profile for the existing
neutral character. Original item coverage, magic/effects, race and gender
restrictions, equipment script hooks and inventory grid packing require further
implementation before retail equipment can be enabled.

## Slots and ownership

| Named slot  | Original inventory location |
| ----------- | --------------------------: |
| `helmet`    |                        1000 |
| `ring1`     |                        1001 |
| `ring2`     |                        1002 |
| `medallion` |                        1003 |
| `weapon`    |                        1004 |
| `shield`    |                        1005 |
| `torso`     |                        1006 |
| `gauntlets` |                        1007 |
| `boots`     |                        1008 |

All nine slots are supported by the ledger. A ring declaration can permit both
ring slots; one instance occupies one slot at a time. Equipping another item
replaces the prior item atomically, leaving both owned in the character's
inventory. Equipment adds no item instance and does not change carried weight.
An equipped item must be unequipped before it can be put in a container.

The equipment ledger is the modern engine's representation. It retains these
original numeric identities behind named APIs. It does **not** rewrite the old
converted `Item.invLocation` field or the reciprocal owner's sparse list
indices. Those are independently validated and retained. Original save-game
serialization and exact inventory packing are separate compatibility tasks.

## Reviewed original rules

- A weapon prevents use of a shield only when both `TwoHanded` and
  `HandCountFixed` are set. This is checked in both equip orders and on restore.
- Minimum Strength does not prohibit equipping. Attack difficulty increases by
  five for each missing Strength point. A flexible two-handed weapon used with
  an offhand item has minimum Strength increased by four; a flexible one-handed
  weapon used without an offhand item has it reduced by two. Negative effective
  requirements remain valid; penalties never become negative.
- Mundane armor class is `clamp(base AC + DEX - 10 + sum(worn armor AC), 0, 95)`.
  Every worn armor slot contributes. The current neutral profile has base AC 0.
- Torso armor supplies the body armor selector and palette. Weapons and shields
  are drawn only in combat stance. The owned character restores its authored
  Coat baseline on unequip. Original actors use their original base palette and
  Underwear rule; this workshop baseline is an intentional content choice.

The supplied original headers describe the relevant fields. Ghidra analysis
of the supplied executable independently confirms `0x4655D0` (slot mapping),
`0x464D20` (wield checks), `0x465E90` (effective minimum Strength), `0x4C8430`
(Strength attack penalty), `0x43D880` (armor class), `0x465020` (drawn weapon and
shield) and `0x465AE0` (torso appearance/palette). The project and recovered
code remain private; no executable patch or original installation change is
needed. This is static evidence, not a Wine equipment observation.

The original prototype census parsed **150 Weapons and 251 Armor records** to
exact EOF. All 251 converted Armor prototypes lack original inventory-art
coverage. The old converter also omitted the damage arrays of all 150 weapons
and nonzero resistance arrays from 206 armor records. Missing arrays cannot be
interpreted as zero. Retail recovery must restore these source fields before
slot eligibility, attack damage or resistance can be claimed for those items.

## Authored catalog

`rules/Equipment.json` is captured in authoritative content identity. It is
loaded once per world; there is no process-wide gear state or hot reload.

```json
{
  "format": "openarcanum-equipment",
  "version": 1,
  "actorId": "16086.json",
  "baseArmorClass": 0,
  "items": [
    {
      "id": "Inventory workshop/Sector/0/0/Weapon/owned-workshop-sword.json",
      "slots": ["weapon"],
      "weapon": {
        "subtype": "Sword",
        "minStrength": 8,
        "twoHanded": false,
        "fixedHandedness": false,
        "damage": [3, 7],
        "fatigue": [1, 3],
        "speedFactor": 10
      }
    }
  ]
}
```

Catalogs require exact keys, bounded integers, safe selectors and unique IDs.
Bindings must resolve to verified, attainable, reciprocally owned Weapon or
Armor objects. Only declared mundane items with known nonnegative weight,
unmodified magical weight, zero magic/technology complexity and supported item
flags become transferable. Catalog data is explicit authored content, not a
fallback for missing retail metadata. `Critter.equipmentSupported: true` opts
the character in; that marker requires a valid catalog and neutral progression
profile. A valid catalog alone does not activate equipment for an unmarked actor.

Weapon definitions occupy `weapon`. Armor definitions declare their named
slot, optional `armorClassAdjustment`, and for torso optional
`appearance: { "armor": "Leather", "variant": 0 }`. Rings may declare
`slots: ["ring1", "ring2"]`. The compiled TypeScript SDK types and parser are in
[Equipment.ts](../@openarcanum/agate/src/shared/equipment/Equipment.ts).

## Authority, privacy and persistence

Clients send `equip(itemId, slot, expectedRevision)`, `unequip(slot,
expectedRevision)` or `combat-mode(enabled, expectedRevision)`. They never
submit statistics, damage, appearance or inventory balances. Commands require
the authenticated actor owner, an unused command ID, a current private view,
idle movement and an unpaused world. Slot compatibility and handedness are
rechecked before a prepared transaction commits.

The owner receives inventory eligibility, equipped slots, armor class, weapon
profile and Strength penalty in a private acknowledgement. Observers receive
only the actor's `armor`, `variant`, `weapon` and `shield` appearance selectors.
No equipment item identity or numeric statistic enters public snapshots.
Client success waits for the matching committed snapshot and loaded artwork;
late acknowledgements cannot revive a stopped or superseded session.

Public appearance projects immutable definitions and committed ledger state.
It performs no fault-prone live content validation after an ownership commit.
Commands preflight equipment bindings before mutation; private reads and save
validation remain strict. A changed weapon component cannot result in a failed
Take All response after the items were already transferred.

Current checkpoint **schema 26**, rules
`movement-doors-ownership-attributes-weight-scripts-ai-equipment-combat-travel-creation-original-regions-dialogue-party-generators-calendar-social-campaign-v32`, saves all
nine slots and stance with ownership, character build, scripts and AI. Restore
validates the entire candidate: every equipped identity must belong to the
candidate character inventory, fit the slot, appear once and satisfy handedness.
Current equipment does not restrict a valid saved loadout. Ownership, build and
equipment apply together and roll back on failure. Older saves are incompatible.
Protocol remains **3**.

## Verification commands

October 14 verification passes **970 Node tests**, **98 UI cases / 830
assertions**, strict TypeScript **7.0.2** checks across **533 authored files**,
all production builds and **2,399 private original script modules**. The native
equipment witness passes actual control input, equipped Walk/Stand, low-Strength
wielding, restored loadout, observer privacy and host lifecycle checks, with no
runtime errors or failed resource requests. The full existing Workshop and Bates
gameplay/checkpoint regressions, NPC door traversal and software WebGL pixel
checks also pass. Chromium driver/host diagnostics remain separate from those
application runtime results. Private reports are under
`local-data/test-results/2026-10-14-equipment/`.

```sh
npm test
npm run test:ui
npm run build
npm run smoke:equipment -- --show --game-lifecycle
npm run smoke:workshop -- --show --game-lifecycle
```

When running against a private Xvfb display on a Wayland desktop, unset
`WAYLAND_DISPLAY` for that process and pass `--ozone-platform=x11` through the
launcher. Otherwise Electron can select the desktop compositor and suspend
animation frames despite the private `DISPLAY`. Test reports must demonstrate
rendered frames as well as successful server commands.

Direct tests exercise all named slots, rings, handedness, low Strength, armor
class clamps, prepared actions, independent worlds and candidate restore.
Authenticated socket tests exercise armory transfers, replacement, metadata
faults, private observer boundaries, stale commands, pause, fresh-host restore
and tampered saves. Client tests cover reciprocal view validation, acknowledgement
ordering, appearance loading and teardown. Native checks use the actual controls
and floor clicks to exercise Take All, equip, draw/stow, Walk, save/load and
cleanup. The owned generator supplies distinct artwork for all 24 combinations
of body armor, weapon, shield and Stand/Walk, across eight directions.

Retail Wield On/Off and Insert/Remove script events, transformed/crippled bodies,
size/gender restrictions, cursed equipment, aptitude, resistances, ammunition,
exact grid fit and combat execution remain required follow-up work. This
equipment delivery advances the M2 roleplaying slice; it does not complete it.
