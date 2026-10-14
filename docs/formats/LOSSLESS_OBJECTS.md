# Lossless original object and sector readers

`OriginalObject.cts` and `OriginalSector.cts` provide a new bounded import layer.
They do not run the historical converter or change original data. The public
readers and owned tests contain no retail object payloads.

The object reader covers all 18 version-119 schemas from the supplied `Obj.h`.
It distinguishes complete PRO defaults from sparse MOB and SEC overrides. A
missing field inherits; a present null pointer, zero, empty string or empty
sparse array remains an explicit value. Tagged 24-byte ObjectIDs retain unused
union bytes and padding. Numeric fields retain their signed storage, int64
words remain exact, and arrays retain logical slots, bitset words and serialized
indices. Source hashes and byte spans identify each record and field.

The sector reader retains the packed original sector identity, 48-byte light
records, 4,096 ground AIDs, optional 256-cell roof table, section versions
`0xAA0000` through `0xAA0004`, tile and sector scripts, metadata, the optional
128-word blocking mask, and complete ordered static records. Null static GUIDs
remain null at this layer. Object ordinals and per-type ordinals are explicit.
Original axes are retained; the runtime projection is a separate operation.

Both encoders reconstruct bytes from these parsed fields. They do not return a
cached input buffer. Strict size/count/presence/mask checks and exact end-of-file
validation reject truncated, inconsistent and unsupported records. Padding and
unmodeled fields are preserved rather than silently repaired.

Local source verification on 2026-10-14 reconstructed 1,427 original PRO files,
all 7,421 MOB files from the main and Panarii temple source maps, and ten SEC
files containing 2,749 statics, without a byte difference. The neighboring
Trap-17 record is included. All 18 schema field orders and storage types were
checked against the supplied header and the pinned supplemental implementation.
The private report records source hashes and an unchanged archive identity.
Fourteen owned reader/map tests cover malformed data, section versions,
sparse slots, identity padding, explicit overrides and structural round trips.

Run the owned checks from the repository root:

```sh
node --test --test-isolation=none \
  @openarcanum/asset-converter/lib/__tests__/originalObject.test.cts \
  @openarcanum/asset-converter/lib/__tests__/originalMap.test.cts
```

This establishes structural coverage for these samples. It does not establish
complete runtime projection, original script execution, ART availability,
campaign gameplay, or compatibility with original saved games. Those require
their own checks. Existing historical JSON retains its previously documented
losses until it is replaced by a verified import.
