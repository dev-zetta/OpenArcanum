# First alpha source import

The first stage extracts local original-game resources for the planned Shrouded
Hills route. The reference profile `shrouded-hills-reference-1074-v1` uses the
supplied installation whose `Version.txt` reports 1.0.7.4. The command verifies
the specific executable and six archive hashes. Other editions and patch sets
need their own verified profiles. [Reference installation](ORACLE.md)

## Clean import for the alpha route

Install the checkout's dependencies with `npm ci`. From the project root,
give the importer your original installation and a new directory under an
existing parent. Keep the result under ignored local storage.

```sh
npm run import:alpha-world -- --game ../Arcanum --out local-data/alpha-import
```

The command stages the fingerprinted installation, converts both alpha
regions, compiles the four route scripts, and assembles and verifies the
world with sector audio. It builds the converter and scripting API, and
stores intermediate files in project-local scratch.

- `world/` is the runtime data directory. Its manifest lists the size and
  hash of every payload file.
- `source-manifest.json` records the original inputs and their winning
  archive members or loose files.
- `import-receipt.json` records the input, region and world identities, the
  verified payload count, the dependency lockfile hash, and the Node version.
  The importer publishes it after verifying the world.

Existing output directories are refused. A handled failure removes the
new output directory and reports the failing stage. After an interruption,
use a new directory if the interrupted output has no receipt.

Run the loopback route against the new world to verify scripted travel and
audio.

```sh
npm run benchmark:alpha -- \
  --data local-data/alpha-import/world \
  --out local-data/test-results/alpha-import-route.json
```

For the desktop startup command below, use `local-data/alpha-import/world`
as `OPENARCANUM_DATA_PATH`. The manual stages remain available for inspecting
conversion output or editing scripts.

On 2026-11-26, two fresh imports from the pinned local installation produced
byte-identical directories, including the manifests and receipts. Each staged
32,993 resources and verified 8,932 runtime files. The checks also confirmed
that an existing output directory was refused and an unsupported executable
left no candidate behind. The generated world passed all 65 route crossings
and a temple checkpoint reload in a fresh authority process. The replay
verified all 17 served audio tracks and reported zero authority errors.
Local receipts are under `local-data/test-results/2026-11-26-alpha-clean-import/`.

## Save and restart the desktop travel route

The normal desktop launcher enables Save checkpoint and Load checkpoint
for an imported alpha world. It stores one slot per world manifest at
`local-data/saves/alpha-<manifest-sha256>.json`. Byte-identical imports
share the slot. Set `OPENARCANUM_ALPHA_SAVE_DIR` to use a different local
directory.

Use the travel world to enter the Panarii temple, save there, and quit.
After launching the same world and starting the local game, select Load
checkpoint. The renderer should return to the temple with silence. Use
the temple exit to return to Shrouded Hills.

```sh
npm run benchmark:alpha-desktop -- --travel-restart --xvfb \
  --data local-data/alpha-import/world \
  --out local-data/test-results/alpha-travel-restart.json
```

The desktop regression sends mouse input to the actual sprites and
checkpoint controls. It pans the viewport to locate each sprite, verifies
both process exits, and uses a temporary save directory.

For the native melee preset, launch the imported melee world with
`--source-pc-walk`. Enter the temple using its scenery, then pause before
saving or loading. The town encounter stays in Shrouded Hills. The overlay
snapshot follows the active map and publishes only actors on that map.

```sh
npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --travel-restart --xvfb \
  --data local-data/alpha-import/melee-world \
  --out local-data/test-results/alpha-native-temple-restart.json
```

This replay lands a melee hit, saves inside the temple, and returns to town.
A fresh Electron process loads the same temple checkpoint and exits to town
again. The replay checks the map and script epochs, overlay membership, the
defender’s saved vitals, and the checkpoint file hash.

## Add the verified Shrouded Hills melee encounter

