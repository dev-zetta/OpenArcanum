# ART decoding and presentation

The active converter now has a bounded 8-bpp ART reader, and the renderer uses
converted action-frame metadata and complete named eye-candy paths. This extends
the [original format audit](ORIGINAL_FORMATS.md); palette atlas generation,
original recoloring and the legacy Elf metadata issue remain unfinished.

## Binary reader

[`BinaryArt.cts`](../@openarcanum/asset-converter/lib/src/art/BinaryArt.cts)
exports `parseArt(input, sourceEntry)`, typed records, `ArtDecodeError` and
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
unclassified trailing bytes fail explicitly as unsupported. No pointer-like
header word is dereferenced.

| Bound | Maximum |
| --- | ---: |
| Encoded file | 64 MiB |
| Frames per rotation / total | 4,096 / 32,768 |
| Width or height | 16,384 |
| Pixels per frame | 16 Mi |
| Total decoded index bytes per file | 64 MiB |

Descriptor dimensions, counts, aggregate stored/decoded lengths and the final
record boundary are checked before output-frame allocation. These are input
limits, not measured rendering/population capacity or a promise to accept every
historical ART variant.

## Corpus verification and unsupported tails

A sequential private check used all **13,977** ART members of the local source
archive. **13,540** passed exact-boundary decoding: **337,258 frames**, including
**712 raw frames**, and **1,309,585,399 decoded index bytes** across the run.
The reader was checked against real sparse palette slots `[0,2,3]` in
`art/critter/hgm/hgmuwxna.ART`; these slots are not renumbered to `[0,1,2]`.

The other **437** files have unclassified trailing bytes after their declared
frame payloads. Their declared prefixes decode successfully, and their active
rotation-size words agree with the frame sizes, but that does not establish
what the tail means. The reader rejects the complete records as unsupported.
It neither deletes those bytes nor calls those original files corrupt. The
supplemental original-compatible loader stops after the declared data, which
explains its tolerance without explaining the tail format. Supporting these
files requires an explicit preservation/interpretation contract.

The header scan also found 14 one-past-end action declarations. They remain
metadata; an action frame outside the loaded frame range is never clamped into
a different frame. Original files and decoded proprietary data stay private.
Reports and repeatable checks are under
`local-data/research/original-headers/binary-art-corpus.json` and
`check-binary-art.mts`.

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

Validated on 2026-10-14: **827 Node tests**, **94 UI cases / 804 assertions**,
the production build and all strict TS7 checks passed (507 authored files plus
2,399 private script modules). Native artwork, Bates patrols, NPC door traversal,
perception, follow/wait, Workshop AI/scripts, Bates scripts, complete
Workshop/Bates gameplay/checkpoints and desktop/session lifecycle checks passed.
The native reports contain no runtime errors or failed resource requests;
renderer pixel checks report `glError: 0`. The original `01162` door witness
also passes both default-action outcomes. The artwork screenshot was inspected.
Private reports/logs are under
`local-data/test-results/2026-10-14-art-presentation/`.

Runtime palette selection still uses variant 0 and current atlases still contain
only that palette. The new reader preserves source data for a future importer;
it does not make missing palette atlases available. General atlas generation,
Elf/body JSON repair, remaining original blit/effect behavior, root motion and
authoritative combat action timing remain separate work.
