# Original roof occlusion

The optional original roof profile separates **FILL**, which suppresses roof
drawing, from **FADE**, which selects edge alpha. Both are transient, map-owned
presentation state. The original SEC records, roof ART, authoritative object
flags, collision and checkpoint format remain unchanged.

The profile contains private source data rather than public copies of retail
tables: the exact 208-byte coverage window, `art/roof/roofshade.mes`, and selected
complete SEC files. A source manifest joins each SEC to its converted roof grid.
This retains the distinction between an absent roof table and a present table
whose 256 words are all `FFFFFFFF`. Unknown or unloaded source coverage must not
be treated as an empty cell to terminate a flood.

## Local import

Run the importer into a separate output directory and review the result:

```sh
node scripts/with-local-tmp.mts node scripts/import/import-roof-occlusion.mts \
  --executable /absolute/path/to/Arcanum.exe \
  --shade-mes /absolute/path/to/roofshade.mes \
  --shade-source-entry art/roof/roofshade.mes \
  --data /absolute/path/to/converted-world \
  --sector-manifest /absolute/path/to/selected-sector-inputs.json \
  --output local-data/roof-occlusion-import
```

The explicit manifest has format `openarcanum-roof-occlusion-sector-inputs`,
version 1 and `maps` entries with `mapId` and `sectors`. Each sector declares
its raw `path`, `sourceEntry`, `sha256`, transposed `runtimeSector`, canonical
`convertedRoofPath` and `convertedRoofSha256`. Raw paths may be explicit absolute
files or contained relative paths. Converted paths are relative to `--data`.
The importer copies selected SEC files and the exact converted sector JSON; it
does not modify those suppliers. Generated profile files live under
`source/RoofOcclusion/`, with `rules/OriginalRoofOcclusion.json` as the opt-in and
`RoofOcclusionImport.json` as the provenance report.

The supported executable hash is
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
An independently authored 208-byte layout can instead use `--profile`, including
owned MES and SEC fixtures. Omitting both sector arguments produces no admitted
maps. Missing profiles retain the legacy renderer; invalid present profiles fail
startup. Identical imports are a no-op; changed inputs or edited outputs produce
a separate candidate for review.

## State and drawing

Coordinates in the shared kernel use original LOCATION axes. The client
transposes them once. Position refresh follows the source piece boundaries and
changes FILL only when the selected cell requires a different state. Propagation
writes the cell before visiting original `+X`, `−X`, `+Y`, then `−Y`; direction
boundaries prevent it from crossing the wrong edge piece. Original FILL bit
`0x2000` and FADE bit `0x1000` preserve every other ART identity bit.

Wall selection supplies separate, reference-counted fade requests. Changing those
requests invalidates ground/object coverage even when the PC remains stationary.
Coverage uses the original `+3` lookup and source table, with separate rules for
outdoor tiles, filled roofs and callers that ignore fading. Cached maps retain
their own transient fill state during travel. Disposing a world releases this
state and the sprite's owned filter without destroying shared textures.

The supported drawing profile is normal accelerated constant alpha. The three
shade values come from the supplied MES file. Piece selection supplies four
corner bytes in top-left, top-right, bottom-right, bottom-left order. The original
accelerated clipping helper has unusual behavior: it samples both vertical
slopes at the clipped top row, then duplicates the resulting left/right values
at the bottom. It does not use the clipped height. A conventional bilinear mask
would therefore give different pixels. Source rectangle clipping, full original
frame coordinates and screen-oriented gradients must precede mirrored UVs.

The modern renderer normalizes that supported path for WebGL. Software blitting,
stipple modes, complete D3D rasterization parity and the native floating-point
control environment remain outside this profile. Wine pixel parity is not
established by static source recovery or owned-art readback.

Roof color still uses the existing modern outdoor-light tint. Bates has outdoor
RGB `[0,0,0]`, so an opaque roof is a black silhouette in that diagnostic. The
native color provider `004D8500` and complete light lifecycle remain unverified;
this delivery preserves the current tint rather than inventing a brighter
ambient value. Source-backed fill/fade and owned alpha readback do not establish
original roof-color parity.

## Position-refresh boundary

