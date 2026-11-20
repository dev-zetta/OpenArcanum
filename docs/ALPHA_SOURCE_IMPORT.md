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

An unsupported executable, archive, patch or archive ignore list produces an
error. The output must be a new directory outside the original installation.
On a handled extraction failure, the command removes the directory it created.
If a process interruption leaves a partial directory, choose a different path
for the next run.

## Verified on the local installation

The command staged **32,991 files** comprising **1,844,187,645 bytes**. An
independent pass checked the size and SHA-256 of every output. A second clean
stage produced the same manifest bytes. The map list identifies
`Arcanum1-024-fixed` as runtime map 1 and the temple as runtime map 18. All 13
staged sectors in the development fixture's region decode with the shared reader.

An exact-byte comparison found that 7 of the 12 retained Shrouded Hills sector
files differ between this installation and the existing development fixture.
The selected fighter's source bytes match. The recovered dagger differs in
the overlay array's serialized bitset identifier. Its overlay values agree.
These findings make rebuilding the runtime and its checkpoints
from the declared source profile part of the alpha work. The old fixture remains
the control for gameplay comparison.

## Next conversion checkpoint

Use the staged sources to regenerate the reviewed Shrouded Hills sector region
and the single temple sector. Resolve the changed and missing source records
needed by that route, then bind artwork, scripts, the preset and travel rules to
the new content manifest. The alpha import gate closes when that output starts
in a clean desktop session and the scenario passes. [First alpha milestones](FIRST_ALPHA.md)
