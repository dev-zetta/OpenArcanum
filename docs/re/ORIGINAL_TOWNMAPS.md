# Original townmap exploration

The authority can retain byte-backed SEC/TMI townmap metadata, discover the
controlled character's current cell, and return that character's known raster
cells through a private command. Discovery belongs to the character in the
modern authority world. It is separate from campaign world-map area knowledge
and is not implicitly shared with observers or other characters.

[Scenery townmap notes](ORIGINAL_TOWNMAP_NOTES.md) are stored separately from
these exploration cells. A note can make a source-declared townmap selectable
without discovering a cell or filling any missing raster asset.

Discovery connects to the host's initial PC position, completed physical PC
steps and changed PC destinations in the
[authoritative relocation participant](ORIGINAL_RELOCATION_STATE.md). The
native notification-32 queue remains a separate kernel;
it does not yet invoke this service as part of a complete original-world queued
position refresh. See [Original position notifications](ORIGINAL_POSITION_NOTIFICATIONS.md).

## Executable evidence

Addresses below refer to the locally supplied executable SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
The accepted C, ASM and byte comparisons remain private under
`local-data/research/original-ground-queries-2026-10-17/`.

| Function   | Verified behavior                                                                                                                                                                                                                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `004BE1C0` | Loads `rules/townmap.mes`. Searches each name for the first lowercase `[w:` marker, or uppercase `[W:` if no lowercase marker exists. Removes the marker and preceding whitespace from the name; the first non-whitespace character after the colon sets waitability when it is `1`. The content profile admits the observed ASCII whitespace behavior. |
| `004BE420` | Retrieves the resulting MES name by ID.                                                                                                                                                                                                                                                                                                                 |
| `004BE4E0` | Rejects ID zero, checks the cached ID at TMI offset `0x08`, otherwise opens `townmap\name\name.tmi`, checks version 2, seeks back and reads 48 bytes. Copies all twelve words unchanged. Cell pixel dimensions use signed integer division before multiplication by the stored float scale and conversion to integer.                                   |
| `004BE8F0` | Reads the current loaded SEC's townmap ID. For a nonzero ID and available TMI, projects the TMI center and captured LOCATION, checks bounds and marks one row-major cell. Unlocks the sector on the examined paths.                                                                                                                                     |
| `004B8680` | Supplies the native isometric mode-0 projection used by `004BE8F0`; the origin terms cancel when the current position is translated relative to the TMI center.                                                                                                                                                                                         |
| `004BED90` | Loads the selected known-cell buffer and sets `buffer[index >> 3]                                                                                                                                                                                                                                                                                       | = 1 << (index & 7)`, then marks it modified. The native function supplies no cell bounds check. |
| `004BED30` | Fills the loaded known-cell bytes with zero or `0xff`, then marks them modified.                                                                                                                                                                                                                                                                        |
| `004BEDD0` | Tests the known bit before checking for `townmap\name\name%06d.bmp`. A known bit alone does not establish that its bitmap exists.                                                                                                                                                                                                                       |
| `004BEE60` | Selects the map's known-cell buffer and attempts to read `Save\Current\name.tmf`. When that file is absent, calls `004BED30(id, false)` to initialize unknown bits.                                                                                                                                                                                     |
| `004BEF40` | Uses TMI columns × rows to allocate the known-cell buffer. For the admitted positive dimensions, its size is `ceil(cellCount / 8)`.                                                                                                                                                                                                                     |

The two-function exploration batch is
`original-townmap-exploration-primary-attempt1/report.json`, SHA-256
`1937079ab5b7f523eb860bce027d066abd3eeed182dd9876b9f66975a404b634`.
The six-function name/state batch is
`original-townmap-state-primary-attempt2/report.json`, SHA-256
`d3e08d7c4bc502139698df363912a882ecc67b27c1f733e93fd09112f43ec36e`.
Its copied-project finalizer is
`original-townmap-state-derived-project-attempt2/derivation-verification.json`,
SHA-256 `e5e2bfd0bff0082e3e7ad97f2ee847a9dbf011445c747abe7fadad1382bfabc1`.
Geometry evidence is retained at
`local-data/research/follower-orders-2026-10-15/geometry/004b8680.c` and `.asm`.
These are source findings; they are not a native UI or pixel comparison.