Pass the existing local independent-melee content directory to build a second
preset from the same clean install. The donor supplies previously converted
combat artwork, campaign dependencies and two reviewed script modules. The
import rebuilds the actor catalog from the fresh mobile aggregates and SECs,
and binds the fixed opponent, NPC artwork, lighting, terrain and merchant
inputs to that world. The receipt records the hashes of both verified payloads.

```sh
npm run import:alpha-world -- --game ../Arcanum \
  --melee-content local-data/worlds/arcanum-independent-melee-2026-11-18-v1 \
  --out local-data/alpha-with-melee
```

Use `world/` for the temple round trip. Use `melee-world/` with the desktop's
`--source-pc-walk` option for the adjacent unarmed encounter. The preset starts
beside the original opponent in town. Ready fists and use **Attack selected
opponent** in the combat panel. This preset also supports the temple entrance,
return and checkpoint restart.

```sh
OPENARCANUM_DATA_PATH=local-data/alpha-with-melee/melee-world \
  npm run start:built -- --source-pc-walk

npm run benchmark:alpha-desktop -- --melee --xvfb \
  --data local-data/alpha-with-melee/melee-world \
  --out local-data/test-results/alpha-melee-desktop.json
```

Add `--profile` to record the local authority CPU profile. Private display
mode uses software WebGL for the encounter's map lighting. The benchmark
uses the ordinary desktop controls and observes unseeded attack outcomes.

### Run the dialogue, dagger and temple route

Add `--dagger-content` to the import to use the verified dagger artwork and
native item services. This development preset starts beside the original
ground dagger at `[84209, 90231]`. The import uses the installed dagger instance,
inventory artwork and effect table. It retains the imported dialogue programs
for William Radcliffe and Sogg Mead Mug from the local melee world. The
assembler verifies Sogg's original SCR attachments against the staged
installation and binds his standing artwork to the imported actor.

```sh
npm run import:alpha-world -- --game ../Arcanum \
  --melee-content local-data/worlds/arcanum-independent-melee-2026-11-18-v1 \
  --dagger-content local-data/worlds/arcanum-independent-dagger-playable-2026-11-18-v1 \
  --out local-data/alpha-campaign

npm run benchmark:alpha-desktop -- --melee --melee-seed 92 --travel-restart --campaign --xvfb \
  --data local-data/alpha-campaign/melee-world \
  --out local-data/test-results/alpha-campaign-desktop.json
```

In the game, select the dagger under **Ground items**, pick it up and equip it.
Talk to William Radcliffe and complete the conversation about the crash and
the ring. Draw the dagger, attack William, then stow it. Talk to Sogg and ask
him to join. After his refusal at Charisma 8, spend one point on Charisma in
the Character panel and ask again. Once he joins, use his dialogue to ask him
to wait in town. Travel to the temple, pause and save inside. Load there and
return to Shrouded Hills. The replay reloads a second time in a fresh launch.
It checks the original dialogue flag and attachment, the weapon slot, the
encounter damage, the Charisma purchase and Sogg's waiting membership and town
placement. Older verified dagger imports without Sogg's manifest entry run
the original William and temple replay.

Run the same route headlessly through the owner protocol. The replay runs
the client separately from the desktop's Node-only authority runtime. It
advances the simulation in 25 ms steps for turns and strikes and 100 ms steps
for movement approaches. A fresh client and authority load the same checkpoint
for the second half of the replay.

```sh
npm run replay:alpha-campaign -- \
  --data local-data/alpha-campaign/melee-world \
  --out local-data/test-results/alpha-campaign-headless.json
```

Add `--profile` and choose a separate output JSON to capture authority CPU
profiles for both desktop launches. The desktop benchmark writes a series of
`save` and `load` CPU profiles near the receipt. Each timed tick records its profile
part and start offset in milliseconds. Run the command again without this
flag for live p95.

## Stage the original game manually

From the project root, pass the original installation and a new output directory.

