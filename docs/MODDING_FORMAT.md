# OpenArcanum Modding Archive (`.oamod`) & Runtime FlatBuffers Cache Specification

OpenArcanum cleanly separates **legacy Troika format decoding** from **runtime gameplay and modding**:

- Original Arcanum 1.0.7.4 files (`.dat`, `.art`, `.sec`, `.mob`, `.pro`, `.scr`, `.dlg`, `.mes`, `.jmp`, `.prp`) are **never** read at runtime by the desktop client or authoritative dedicated server. They are decoded strictly offline by `@openarcanum/original-formats` and `@openarcanum/asset-converter` (`npm run import:retail`).
- At runtime, OpenArcanum loads **modern, human-editable `.oamod` module archives** and **loose directory overrides**, backed by an **automatic, disposable FlatBuffers binary cache (`.fbcache/*.fb`)** for zero-parse `O(1)` seeking and `O(log N)` searching on re-read.

---

## 1. Two-Tier Architecture

| Tier                            | Format                                     | Purpose                                                                                                                                                                                                                      | Mutability                                                                                               |
| :------------------------------ | :----------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------- |
| **1. Authoring & Distribution** | `.oamod` archives + loose folder overrides | Modder-friendly JSON documents, indexed PNG8 sprite/tile atlases, standard WAV/MP3/OGG audio, and TypeScript 7 scripts (`scripts/src/*.ts`). Opens in any standard ZIP tool (7-Zip, WinRAR, macOS Finder, `unzip`, VS Code). | **Canonical Source of Truth** (distributed by modders & base converter)                                  |
| **2. Runtime Binary Cache**     | Local FlatBuffers (`.fbcache/*.fb`)        | Compiled automatically at runtime on first read or SHA-256 change. Provides zero-`JSON.parse` `DataView` struct reads (`O(1)`) and sorted vector binary search (`O(log N)`).                                                 | **Strictly Disposable** (content-addressed by `(schemaVersion, sourceSha256)`, never shipped by modders) |

---

## 2. `.oamod` Container Layout

An `.oamod` file is a valid standard ZIP archive enhanced with deterministic 64-byte payload alignment and an embedded binary fast-seek index (`__index__.bin`):

1. **64-Byte Aligned `STORE` Media Entries (Method `0`)**
   - Pre-compressed or streamable binary assets (`.png`, `.wav`, `.mp3`, `.ogg`, `.webp`, `.avif`, `.fb`, `.bin`) are written uncompressed (`STORE`) with a custom ZIP extra field (`0xCAFE`) padding each payload start offset to an exact **64-byte boundary** (`dataOffset % 64 === 0`).
   - Enables direct `pread(fd, buf, offset + subOffset, subLength)` sub-range byte seeking without reading or decompressing neighboring entries.

2. **Compressed Text & Metadata Entries (Method `93` Zstandard or Method `8` Deflate)**
   - Human-readable `.json`, `.ts`, `.js`, `.md`, and `.txt` files are compressed using Node 24 native Zstandard (`method 93`, default) or Deflate (`method 8`, maximum legacy ZIP reader compatibility).

3. **Embedded `OAMD` v1 Binary Index (`__index__.bin` + 16-Byte EOCD Comment Trailer)**
   - Appended as the final `STORE` entry of the archive, with its 64-bit byte offset and length recorded in a 16-byte `OAMI` trailer inside the ZIP End-of-Central-Directory comment.
   - **Zero-parse mount:** `OamodArchiveReader.openSync()` reads only the EOCD + `__index__.bin` buffer—allocating **zero** per-entry JavaScript objects regardless of whether the archive holds 100 or 50,000 files.
   - **O(1) Exact Lookup:** Open-addressed 64-bit FNV-1a hash table over normalized lowercase virtual paths (`has(path)`, `getRecord(path)`).
   - **O(log N + K) Prefix & Directory Search:** Lexicographically sorted 80-byte fixed-width entry table (`dataOffset`, `packedBytes`, `unpackedBytes`, `crc32`, `sha256`, `method`, `pathOffset`, `pathLength`) supporting binary-search prefix scans (`searchPrefix('Prototypes/Weapon/')`) and instant virtual directory listings (`listDirectory('Maps/')`).