## TMI and discovery geometry

`parseOriginalTownmapInfo` preserves the complete 48-byte version-2 record,
its SHA-256, source entry and span. Opaque words are retained as data.

| Offset         | Field                                       |
| -------------- | ------------------------------------------- |
| `0x00`         | Signed version, required to be 2            |
| `0x04`         | Opaque DWORD                                |
| `0x08`         | Native cached map ID                        |
| `0x0c`, `0x10` | Signed raw width and height                 |
| `0x14`, `0x18` | Signed column and row counts                |
| `0x1c`         | Opaque DWORD                                |
| `0x20`, `0x24` | Original LOCATION x and y DWORDs            |
| `0x28`         | Float32 scale, including its exact raw bits |
| `0x2c`         | Opaque DWORD                                |

The initial `native-isometric-townmap-v1` admission requires positive dimensions
and counts, at most 65,536 cells, raw width and height no greater than 1,000,000,
and exact scale `0.25` (`0x3e800000`). Native IDIV-then-scale tile pixel dimensions
must be positive integers. The loader accepts cached map ID zero unchanged; a
nonzero cached ID must match the requested townmap. That matching requirement
is a modern content guard, not an extra check in the native raw reader.

For original position `(x, y)`, TMI center `(cx, cy)`, raw dimensions `W, H`,
columns `C` and rows `R`, the admitted discovery projection is:

```text
screenX = trunc(W / 2) + 40 * ((y - cy) - (x - cx))
screenY = trunc(H / 2) + 20 * ((x - cx) + (y - cy))
column  = trunc(C * screenX / W)
row     = trunc(R * screenY / H)
index   = column + C * row
```

The cell exists only for `0 <= screenX < W` and `0 <= screenY < H`. The pure
projector uses exact integer arithmetic for the translation and multiply/divide.
The TMI scale does not participate in discovery. Runtime coordinates are
`[originalY, originalX]`; the content lookup transposes them exactly once.
The geometry DTO separately exposes raw width/height and the native
IDIV-then-quarter-scale `tileWidth`/`tileHeight` used for raster placement.

## Source content and import

`OriginalTownmapContent.ts` loads optional `rules/OriginalTownmaps.json`:

```json
{
  "format": "openarcanum-original-townmaps",
  "version": 1,
  "profile": "native-isometric-townmap-v1",
  "townmapMes": { "path": "...", "sourceEntry": "rules/townmap.mes", "sha256": "..." },
  "townmaps": [
    {
      "townmapId": 38,
      "tmi": { "path": "...", "sourceEntry": "...", "sha256": "..." },
      "tiles": [{ "index": 0, "bitmap": { "path": "...", "sourceEntry": "...", "sha256": "..." } }]
    }
  ],
  "sectors": [{ "mapId": "...", "sector": { "path": "...", "sourceEntry": "...", "sha256": "..." } }]
}
```

Every supplier is hash-pinned. TMI and BMP source-entry suffixes must match the
normalized MES name and native filename pattern, with an optional archive-root
prefix. Physical asset paths must be safe, contained relative paths. Bitmap
entries are sparse: omitted `tiles` means an empty list, and an absent bitmap
never creates a substitute image. Declared BMPs undergo bounded complete-file,
uncompressed Windows-header, palette/stride and native cell-dimension checks;
this intake is not a claim about every native BMP decoder variant.

SEC coverage retains only compact metadata and its exact source span, not a
second ground/object graph. A covered sector's serialized townmap ID zero is
explicit absence. Missing coverage faults during refresh. A reached old SEC
section without townmap metadata is unsupported rather than assumed zero.
Every nonzero covered ID requires its declared MES/TMI entry. If original ground
sources are bound, their selected SEC entries and hashes must match the catalog.
The catalog grants no ECS, script, waitability or exploration permission.

