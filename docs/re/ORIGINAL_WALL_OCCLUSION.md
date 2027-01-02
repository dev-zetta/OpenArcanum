# Original wall occlusion

The client can now select and fade walls around the controlled character using
the original executable's wall tables. This is an optional, world-owned visual
profile. It changes neither authoritative collision nor targeting, source
object flags, checkpoint state or the server protocol.

## Local import

The tables and original artwork stay in ignored local data. Import the supported
local executable into a **separate output directory**, then review the generated
files before adding them to a converted world:

```sh
node scripts/with-local-tmp.mts node scripts/import/import-wall-occlusion.mts \
  --executable /absolute/path/to/Arcanum.exe \
  --output local-data/wall-occlusion-import
```

The importer admits the complete executable SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
It extracts the exact 5,328-byte window `005A3E80..005A5350`, checks its hash
and structure, and writes:

- `rules/OriginalWallOcclusion.json`: versioned visual opt-in and table hash.
- `source/WallOcclusion/tables.bin`: the private source table.
- `WallOcclusionImport.json`: provenance and scope.

The window includes the prefix needed by the original signed negative remainder
lookups. It is not safe to extract only the conveniently named arrays. The
importer also accepts `--profile` for an independently authored binary layout,
which is how the public tests avoid shipping original table contents. Identical
imports do not rewrite files. Changed inputs or edited outputs produce a
separate candidate rather than overwrite existing work.

An absent descriptor keeps the existing renderer. A present but invalid
descriptor, table length or hash fails startup. The client loads and freezes the
profile once for that world; the visual identity is separate from the server's
gameplay content identity. Retiring the world disposes its controller.

## Selection and lifetime

`OriginalWallOcclusion` is the shared, renderer-independent selection kernel.
It interprets the 27 cells, 34 ray/corner patterns and eight direction steps.
Coordinates use the original axes; the client adapter transposes them once.
Signed remainders, repeated boundary adjustment, distinct ray/corner behavior,
last-assignment-wins requests and roof reference counts follow the local native
evidence. Source wall flag bit 0 protects wall writes while still participating
in roof references. Native bounds of 256 walls and 64 roofs fail closed.

The client adapter uses actual registered Wall entities, Manager allocation
leases and the currently loaded map. Raw Wall ART identity supplies the requested
rotation. Older conversions can instead supply an explicit canonical direction
in the current Wall visual's `stage`: the historical converter copied the same
bits 11..13 before naming the eight directions. This is the visual descriptor's
requested stage, rather than the Sprite's physically loaded North atlas. An
unknown or missing stage does not invent rotation zero, and an invalid present
raw identity cannot fall back to legacy metadata. Reusing a pooled Entity with the same ID
does not revive a retained binding. Map changes restore the old presentation,
release references and create a fresh kernel. An incomplete loaded query or
expired allocation restores baseline graphics and retains one bounded
diagnostic instead of faulting every render frame.

The private legacy audit covers all 517 walls in the two Bates maps: every wall
has an explicit instance direction, while prototype 1021 has the different West
direction. The adapter must keep the instance value. These walls and their
prototype omit the Wall component. The historical converter read the flags and
serialized each of the four relevant low bits when enabled, then removed empty
components. This particular legacy omission therefore supplies zero **known low
bits**, without reconstructing the complete original DWORD. The adapter admits
it only with the explicit legacy direction and canonical prototype checks. It
does not add a component; later component replacement or removal expires the
binding. Raw-ID profiles and malformed present flag components still reject.

This adapter deliberately has a **modern presentation policy**: the current PC
snapshot/frame drives refresh and the current loaded Wall bucket determines
query order. It does not establish native handle order, Find/bootstrap admission
or queued notification-32 chronology. `Scene.refreshWallOcclusion` is an explicit
captured-location seam for the future complete position-refresh host. See
[position notifications](ORIGINAL_POSITION_NOTIFICATIONS.md).

## Drawing

The admitted profile is horizontal constant-alpha fading on normal, full-alpha
wall sprites. Source side bits 2 and 4 select nominal endpoints 128/255 and
255/128; both select 64/64. The original video path quantizes the clipped source
rectangle before the GPU interpolates its destination quad. For a source width
of 64, the full rectangle's actual rising corners are 128 and 253; falling
corners are 255 and 129. Horizontally flipped artwork reverses UVs while keeping
the gradient oriented to the screen. Trimmed atlas storage retains the full
original frame's coordinate system.

