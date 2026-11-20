# First alpha source import

The first stage extracts local original-game resources for the planned Shrouded
Hills route. The reference profile `shrouded-hills-reference-1074-v1` uses the
supplied installation whose `Version.txt` reports 1.0.7.4. The command verifies
the specific executable and six archive hashes. Other editions and patch sets
need their own verified profiles. [Reference installation](ORACLE.md)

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
The native town mobile aggregate is retained when present at
`modules/Arcanum/maps/qrmvs-420-1zjcnpgN`. Its exact SHA-256 is checked before
the stage completes. Region conversion for the town needs that file.

An unsupported executable, archive, patch or archive ignore list produces an
error. The output must be a new directory outside the original installation.
On a handled extraction failure, the command removes the directory it created.
If a process interruption leaves a partial directory, choose a different path
for the next run.

## Verified on the local installation

The initial stage produced **32,991 files**, with every size and SHA-256 checked
by an independent pass. A second clean stage produced the same manifest bytes.
The stage including the native town mobile aggregate produced **32,992 files**.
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

Use a new output directory per map. Restage older source directories before
converting the town so the manifest includes the native aggregate above.

```sh
npm run convert:alpha-region -- --source local-tmp/scratch/shrouded-hills-source --out local-tmp/scratch/shrouded-hills-town --map town
npm run convert:alpha-region -- --source local-tmp/scratch/shrouded-hills-source --out local-tmp/scratch/shrouded-hills-temple --map temple
```

The command validates the staged hashes of every consumed file. It emits map,
sector, object and prototype JSON, a source census, script-binding metadata,
and indexed PNG atlases with JSON frame metadata. `conversion-manifest.json`
binds the output files to the staged source manifest.

| Region | Sectors | Decoded mobiles | ART resources | Output files |
| --- | ---: | ---: | ---: | ---: |
| Shrouded Hills | 12 | 7,417 | 756 | 7,612 |
| Panarii Temple interior | 1 | 22 | 240 | 1,284 |

Repeated conversions produced byte-identical manifests. An independent check
verified every output hash and the indexed PNG headers. The two outputs share
839 byte-identical files plus separate script-binding tables.

The town uses the original native aggregate and the existing native inheritance
path. Three Food instances retain their type and their Generic prototype 15095.
One previously reviewed unlisted weapon retains its exact source identity and
ownership exception. [Native ground source census](ORIGINAL_GROUND_SOURCES.md)

Both outputs are regional conversion candidates. Combining them with the player
preset, compiled scripts, audio and travel rules, and running the route in a
clean desktop session remain part of the import gate. [First alpha milestones](FIRST_ALPHA.md)