```sh
npm run stage:alpha-source -- --game ../Arcanum --out local-tmp/scratch/shrouded-hills-source
```

The command reads the archive directories, resolves Windows-style names
case-insensitively, and applies the declared mount order. Later mounts supply
duplicate names.

1. `tig.dat`, then `arcanum1.dat` through `arcanum3.dat`
2. Loose `data/` files
3. `modules/Arcanum.dat`, then `modules/arcanum.patch0`
4. Loose `modules/Arcanum/` files

It stages shared artwork, tiles, sound, prototypes, rules, text, scripts and
dialogue. Map resources are limited to `Arcanum1-024-fixed` and `Shrouded Hills-Panarii Temple Lev 1`.
The stage validates both map registry entries and map properties and checks that
each map has sector data. Paths are normalized to lowercase. `source-manifest.json`
records input fingerprints, the winning archive entry or loose source and the
size and SHA-256 of each output. Keep the output in ignored local storage.
The stage retains the installed native mobile aggregates for both maps when
present, and checks their exact SHA-256 hashes. Region conversion requires
the matching aggregate. [Pinned map inputs](../scripts/import/alpha-source-profile.mts)

An unsupported executable, archive, patch or archive ignore list produces an
error. The output must be a new directory outside the original installation.
On a handled extraction failure, the command removes the directory it created.
If a process interruption leaves a partial directory, choose a different path
for the next run.

## Verified on the local installation

The initial stage produced **32,991 files**, with every size and SHA-256 checked
by an independent pass. A second clean stage produced the same manifest bytes.
The stage including both native mobile aggregates produced **32,993 files**.
The map list identifies
`Arcanum1-024-fixed` as runtime map 1 and the temple as runtime map 18. All 13
staged sectors in the development fixture's region decode with the shared reader.

An exact-byte comparison found that 7 of the 12 retained Shrouded Hills sector
files differ between this installation and the existing development fixture.
The selected fighter's source bytes match. The recovered dagger differs in
the overlay array's serialized bitset identifier. Its overlay values agree.
These findings make rebuilding the runtime and its checkpoints
from the declared source profile part of the alpha work. The old fixture remains
the control for gameplay comparison.

## Convert the two alpha regions

Use a new output directory per map. Restage older source directories so the
manifest includes both native aggregates.

```sh
npm run convert:alpha-region -- --source local-tmp/scratch/shrouded-hills-source --out local-tmp/scratch/shrouded-hills-town --map town
npm run convert:alpha-region -- --source local-tmp/scratch/shrouded-hills-source --out local-tmp/scratch/shrouded-hills-temple --map temple
```

The command validates the staged hashes of every consumed file. It emits map,
sector, object and prototype JSON, a source census with its exact raw
dependencies, script-binding metadata, and indexed PNG atlases with JSON frame
metadata. The town supplies a development preset from original PC prototype
16086 with an empty starting inventory, the route's spawn and the original
Stand, Walk and Run atlases. `conversion-manifest.json` binds the output files to
the staged source manifest.

| Region                  | Sectors | Decoded mobiles | ART resources | Output files |
| ----------------------- | ------: | --------------: | ------------: | -----------: |
| Shrouded Hills          |      12 |           7,417 |           758 |        8,443 |
| Panarii Temple interior |       1 |              22 |           240 |        1,308 |

Both regions use native aggregates and the existing native inheritance path.
Three town Food instances retain their type and their Generic prototype 15095.
One previously reviewed unlisted weapon retains its exact source identity and
ownership exception. [Native ground source census](re/ORIGINAL_GROUND_SOURCES.md)

## Import and build the temple route scripts

```sh
npm run import:alpha-scripts -- --source local-tmp/scratch/shrouded-hills-source --out local-tmp/scratch/shrouded-hills-scripts
npm run build:types
npm run build:engine
npm run local -- node scripts/build/build-game-scripts.mts --source local-tmp/scratch/shrouded-hills-scripts/src --output local-tmp/scratch/shrouded-hills-scripts/dist
```