The horizontal slope stays in native x87 registers; it is not rounded through a
float32 store. Integer source intervals use exact rational truncation in this
profile, with fractional camera intervals handled as a modern extension. The
native floating-point control environment has not been independently admitted,
so this normalization does not establish universal x87 bit parity.

The sprite owns only its wall filter. It composes with the existing lighting
filter and preserves artwork, hotspot, depth, visibility, collision and mouse
hit policy. Unsupported blend/color/alpha or transform profiles retain baseline
graphics with a diagnostic. Removing the wall presentation or destroying a
sprite never destroys the shared artwork or another subsystem's filter.

Roof reference results invalidate visibility coverage even at an unchanged PC
location. The separate [roof profile](ORIGINAL_ROOF_OCCLUSION.md) now consumes
those transitions for source-backed FADE and its supported accelerated pixel
path. Software blitting, stipple modes and exact D3D versus WebGL rasterization
remain outside these profiles. Wine pixel parity has not been claimed.

## Native evidence and verification

Private copied-project Ghidra exports close the wall request, flush, roof
reference and renderer delegates at `00438570`, `004386B0`, `00438720`,
`004387C0`, `00438830`, `00438A50`, `00439EE0`, `00439F20` and `00442520`.
The separate gradient batch closes `004395E0`, `00502360` and `00521000`;
`00526530` supplies the clipped horizontal alpha calculation. Full assembly,
executable windows and CFG evidence are retained privately; decompiler output
alone omits relevant x87 work. The original Ghidra project and executable remain
unchanged.

The reproducible tests are:

- `original-wall-occlusion.test.cts`: table parsing, native selection semantics,
  capacity, stale state and faults with independently authored tables.
- `client-wall-occlusion.test.cts`: loader, world/allocation lifetime, transient
  presentation, filter ownership and roof coverage.
- `import-wall-occlusion.test.cts`: PE resolution, provenance, candidates and
  unchanged imports.
- `sprite-wall-occlusion-pixels.cts`: real WebGL stage readback with owned art,
  independent native corner expectations, trim, mirror, clipping and lighting.
- `--smoke-game --smoke-wall-occlusion`: local original-data gameplay and paired
  filter-on/filter-off stage captures, without changing authoritative poses.

Verification receipts are kept under
`local-data/test-results/2026-10-18-wall-occlusion/`. This visual feature keeps
checkpoint schema 37, gameplay rules v54 and protocol 13.

The original-data witness walks, uses both original stairs, saves downstairs,
returns upstairs and restores downstairs. It retains the same PC, world,
Manager and socket, plus all 249 already-rendered upstairs wall allocations and
their source flags, placement, depth and textures. Five synchronous stage pairs
toggle only one wall's presentation filter: the upstairs captures change 5,497
pixels, and the downstairs/restored captures change 3,928. These particular
retail-data captures exercise the two-sided 64/255 mode. Rising/falling gradients,
clipped endpoints, trim, mirror, camera scaling, transparent holes and lighting
are covered separately by owned WebGL art. The game reports zero application
errors, console errors or failed requests and a stopped local server.

The successful live receipt is `live-retry-attempt6/verification.json`; paired
PNGs and the full pre-teardown screenshot are beside it. Earlier rejected data
admissions, corrected test assumptions and failed diagnostic harness attempts
remain intact. The original converted world was copied to a separate private
test directory; the implementation does not rewrite its legacy assets.

The final TS7 production build passes for 1,010 authored source/declaration
files and all 2,410 script modules (2,399 retail and eleven owned). The complete
UI suite passes 136 cases / 1,188 assertions. The selected Node result is 241
passing cases across 19 files: 26 current client cases run freshly after the
legacy fixes, plus 215 passing cases in 18 unchanged regression files retained
after exact source comparison. Both owned wall and Wading WebGL fixtures pass.
The final build's engine and desktop entry hashes match those used by the live
game witness. This is a selected regression result, not a new complete Node
suite. The final receipt is `run3/verification.json`.

The verified profile is also enabled in this checkout's default `local-data/`.
Its upper Bates, prototype and Gfx archives match the tested source. Only three
new ignored profile files were installed; existing assets were not overwritten.
The installation receipt is `local-profile-install-attempt1.json`.