The importer selects IDs only from an existing complete-sector terrain or
original-ground declaration and uses the same content parsers:

```sh
node scripts/with-local-tmp.mts prlimit --data=1073741824:1073741824 --core=0 \
  node --max-old-space-size=512 --max-semi-space-size=8 scripts/import/import-townmaps.mts \
  --archive /path/to/original-data.zip \
  --data /path/to/private-module \
  --terrain-rules /path/to/private-module/rules/OriginalPositionTerrain.json \
  --mes /path/to/retained-module-townmap.mes \
  --mes-source-entry rules/townmap.mes \
  --mes-receipt /path/to/retained-source-entries.json \
  --output local-data/townmap-candidate
```

Use `--ground-rules` instead of `--terrain-rules` for an original-ground source
declaration; exactly one is required. The module MES is supplied separately
from the ZIP townmap assets. The caller supplies the module MES, and the optional
extraction receipt binds its exact bytes and supplier. The importer tracks
case-insensitive source ambiguity and exact ZIP-only missing bitmap entries.
It creates a separate candidate, permits identical-output no-op
publication, and rejects changed existing output. It does not patch a prior
world, write native Saves, reproduce general VFS supplier order or infer native
TMF discovery state. Retail source bytes, extracted assets and receipts remain
private; public fixtures contain independently authored data.

## Authority, privacy and persistence

`OriginalTownmapState` stores a sorted, immutable map/cell set for each admitted
character. `AuthorityTownmaps` binds the real controlled PC, Manager allocation
lease, prototype, canonical maps and exact prepared pose. Reversible participants
guard stale operations with a monotonic generation. No cooperative sharing is
implicit. The controlled PC's initial position, completed physical steps and
changed travel destinations discover cells; NPC arrivals do not. Physical discovery occurs after
terrain sampling and before exit activation and the tile/sector/follower script
chain. An ensuing script fault does not rewind the already completed step's
discovery. This is the bounded host path, not complete native refresh behavior.

Script teleports and declared exits also discover the controlled PC's actual
destination after party placement and activation. Their destination terrain
and townmap effects join the travel transaction and rewind together if a later
participant fails. An unchanged map/point skips sampling. This modern atomic
adapter does not enqueue native notification 32 or invoke extra destination
scripts. Checkpoint pose restoration bypasses it.

The owner may issue `townmap` with an optional already-known nonzero signed
`townmapId`. The private ACK contains `supported`, content `identity`, known
map IDs/labels and a selected map with geometry and known, available raster
cells `{index, assetPath}`. It can include the current cell only when that cell
is already known. The default selector prefers a known current map, then the
first known map. Unknown selectors fail without returning catalog rows. Bitmap
URLs use `asset://` plus the admitted loose path. Content alone does not authorize
unknown-cell disclosure; neither a bitmap file nor its absence is discovery.

Discovery invalidations use the owner-only room and carry no cells or raster
paths. Public snapshots and observer responses omit the character's townmap
state. Owner routing and the selector are modern multiplayer policies, not a
claim that the original global townmap cache had per-character storage.

Checkpoint schema **37** requires `townmaps`, either null when unbound or a
version-1 snapshot with matching content identity and the exact character
universe. Restore uses the saved known cells without rediscovering the restored
PC position. Townmap rollback precedes physical placement rollback. The current
rules suffix is **v54**, including relocation and
[source-backed map jumps](ORIGINAL_JUMP_POINTS.md); protocol **13** remains because the feature uses an
optional private command/ACK rather than a new mandatory public snapshot field.
Disposal expires the service; the authority clears its private binding on stop.

## Current private source result and verification boundary

The receipts below describe the earlier townmap delivery and its recorded
source snapshot. They do not verify the later relocation or current rules-v54
jump adapter; those deliveries retain their own verification boundaries.