The import converts SCR1321 and SCR1322 and the temple tile script SCR2606 with
its delayed dependency SCR2605. The generated TypeScript is editable.
Re-importing identical source preserves edits. A changed import goes into a
candidate directory for review. [Scripting](SCRIPTING.md)

## Assemble the alpha world

```sh
npm run assemble:alpha-world -- \
  --town local-tmp/scratch/shrouded-hills-town --temple local-tmp/scratch/shrouded-hills-temple \
  --scripts local-tmp/scratch/shrouded-hills-scripts/dist --audio-source local-tmp/scratch/shrouded-hills-source \
  --out local-tmp/scratch/shrouded-hills-world
```

The assembler checks that both regions share the same staged source manifest,
verifies every included file's size and SHA-256, and rejects conflicting
suppliers for a path. It emits `alpha-world-manifest.json`, merges the recovered
script attachments, and declares both maps for the authority to load and verify
their native sources. The town is the entry map. With `--scripts`, it installs
the hash-checked modules and enables the original Use attachments on both
entrances and the temple return object. The runtime reads the tile attachment
from SEC. The route uses those scripts and leaves the generic exit list empty.
Omit `--scripts` to build geometry for inspection.

The assembler writes `rules/Movement.json` for ordinary movement. For the
current development preset, one tile uses one cycle of the imported unarmed
Walk atlas. Its 10 frames at 17 fps give 588 ms per tile. The server uses that
duration for walking and interaction approaches, and the client interpolates
from the server's snapshots. This is the alpha pacing policy. Native movement
goals still use their own animation deltas and timing.

With `--audio-source`, the assembler reads the sound settings from all 13
retained original sectors. It copies the referenced PCM from the same stage
and enables the start-hour calendar from the original GameInit. The alpha
uses the occupied sector's settings as presentation defaults. Explicit
script requests can override those defaults. [Sound scheme scope](re/ORIGINAL_SOUND_SCHEMES.md)

To boot the authority with this world:

```sh
npm run build:engine
npm run local -- node @openarcanum/agate/dist/authority.cjs \
  --data-path local-tmp/scratch/shrouded-hills-world --map-id Arcanum1-024-fixed --port 0
```

The geometry-only candidate contained **8,897 files**. In a local loopback replay,
the authority loaded both maps and the player walked from `[84191, 90237]` to
`[84191, 90236]`. The schema 91 checkpoint restored the destination after a
full process restart. Compact JSON kept the checkpoint within the existing
32 MiB limit.

The scripted candidate contained **8,909 files**. A second loopback replay
used one entrance to reach temple `[83, 98]`, saved, exited and loaded on a
fresh authority process. It used the original return object to reach town
`[84178, 90220]`, then reached the temple from the other entrance. The run
reported no authority errors. The initial approach and Use took about
63 seconds from the development spawn on the local test machine.

The audio candidate contained **8,931 files**. A loopback replay verified
the hashes of all 17 served WAVs, town music and village ambience at hour
15, silence inside the temple, and town playback selection on return.
Reloading the temple checkpoint selected silence again. Observers received
no sound selection.

## Start the desktop client

```sh
npm run build:desktop
npm run build:ui
OPENARCANUM_DATA_PATH=local-tmp/scratch/shrouded-hills-world npm run start:built
```

Choose **Start local map**. The app uses the imported town as its entry map,
loads the compiled script manifest from the candidate, and uses the built-in
game panels with the converted regional terrain atlases. A Linux Electron
smoke used the start button and the client Use commands to render Shrouded
Hills, enter the temple at `[83, 98]` and return to `[84178, 90220]` with the
same authority process. Both town audio loops played after a keyboard gesture,
stopped inside the temple, and resumed on return. The renderer reported no
errors. The test muted physical output.

Keep the staged and generated files local.
[First alpha milestones](FIRST_ALPHA.md)
