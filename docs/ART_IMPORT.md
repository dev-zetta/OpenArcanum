# ART decoding and presentation

The active converter has a bounded 8-bpp ART reader and deterministic PNG atlas
generation for every stored palette and direction. The renderer selects declared
original palette slots, consumes action-frame metadata and resolves complete
named eye-candy paths. This extends the [original format audit](re/ORIGINAL_FORMATS.md).
Bulk resource migration and original recoloring remain unfinished. The subsequent
[Critter identity work](CRITTER_ARTWORK.md) repairs the verified male Elf metadata
defect and adds original-ID import; other body/gender inconsistencies remain open.
The subsequent [Monster adapter](MONSTER_ARTWORK.md) adds its distinct packed
species/armor fields, private source-name table and missing-art prefix.
Reviewed [elemental recovery](ELEMENTAL_ARTWORK.md) adds an explicit original
slot-zero palette policy, guarded metadata correction and canonical resources.

## Source lookup layers and overlays

An unpacked archive and an installed game's VFS can contain different MES/art
lookup metadata. The expanded private source map now binds the installed layer's
actual files and hashes explicitly while retaining archive-editor MOB provenance
as a separate profile. Resource lookup success is not proof that those object
records reproduce installed packed MOBs byte for byte. Original data and private
lookup tables remain outside the public repository.

