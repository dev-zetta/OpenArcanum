# Owned currency workshop

Run `npm run start:economy`. The generator reuses the owned Inventory workshop
and writes its opt-in currency variant under ignored `local-data/owned-economy-workshop`.
It uses no retail files. The base Inventory workshop remains unchanged.

Use the recycler/cashier at tile `[6,7]` four times:

1. Grant 37 workshop Gold to the player.
2. Transfer 12 to the workshop box; the player retains 25.
3. Spend the remaining player pile through high-level item destruction.
4. Create a new 4 Gold pile.

Inspect Inventory after each step, then save and load. Gold quantities, cached
references, birth identities and spent tombstones belong to the authoritative
world. Private messages and inventory updates go only to the owner. The cycle
can repeat; these are authored test funds, not original character starting money.

The editable [cashier script](../inventory-workshop/scripts/currency.ts) is
compiled with TS7 alongside the other owned scripts. `rules/Gold.json` opts in
only the player and box to a modern single-cell insertion policy. Original
inventory footprints, merchants and buying/selling remain subsequent work; see
[currency and barter](../../docs/BARTER.md).

After a production build, run the desktop acceptance scenario with
`node scripts/economy-launch.cts --smoke-game --smoke-economy --show --game-lifecycle`.
It uses ordinary Use/Inspect/Save/Load controls and checks visible quantities,
spent identities and a fresh authority session.