---

## 3. Standard Module Directory Layout

Inside a module root (`dataPath`) or its `archives/*.oamod` packages:

```text
<module-root>/
├── module.json                       # Versioned openarcanum-module manifest (multiplayer handshake)
├── archives/
│   ├── arcanum-core.oamod            # Prototypes/<Type>/<id>.json, Prototypes/Bank.json, rules/*.json
│   ├── arcanum-dialogue.oamod        # dialogue/<id>.json (structured dialogue trees & conditions)
│   ├── arcanum-scripts.oamod         # scripts/src/<id>.ts (editable TypeScript 7 scripts) & catalog
│   ├── arcanum-maps.oamod            # <MapName>/Map.json & <MapName>/Sector/<x>/<y>/Sector.json + entities
│   └── arcanum-gfx.oamod             # Gfx/**/*.png + Stage.json sprite/tile atlases
├── Prototypes/                       # Optional loose overrides (always win over archives/*.oamod!)
├── scripts/src/                      # Optional loose TypeScript 7 script overrides
└── .fbcache/                         # Automatic disposable runtime FlatBuffers cache (gitignored)
```

### Loose-Override Precedence

When resolving any virtual path (for example `Prototypes/Weapon/6012.json` or `ShroudedHills/Sector/10/12/Sector.json`):

1. **Loose file on disk** inside the module directory (highest priority — drop a JSON, PNG, or `.ts` file in place to test a mod immediately without repacking!).
2. **Later `.oamod` archives** in deterministic lexicographical load order (`archives/zz-my-patch.oamod` overrides `archives/arcanum-core.oamod`).
3. **Base `.oamod` / `.zip` archives**.

---

## 4. Runtime-Only FlatBuffers Binary Cache (`RuntimeFlatBufferCache`)

Modders never have to compile binary schemas manually. On the server and desktop asset host, `RuntimeFlatBufferCache` automatically compiles hot JSON assets into spec-compliant FlatBuffers wire files on first access:

- **`OASC` (`SectorFlatBufferView`)**: Pre-transposes the 64×64 sector tile grid into contiguous 8-byte FlatBuffers structs + a 512-byte walkability bitmask (`isTileBlocked(tx, ty)` in `O(1)` bit test, `readTile(tx, ty)` and `readRoof(rx, ry)` via `O(1)` `DataView` offset arithmetic).
- **`OAST` (`AtlasStageFlatBufferView`)**: Packs sprite sheet frames (`x`, `y`, `w`, `h`, `centerX`, `centerY`, `deltaX`, `deltaY`) into contiguous 16-byte structs for `O(1)` frame geometry lookups.
- **`OAKV` (`KeyValueBankFlatBufferView`)**: Packs prototype banks, entity catalogs, spell tables, and schematic banks into sorted FlatBuffers string vectors supporting **`O(log N)` binary search** directly inside the mapped `Uint8Array`—deserializing only the single matched record rather than parsing thousands of records upfront.

Every `.fb` file embeds its 4-byte FlatBuffers `file_identifier`, `FB_CACHE_SCHEMA_VERSION`, and 32-byte `sourceSha256` (taken directly from the `.oamod` index record when reading archived entries, avoiding even hashing overhead!). Any edit to a loose JSON override or `.oamod` archive changes the SHA-256 and transparently compiles a fresh `.fb` cache entry, while LRU eviction keeps disk usage bounded.

---

## 5. CLI Tooling

### Convert an Original Arcanum 1.0.7.4 Installation Into `.oamod` Archives

```bash
npm run import:retail -- --game /path/to/Arcanum --out ./local-data/modules/arcanum-base
```

### Pack, Inspect, or Unpack a Mod Archive

```bash
# Pack a loose mod directory into a fast-seek .oamod archive
npm run pack:module -- --in ./my-mod --out ./my-mod.oamod --compression zstd

# Inspect the binary OAMD index, compression methods, and 64-byte STORE alignment
npm run pack:module -- --inspect ./my-mod.oamod --prefix Prototypes/

# Unpack an .oamod archive back into loose modder-editable files
npm run pack:module -- --unpack ./my-mod.oamod --out ./my-mod-unpacked
```