Runtime discovery merges immediate loose and ZIP children, with exact-path loose
overrides and loadable paths for archive-only members of a mixed directory.
The [overlay contract](INVENTORY_RECOVERY.md#current-source-admission-and-overlays)
defines deterministic ordering, extension/directory filters and error handling.

## Binary reader

[`BinaryArt.cts`](../@openarcanum/asset-converter/lib/src/art/BinaryArt.cts)
exports `parseArt(input, sourceEntry, options?)`, typed records, `ArtDecodeError` and
`ART_DECODE_LIMITS`. It is also available as `art` from the converter package's
CommonJS entry point. The reader returns:

- Source name, SHA-256, byte length and all 33 original header words.
- Signed FPS/action-frame metadata, 8-bpp identity, flags and physically stored
  rotation/frame counts. Original action-frame values are retained even when
  they are outside the frame range.
- Every present palette with its original slot 0–3, exact 1,024 bytes and 256
  little-endian words, including the fourth byte. Sparse slots are preserved.
- Rotation-major frames with source offsets, all seven raw descriptor words,
  dimensions/stored size, signed hotspots and motion, encoded payloads and exact
  decoded palette indices.

The reader owns a bounded copy of the input; changing the supplied byte array
later cannot mutate the decoded result. Returned typed arrays are mutable,
including raw-frame indices that view their retained encoded bytes; treat these
views as read-only source evidence and copy them before editing. The SHA-256
identifies the original input and is not recomputed after mutations. It does not
apply RGB/alpha/transparency policy, replace source palette slots, decode an art
ID, generate an atlas or write the original file.

The demonstrated disk header is 132 bytes, followed by present palettes,
28-byte frame records and matching payloads. Offset 8 is **bits per pixel**, not
rotation count. The historical C++ field name was misleading. Supplemental
CE `first_party/tig/src/art.c:132–141,5759–5762,5963–5965` declares/reads bpp and
requires 8. Flag bit 0 controls whether one or eight rotations are physically
stored; the header's bpp word remains 8 in single-rotation files too.

Raw payloads are copied as indices when stored size equals pixel count.
Otherwise, high-bit RLE controls copy literal index runs, and low-bit controls
repeat the following index. Zero runs, truncation, excess/insufficient output,
invalid dimensions/counts and allocation-limit violations fail with source,
byte offset, operation and rotation/frame context. Unknown flags/bpp and
unclassified trailing bytes fail explicitly as unsupported by default. Explicit
opaque [trailing-data preservation](ART_TRAILERS.md) retains them separately
without changing declared-frame validation. No pointer-like
header word is dereferenced.

| Bound                              |        Maximum |
| ---------------------------------- | -------------: |
| Encoded file                       |         64 MiB |
| Frames per rotation / total        | 4,096 / 32,768 |
| Width or height                    |         16,384 |
| Pixels per frame                   |          16 Mi |
| Total decoded index bytes per file |         64 MiB |

Descriptor dimensions, counts, aggregate stored/decoded lengths and the final
record boundary are checked before output-frame allocation. These are input
limits, not measured rendering/population capacity or a promise to accept every
historical ART variant.

## Corpus verification and opaque tails

A sequential private check used all **13,977** ART members of the local source
archive. **13,540** passed exact-boundary decoding: **337,258 frames**, including
**712 raw frames**, and **1,309,585,399 decoded index bytes** across the run.
The reader was checked against real sparse palette slots `[0,2,3]` in
`art/critter/hgm/hgmuwxna.ART`; these slots are not renumbered to `[0,1,2]`.

The other **437** files have unclassified trailing bytes after their declared
frame payloads. Their declared prefixes decode successfully, and their active
rotation-size words agree with the frame sizes, but that does not establish
what the tail means. Strict decoding continues to reject these records.
Opt-in `trailingData: 'preserve'` retains exact bytes, offsets and hashes after
normal frame validation. Both the original executable and supplemental loader
stop after the declared data. This explains their tolerance without explaining
the tail format; see the [preservation contract and evidence](ART_TRAILERS.md).

The header scan also found 14 one-past-end action declarations. They remain
metadata; an action frame outside the loaded frame range is never clamped into
a different frame. Original files and decoded proprietary data stay private.
Reports and repeatable checks are under
`local-data/research/original-headers/binary-art-corpus.json` and
`check-binary-art.mts`.
The later preservation census covers all 13,977 records and their exact source
reconstruction, plus successful atlas export of all 437 tail-bearing files;
see [ART_TRAILERS](ART_TRAILERS.md) for the separate results and limits.

## Inspect a local ART

```sh
npm run inspect:art -- --archive local-data/unpacked_data.zip \
  --entry art/critter/efm/efmbnsad.ART \
  --json local-data/research/art-reader/elf-attack.json
```

Alternatively, pass `--file /absolute/path/to/file.ART`. Exactly one source
form is required. The JSON records header/frame metadata and hashes, omitting
palette/pixel payloads. Report publication is atomic and refuses the source
path, including aliases through symlinked directories; it replaces an output
symlink rather than following it into an input.
This command inspects data and does not install or regenerate game assets.

## Palette atlas export and import

[`ArtAtlas.cts`](../@openarcanum/asset-converter/lib/src/art/ArtAtlas.cts) exports
`buildArtAtlases(input, sourceEntry, resourcePath, options?: ArtAtlasOptions)`; the converter package also
exposes it through `art.buildArtAtlases`. This pure function returns metadata and
one indexed PNG/Stage pair per physically stored direction and present palette.
It preserves original slot IDs, frame numbers, sizes, signed hotspots and motion.
It does not guess an art ID or resource name from a filename.

PNG8 keeps source indices and a full 256-color RGB palette. Index 0 is transparent;
all other indices are opaque, including colors with the same RGB as index 0.
The source word's fourth byte does not become alpha. `BinaryArt` separately
retains that byte unchanged. This is the established static palette projection,
not the complete original palette-callback, blending or recoloring API.

Stable shelf packing uses actual frame rectangles with transparent gutters,
without trimming or rotation. Canvas dimensions are bounded to 4,096, each canvas
to 16 Mi pixels, and all palette-expanded canvases for one import to 64 Mi pixels.
All layouts and their aggregate budget are checked before allocating canvases.
Compression runs once per rotation because its palettes share index data.
Unsupported negative playback metadata rejects; original one-past action frames
remain metadata. The `animated` flag preserves the current conversion policy.

```sh
npm run import:art -- --archive local-data/unpacked_data.zip \
  --entry art/critter/efm/efmbnxeu.ART \
  --resource Critter/Elf/Male/Barbarian/None/Axe/Attack \
  --output local-data/art-imports/elf-attack
```

Alternatively, supply `--file FILE.ART`. Critter identities can use
`--archive ZIP --art-id ID` to resolve the source and resource path with that
archive's `missing.dat`; see [identity import](CRITTER_ARTWORK.md#import-directly-from-an-original-id).
The output contains
`Gfx/2D/<resource>/Meta.json`, `<slot>/<direction>/Stage.json` and `Sprite.png`,
plus `Import.json` with source provenance, content identity and output hashes.
The resource path is an explicit reviewed mapping. Reimporting the identical
complete output, including its provenance manifest, is a no-op and preserves
mtimes. Edited output, changed inputs or changed provenance produce a separate
candidate and `Comparison.json`; they never replace the previous tree. Candidate
edits are preserved too. Publication prepares the complete tree before renaming
it, rejects an output symlink and does not follow nested symlinks during comparison.

The command creates a reviewable artifact. It does not automatically install it
over existing game data. Keep retail-derived PNGs and metadata in ignored private
directories. Normal builds do not regenerate or install them.

## Runtime palette selection and migration

New atlas metadata declares `paletteSlots`, a nonempty unique list of original
integer slots 0–3. For ordinary sprites, `VisualClass.palette` explicitly selects
a slot and overrides the inherited converted `variant` hint; the default is 0.
An absent requested slot rejects unless the atlas explicitly declares the
verified `paletteFallback: 'zero'` policy. That declaration requires stored slot
0; invalid declarations reject before loading an atlas. Requested visual fields
stay intact while texture/cache identities use the resolved physical slot.
Path/slot/direction cache identities isolate different palettes, while sprites
using the same palette share textures. Palette replacement retains the existing
atomic loading, callback and portal-pose contracts below.

Legacy atlases without `paletteSlots` still display slot 0 for converted hints.
An explicit nonzero `palette` request rejects rather than silently falling back.
The local census found 463 nonzero descriptor records across 326 prototype JSON
files and 167 records across 162 Bates JSON files; their historical atlas data
contains only slot 0. Those resources still need reimporting. Roof `variant`
bookkeeping and the global tile atlas remain separate and currently use slot 0;
explicit nonzero palette selection for them is unsupported. This delivery does
not claim that all original world appearances are repaired.

`import:art -- --missing-palette fallback-zero` opts a reviewed sparse export
into the original drawing behavior; strict rejection remains the default. It
does not synthesize palette files. Numeric fallback imports retain the requested
ID and record a requested/stored projection. The nine installed elemental and
DeathKnight resources, four guarded AirElemental overrides, native inherited
Stand/Walk checks and rollback receipt are documented in
[ELEMENTAL_ARTWORK](ELEMENTAL_ARTWORK.md).

Loose exported stage directories and archive stage maps are both accepted by
Sprite. Exact loose metadata/images override archive files, but archive directory
listing still takes precedence rather than merging. Use a fresh client and a
complete reviewed resource overlay when testing an import.

## Runtime action frames and replacement

[`SpriteAnimation`](../@openarcanum/agate/src/client/SpriteAnimation.ts)
validates converted timing metadata; [`Sprite`](../@openarcanum/agate/src/client/Sprite.ts)
applies it. FPS is a nonnegative integer, `animated` is optional boolean metadata,
and an optional action frame is preserved. Missing action metadata means no
notification. The existing `animated` field continues to choose looping versus
one-shot presentation; it is not a newly established original loop-flag codec.
A one-shot reaches and holds its last frame. One- and two-frame artwork are
handled too.

`onTriggerFrame` observes presentation boundaries. It cannot authorize damage,
inventory, scripts or any other server state. A crossed action frame notifies
after the displayed frame is committed, including a skipped display frame or
a wrap. Multiple crossed cycles coalesce into at most one notification per
update. An action at zero notifies on the first positive advance of a new
playback. Loading, seeking, paused/zero-speed updates and destroyed artwork do
not notify. One-past-end declarations never notify.

Starting a load/change retires the previous playback's callback synchronously.
Register a callback after starting the new request or after awaiting it; the
accepted completion preserves that replacement observer. Explicit frame changes
rebase presentation time silently. Repainting the same frame preserves fractional
time, which matters because authority presentation refreshes direction textures
on every render step.

A failed current replacement discards its pending observer before retained
artwork resumes. Prototype-inherited artwork fields are captured through property
reads; sparse instance overrides alone cannot describe the complete asset.

Asset loads prepare metadata, directions and a texture before committing them.
The last complete asset remains displayed while a replacement loads or fails.
A per-sprite request revision suppresses obsolete completions/errors; destroyed
sprites cannot be revived. Door poses stay explicit authoritative frames and
never become looping animation through this work. A pose changed during a pending
atlas refresh wins when that refresh commits.

Eye-candy paths now use `EyeCandy/<effect name>/<Foreground|Background|Underlay>`.
Invalid/missing names and unsupported layers reject before unrelated resources
are requested. The real `BoxDestroy/Foreground` atlas now resolves correctly.
This fixes resource loading, not the full original effect-spawn/scale/blend API.

## Verification

Owned tests cover raw/RLE decoding, malformed/bounded input, sparse palettes,
input-copy ownership, action crossings, wraps, frame-zero actions, one-shot clamping,
replacement, pause, portal poses and teardown. Inspection tests cover directory
aliases and output symlinks without modifying the input. The local sample checks include
real palette and resource metadata. The native `npm run smoke:art` scenario
loads the original BoxDestroy effect and Elf Attack artwork as presentation-only
sprites, checks the metadata frame-7 callback, native pause/resume, replacement
and cleanup. It sends no authoritative gameplay effects or actor movement.

Validated on 2026-10-14: **880 Node tests**, **94 UI cases / 804 assertions**,
the production build and TS7 checks passed (520 authored files plus
2,399 private script modules). Native Critter identity/palette/artwork checks, Bates patrols, NPC door traversal,
perception, follow/wait, Workshop AI/scripts, Bates scripts, complete
Workshop/Bates gameplay/checkpoints and desktop/session lifecycle checks passed.
The native reports contain no runtime errors or failed resource requests;
renderer pixel checks report `glError: 0`. The original `01162` door witness
also passes both default-action outcomes. The artwork screenshot was inspected.
Current private reports/logs are under
`local-data/test-results/2026-10-14-critter-art/`; prior palette and reader evidence
remains under `2026-10-14-art-palettes/` and `2026-10-14-art-presentation/`.

Unconverted legacy resources still display slot 0. New declared resources can
select their exported original slots. Private pixel verification covers all
600 palette/frame combinations across 160 source frames in Elf Axe Attack,
Elf Axe Stand and a sparse `[0,2,3]` HalfOgre Stand: 88 PNG sheets independently
decoded by Pillow. Source colors, transparency and signed geometry match, and
all 120 Elf palette-0 frames also match the legacy GIFs at every opaque pixel.
These three mappings do not establish general filename/art-ID coverage.
The subsequent [Critter identity work](CRITTER_ARTWORK.md) adds 32 verified
palette/direction projections for Elf Underwear Stand and a bounded ID resolver.

The native `npm run smoke:palettes` scenario expects private exported resources
and `Gfx/PaletteWitness.json` in its data root. The witness supplies source-derived
pixel coordinates/colors and the reviewed sparse resource. In this workspace:

```sh
OPENARCANUM_DATA_PATH=./local-data/test-results/2026-10-14-art-palettes/data \
  npm run smoke:palettes -- --show --game-lifecycle
```

It compares actual browser-decoded pixels in palettes 0 and 1, verifies cache
sharing/isolation and `0 → 1 → 0` restoration, rejects missing sparse slot 1
without altering the previous sprite, and checks pause/resume and teardown.
The fixture is isolated from the active local data and creates no game entities
or authoritative effects. Native reports and pixel evidence stay private under
`local-data/test-results/2026-10-14-art-palettes/`.

Bulk import/mapping, remaining body/gender JSON repair, original blit/effect behavior,
root motion, dynamic palettes and authoritative combat action timing remain
separate work. Palette-only textures are presentation data and do not change
authority save identity; import output hashes are their separate provenance.
