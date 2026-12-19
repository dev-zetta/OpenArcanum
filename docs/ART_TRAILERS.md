# Preserving opaque ART trailing data

The original ART loader reads the declared palettes, frame table and frame
payloads, then closes the file. It does not require EOF. The active converter
can now reproduce that boundary through an explicit `trailingData: 'preserve'`
option. Strict complete-record validation remains the default.

This is opaque-byte preservation, not a decoded trailer format. The bytes do
not become extra frames, colors, script data or renderer instructions. Their
purpose and producer remain unknown.

## Original evidence and coverage

The local original executable's ART loader starts at `0x51B710`. It reads the
132-byte header at `0x51B760`, frame records at `0x51B9EB`, and exactly the
declared frame sizes through raw/RLE paths at `0x51BAF9` and `0x51BC01`. Its
successful path closes at `0x51BDE7` and returns at `0x51BDEF`, without reading
remaining bytes. The supplemental TIG `art.c:sub_51B710` agrees. Supplied
`Art.h` exposes runtime structures and does not specify these trailers.

The private source archive contains 13,977 ART members. Of these, 13,540 have an
exact record boundary and 437 contain opaque trailing bytes:

| Family    | Files |
| --------- | ----: |
| Interface |   326 |
| Eye candy |    35 |
| Wall      |    33 |
| Item      |    18 |
| Scenery   |    16 |
| Portal    |     8 |
| Monster   |     1 |

Their trailers total 663,348 bytes, range from 1 to 14,332 bytes, and include
18 all-zero trailers. Every declared prefix independently decodes and its
active rotation-size words agree with the frame sizes. Every one contains at
least one raw frame; that correlation does not establish the trailer's meaning.
Exact source hashes, executable checks, independent Python decoding and the
repeatable census remain private under
`local-data/research/art-tail-audit-2026-10-14/`.

The new full-corpus check accepts all 13,977 records in preservation mode and
reconstructs every input byte-for-byte. Their 339,483 frames contain 2,059 raw
frames and 337,424 RLE frames. All 437 tail-bearing files also export within the
current atlas bounds: 549 sheets / 2,529 palette-frame projections. Their PNGs,
Stage metadata and playback metadata exactly match strict-prefix exports.
These results measure this local archive, not every historical ART variant.

## API and command-line use

```ts
const decoded = parseArt(bytes, sourceEntry, { trailingData: 'preserve' })
const exported = buildArtAtlases(bytes, sourceEntry, resourcePath, {
  trailingData: 'preserve',
})
```

Both results expose `trailer`, either `null` or
`{ sourceOffset, byteLength, sha256, bytes }`. The bytes belong to the decoder's
owned storage. As with other returned source arrays, copy them before editing;
recorded hashes describe the input and do not track later mutations.

Preservation still validates all declared headers, palettes, dimensions, sizes,
raw pixels, RLE runs and allocation limits. It cannot recover truncated frames
from an apparent trailer or turn malformed input into a successful decode.
Unknown flags, bit depths and option values remain errors.

```sh
npm run inspect:art -- --archive local-data/unpacked_data.zip \
  --entry art/scenery/PaintCan.ART --trailing-data preserve \
  --json local-data/art-inspections/paintcan.json

npm run import:art -- --archive local-data/unpacked_data.zip \
  --entry art/scenery/PaintCan.ART \
  --resource Scenery/ArtworkWitness/TailPaintCan \
  --trailing-data preserve --output local-data/art-imports/paintcan
```

The inspection report records the offset, length, policy and SHA-256 without
exporting trailer bytes. The importer saves exact bytes in `OriginalTrailer.bin`
outside `Gfx`, includes the file in the hashed inventory, and records provenance
in `Import.json.source.trailingData`. Runtime atlas pixels and geometry are
identical to the strictly decoded prefix; the runtime does not load the trailer.
Input files and archives remain unchanged.

No-tail imports retain the same output and content identity under either policy.
Identical imports remain no-ops. Edited trailer artifacts or changed source
bytes produce separate candidates and comparisons under the existing
[ART publication contract](ART_IMPORT.md). Normal builds do not reimport data.

The example resource names above belong to the private presentation fixture.
They do not establish original Scenery or EyeCandy numeric ID mappings.

## Native witness and remaining limits

The independent pixel check compares PaintCan's one raw frame and all four
ELM-fire-Blip foreground frames, including both raw and RLE payloads, with the
exported PNGs. The native witness reads `Gfx/ArtTrailerWitness.json` from an
isolated private data root and displays PaintCan plus two distinct FireBlip
frames through the ordinary sprite loader. It checks geometry, signed hotspots,
source color samples and cleanup without adding authoritative game actors.

```sh
OPENARCANUM_DATA_PATH=./local-data/test-results/2026-10-14-art-trailers/data \
  npm run smoke:art-trailers -- --show --game-lifecycle
```

This extends binary decoding and explicit atlas import. General numeric ID
mapping, original UI integration, bulk resource installation, original blit
effects and the trailer format itself remain separate work. Generated retail
pixels, trailer files and source witnesses remain ignored private data.

Validated on 2026-10-14: **891 Node tests**, production builds and strict TS7
checks pass (521 authored files plus 2,399 private script modules). Native
trailer, Critter identity, palette, action-frame, complete Bates gameplay and
checkpoint, startup and session-lifecycle checks pass with no runtime errors or
failed resource requests. Renderer pixel checks report `glError: 0`; the native
trailer screenshot was inspected. Current reports and exact source hashes are
in `local-data/test-results/2026-10-14-art-trailers/verification-summary.json`.
