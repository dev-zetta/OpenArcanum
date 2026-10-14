# Perception workshop

An isolated, redistributable scene for the engine's **owned perception policy**.
It contains a blue player, a burgundy pre-owned sentinel, a closed door, two stone screens
and procedural PNG artwork. No original installation is required. It preserves
the Inventory workshop's guide, scripts and companion fixtures unchanged.

After installing dependencies:

```sh
npm run start:perception
```

After building, the native scenario uses:

```sh
npm run smoke:perception -- --show --game-lifecycle
```

The module ID is `perception-workshop`, the map is `Perception workshop`, and the
player starts at `(4, 5)`. The sentinel's home is `(9, 5)`. The main barrier runs
along `x = 6`, from `y = 2` through `8`, with the door at `(6, 5)` and walkable
bypasses above and below. A separate screen occupies `(3, 6)`, `(3, 7)` and
`(3, 8)`; `(2, 8)` is a covered hiding position.

The initial closed door occludes the player. Moving north to `(4, 3)` puts a
wall in the sight line. Approach and open the door to expose the player, then
close it to lose sampled sight. The last observed tile depends on the actor's
actual position after approach; the sentinel does not read a hidden actor's new
coordinates. Retreat around the lower end of the cover through `(4, 9)` and
`(2, 9)` to `(2, 8)`. The sentinel can begin investigating its remembered tile, opening an ordinary
closed door when its authored AI packet permits it, then inspect and return.
Blocked or long routes can outlast the memory; reaching the remembered tile is
not guaranteed.
The sentinel does not attack or chase a player who remains visible.

In **Companions**, choose **Follow**, move through the doorway and close it once
both tiles are clear. A permitted sentinel can approach, open the ordinary door
and continue toward its owner. **Wait** cancels its current movement; **Patrol**
resumes its home routine. The default order is Patrol. The current door slice
is bounded to supported ordinary unlocked doors; it does not implement original
NPC lock bypass, party key sharing, jams, magic, damage, windows or closing
doors behind followers. Full integration verification for this extension is
pending.

`rules/AiProfiles.json` opts in this one instance. Its companion block assigns
actor `0`, spacing 2 and command range 32. The instance explicitly references
`Npc.aiData = 0`; `rules/AiPackets.json` contains one authored packet with
`canOpenDoors: true`. This redistributable sample is not a copied retail table. It samples actor `0` at a
range of eight Manhattan tiles every 1,000 game milliseconds. The last sighting
lasts 96,000 game milliseconds; inspection waits 16,000. Movement takes 16,000
per tile. At the shared 8× game clock these are nominally 125 ms per sample,
12 seconds of memory, and two seconds per movement/inspection step. Pause
freezes them. Investigation becomes eligible only after sampled sight is lost,
within the home leash; unseen movement cannot update the remembered tile.

This policy uses conservative tile rays, opaque walls and authoritative closed
door poses. It does not reproduce original Perception, facing, light levels,
invisibility, prowling, hostility or combat. NPC sightings and remembered
coordinates stay in server AI state; this is not a client visibility or fog of
war implementation. See [AI](../../docs/AI.md#owned-perception-and-investigation).

`generate.cts` creates all **99** data files, including three deterministic ZIP
catalogs and **35** PNG sheets. Readable map/prototype/profile JSON accompanies
the archives. Player, door and floor artwork is reused from our owned Inventory
workshop generator; sentinel and wall artwork is authored here. Regenerate with:

```sh
node examples/perception-workshop/generate.cts
```

Code, data and artwork are GPL-3.0-or-later. The manifest declares the complete
owned file set. The launcher selects this fixed module; a general external mod
loader remains future work. Current checkpoints use schema **11**, AI state
version **4**, rules `movement-doors-ownership-attributes-weight-scripts-ai-waypoints-v16`
and protocol **3**. Previous development saves are incompatible.