The client currently drives this presentation from the committed PC pose before
each frame, in roof-then-wall order. An explicit captured-location seam keeps
the geometry calculation separate from its host. This does not implement the
original notification-32 queue, complete source Find order, selected-object UI
callback, sector light lifecycle or full map bootstrap. See
[position notifications](ORIGINAL_POSITION_NOTIFICATIONS.md).

## Native evidence

The private Ghidra batch closes initialization `00438F90`, drawing `00439140`,
indexing `004395A0`/`004395C0`, projection `00439640`, reads/writes
`004396A0`/`00439700`, coverage `0043A030`, rectangle `0043A140`, flood
`0043A1A0` and the five ART piece/fill/fade accessors. It also extracts the exact
coverage window `005A53A4..005A5474`. Its report SHA-256 is
`91e732317ac8d92e924ef57510da12f0b305cfa3f545a420a6ddd0e771736662`.

The missing window wrapper `0051DA80` was exported separately. It replaces only
the target buffer before passing the same blit structure to `00502360`; corner
bytes, flags and source/destination rectangles pass through unchanged. The
previous `00521000` and `00526530` evidence consequently applies to the admitted
roof path. The wrapper report SHA-256 is
`253eae9cb9d3554348c355468674bfbd7f43c540f914e61315f43c55087950d5`.

Both batches ran against fresh, guarded copies of the Ghidra project. Complete
assembly, executable windows and post-run source checks remain private under
`local-data/research/original-ground-queries-2026-10-17/`. The original executable
and Ghidra project were not modified.

## Verification

The strict TS7 production build passes for 1,019 authored source/declaration
files and all 2,410 script modules (2,399 retail and eleven owned). Selected Node
regressions pass 524 cases across 29 files. Of these, 114 cases in nine unchanged
files retain their successful run after exact dependency comparison; the other
410 cases run freshly after the visibility-fixture correction. This is not a
new complete Node-suite result. The complete UI suite passes 136 cases / 1,188
assertions.

The owned roof WebGL fixture passes all thirteen corner arrangements,
transparent holes, original-frame trim, mirroring, four viewport edges, the
unsigned vertical subtraction and repeated bottom-corner behavior. It also
checks actual light-filter composition, unsupported Y transforms, filter
cleanup and shared texture ownership. Existing wall and Wading readback fixtures
pass alongside it. The public owned inputs contain no retail tables or artwork.

The two-map private Bates witness uses ordinary movement and both original
stairs, saves downstairs and restores that checkpoint after returning upstairs.
A 23-tile ordinary route from `[93,99]` to `[93,111]` changes all 72 roof pieces
from FILL to visible; walking back restores FILL. Their source words, resources,
Sprite/texture allocations, placement and depth remain unchanged. The PC, world,
Manager, socket and 249 retained upstairs wall allocations also remain the same.
Six stage pairs independently show visible wall fading. Application errors,
console errors and failed requests are empty, and the local server stops.

At the observed interior positions seven roofs have FADE, but all 72 are hidden
by FILL. The observed edge has no FADE requests. Consequently this retail route
verifies FILL/FADE state and retained rendering, while edge-alpha arithmetic has
the separate owned GPU witness. It does not claim a visible retail roof-alpha
pair or rule out such a pair at every other reachable location. FILL is cached
presentation state, rather than a new checkpoint field.

Receipts live under `local-data/test-results/2026-10-18-roof-occlusion/`.
`run3/verification.json` retains the successful build, selected regressions, UI
and GPU results. Its first gameplay attempt rejected an unwitnessed roof-alpha
pair; `live-retry-attempt1/verification.json` records the corrected, explicit
scope and successful ordinary edge/stair/checkpoint witness. Earlier diagnostics
remain intact. Original assets are copied to a separate test world; importing a
profile never overwrites edited data.

The profile is enabled in the checkout's default `local-data/` for its existing
upper Bates map. Installation added fourteen ignored profile/source files and
retained all nine existing converted sector documents byte-for-byte; no map was
added and no existing asset was overwritten. All five default archives match the
tested source world. `default-live-attempt1/verification.json` confirms that the
actual client selects the new profile and passes startup, movement, door and
checkpoint checks with empty application/console error and failed-request lists.
Its explicit captured-location visibility diagnostic is separate from the
ordinary two-map walking/stair witness. Native stage capture and the regular
game screenshot were inspected; the exterior diagnostic retains the existing
map outdoor-light tint rather than changing source lighting to brighten roofs.