The actual import at `local-data/recovered-townmaps-2026-10-18/` selects Bates
Mansion Level 2, townmap ID **38**, from **9** covered SECs. Its TMI describes
**400** cells. The inspected ZIP supplies **72** matching BMPs and lacks the
other **328** exact expected filenames. Those 328 are ZIP-only asset absences,
not an assertion that the corresponding cells are unexplored or absent from
every native supplier. No images or discovery bits were invented to fill them.
The import retains **409,445 source bytes**.

`TownmapImport.json` has SHA-256
`d0183913606e3043e8865c8cd0a9eaa9717428cc4a9b2a1ab1bcce3039fde682`;
the content identity is
`212fc09e2d5688a7bc83db8c0b194f9663e913e645cdd1856c5b3c84766d8cb8`.
The retained module MES is pinned to the extraction receipt for
`Arcanum.dat:rules/townmap.mes`; the ZIP directory metadata checksum is recorded
separately and is not a newly measured whole-archive hash or a VFS winner claim.

The successful production jobs retained under
`local-data/test-results/2026-10-18-townmaps/run5/` record **398** focused Node
cases across **30** files, including **44** new townmap cases (**16** client
cases), with no failures or skips. This is a selected regression set, not a new
complete Node-suite run. The full UI suite passed **134** tests and **1,170**
assertions. The full strict TS7 production build passed with **985** authored
source/declaration files, **2,399** retail script modules and **9** owned script
modules. The earlier failed original-data game attempt remains in that run's
receipt; its successful test/build jobs do not make the overall run a native
acceptance receipt.

The fresh original-data Electron run **10** passed in **99.952 seconds**.
`local-data/test-results/2026-10-18-townmaps/run10/original-data-game.json` records
`ok: true`, empty errors and failed requests, and a stopped local host with no
PID. The townmap witness used ordinary native input, showed the pane above the
game, and recorded three increasing frame-probe samples. Opening it fetched
exactly two BMPs, indices **188** and **209**, through successful protocol GETs;
both decoded to **64 × 32**. Moving to `[97,97]` discovered **210**. Checkpoint
restore returned the player to `[93,99]` and the known set to **188/209**. Door,
container, checkpoint and pause checks also passed. The retained pane screenshot
is `run10/townmap.png`.

This witness used the explicit Electron ANGLE/SwiftShader software profile,
with frame throttling disabled. With the same configured private game module,
the rendering profile can be selected using:

```sh
node scripts/with-local-tmp.mts timeout --kill-after=5s 150s \
  node scripts/launch/electron-launch.cts \
  --smoke-game --show --use-gl=angle --use-angle=swiftshader \
  --enable-unsafe-swiftshader --disable-gpu-vsync --disable-frame-rate-limit \
  --disable-backgrounding-occluded-windows --disable-renderer-backgrounding \
  --disable-background-timer-throttling \
  --townmap-screenshot=/absolute/fresh/townmap.png \
  --game-smoke-report=/absolute/fresh/original-data-game.json
```

The consolidated receipt at
`local-data/test-results/2026-10-18-townmaps/run10/verification.json` passed.
It rechecks **13,468** project inputs, the exact test/build logs, the compiled
runtime, all **2,408** script modules and their editable sources, the promoted
private overlay, and the pinned native research reports. Since the successful
production build, only three smoke-harness sources changed: first-frame waiting,
protocol request observations and graphics diagnostics. Their desktop build and
test type checks passed again. The earlier failed attempts remain retained.

That townmap delivery verified direct PC startup and completed physical movement
hooks. The subsequent [relocation delivery](ORIGINAL_RELOCATION_STATE.md) adds
transactional destination discovery; the full native
notification-32 lane is unconnected. The **72/400** raster coverage is sparse
source availability, with **328** exact ZIP filenames missing, not invented
exploration or image coverage. This software-profile game witness does not claim
hardware rendering, original Wine townmap UI or raster pixel parity, the full
notification-32 handler, or full original bootstrap acceptance.
