# Scenery townmap notes

The owner Examine path can create a natural townmap note when the current
Scenery `MarksTownmap` flag reaches that stage of the original detail routine.
Notes belong to the controlled character in the modern authority world. They
are independent of [exploration cells](ORIGINAL_TOWNMAPS.md): creating a note
does not reveal a cell, fabricate a missing BMP, or share information with an
observer. A note can make an admitted townmap selectable with an empty cell
list and a blank raster background.

This extends the [selected-object detail host](ORIGINAL_SELECTED_DETAILS.md).
It does not enable the complete native selected window, requirement/AP preview,
notification32 queue, or the area/button/UI operations around the original
sector-change notification.

## Executable operations

Evidence refers to the supplied executable SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
Accepted C/ASM, independent PE byte checks and copied-project guards remain
private under `local-data/research/position-refresh-2026-10-18/`.

| Function               | Reached behavior                                                                                                                                                                                                                                                                                                                                           |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `00564AF0`             | Reads local PC and target LOCATIONs, compares their SEC townmap IDs, warns for matching zero IDs, loads TMI, projects the captured target position, then searches mode2 notes. Only a miss describes the object with a null observer, normalizes the draft, sets flags2/type3 and zero auxiliary words, assigns cached townmap ID, and attempts insertion. |
| `004BE670`             | Projects target and TMI center through `004B8680`, checks raw canvas bounds, multiplies valid coordinates by the stored float scale and converts to integers. Both outputs stay zero outside the canvas.                                                                                                                                                   |
| `0055F8D0`             | Visits all eight note types, enables each type, resolves its Interface AID and obtains frame dimensions. The maximum source frame width and height define hit tolerance.                                                                                                                                                                                   |
| `00563D50`             | Sets rectangle position to note coordinates, width to maximum icon width plus 203, and height 50.                                                                                                                                                                                                                                                          |
| `00563D80`             | The reached add callback is an actual `RET`.                                                                                                                                                                                                                                                                                                               |
| `00563E00`             | Searches notes from the last record backwards. Modes0/2 use signed integer half-width/height from the maximum icon frame; mode1 uses20. Enabled types participate, and all four coordinate comparisons are inclusive.                                                                                                                                      |
| `00564160`             | Requires a note array and signed count below 199. Assigns the current ID, increments the counter with DWORD wrapping, clears flag4, copies the record, normalizes the copied rectangle, increments count and calls `00563D80`.                                                                                                                             |
| `00564F60`             | Sets the current SEC townmap ID, then reaches note reload or clear among additional area/UI delegates. The modern completed-position adapter implements the note transition only.                                                                                                                                                                          |
| `00564FD0`             | Clears/saves when cached ID differs, assigns the requested ID, then attempts to read count, next ID and notes. It attempts this read even when the cached ID was already equal. An absent file leaves the current counter/array after any required clear.                                                                                                  |
| `005650C0`             | Attempts to save a nonzero cached ID, then clears cached ID/count. It does not reset the next-ID counter.                                                                                                                                                                                                                                                  |
| `00560040`             | Uses the whole townmap MES row count as the signed cached-ID save bound. An out-of-range cached ID is cleared. Otherwise writes count, next ID and records to the selected townmap name.                                                                                                                                                                   |
| `00560350`, `00560440` | Serialize ID, flags, coordinates, rectangle, type, string length and string bytes. Auxiliary64-bit words and pointer/tail bytes are omitted.                                                                                                                                                                                                               |
| `005605C0`, `005606B0` | Read those fields in order. The text reader clears 250 bytes and then performs an unchecked sized read. The modern profile admits at most 249 CP1252 bytes without NUL instead of reproducing unsafe reads.                                                                                                                                                |

The actual native note stride and copy length are **304 bytes** (`0x130`),
including runtime bytes that are not serialized note data. The public model
does not embed uninitialized padding, pointers, video buffers or raw retail
memory records. Current natural notes retain only defined scalar fields;
their auxiliary words are zero, flags are2 and type is3.

The accepted six-body note/init report is
`original-townmap-notes-primary-attempt1/report.json`, SHA-256
`20d39dcd35aef12272e51274f40d6e2bb00217dc06361324c5c6b7ed850c3db8`.
Its finalizer is SHA-256
`e219c7859a983a2990bbacc6f0dabae2219605fb1d4420282b1f3a918f2f8615`.
The nine-body cache/codec/projection report is
`original-townmap-note-cache-primary-attempt1/report.json`, SHA-256
`9082dd19920d45ba82df2bfe267e633c929c7b0c03cfa6d30ca557b73ec62e77`;
its finalizer is SHA-256
`0a68f0db901f4092eae8e09892553b8b07572110f7a73d0ca24bb76e9ba8de9d`.
The previously accepted marker caller remains in the selected-detail state
batch; it is not counted as a new body in either batch.

`original-townmap-name-count-disassembly-attempt1/report.json` separately retains
the PE-mapped bytes and bounded disassembly through RET for `004BE400` and
`004D46D0`. Together with the accepted `004BE1C0` MES initialization trace, this
establishes the row-count save bound. It is a bounded disassembly check, not an
additional Ghidra batch or a complete MES subsystem implementation.

## Geometry and source icons

For the admitted isometric quarter-scale TMI, native projection origins and the
fixed horizontal shift cancel between target and center. With original axes
`x,y`, center `cx,cy` and raw dimensions `W,H`:

```text
screenX = trunc(W/2) +40*((y-cy)-(x-cx))
screenY = trunc(H/2) +20*((x-cx)+(y-cy))
noteX   = trunc(screenX/4)
noteY   = trunc(screenY/4)
```

The final two expressions apply only inside the raw bounds. Outside those
bounds the note coordinates are `[0,0]`; that is a native result, not an absent
note or an instruction to discover cell0. Runtime LOCATION axes are transposed
once before this projection. Note coordinates are scaled canvas pixels and
must not be replaced by a visited-cell index or cell center.

The immutable PE table at `005C9160..005C9220` is 192 bytes, eight records of 24
bytes. Its numeric Interface selectors, in type order, are
`142,144,141,143,204,205,206,814`. The retained raw table SHA-256 is
`484c8f7bd3aca8b482708ab7dcd8e45f709f26016c9e3b2c5bfa329d48d8d761`,
with its source/report pins in
`original-townmap-note-types-data-attempt1/report.json`. Initial zero dimensions
in that table are not runtime dimensions: the verified initializer replaces
selectors with AIDs and obtains artwork metadata.

`OriginalTownmapNoteIconContent` requires the complete eight-icon profile in
`rules/OriginalTownmapNoteIcons.json`, profile
`native-townmap-note-icons-v1`. It pins whole Interface MES and ART suppliers,
plus palette0/rotation0/frame0 PNG crops. Width/height maxima come from the
source **frame0 dimensions**, independently of atlas extents and crop offsets.
Every initial enabled flag is true. The same source dimensions determine
duplicate tolerance and the visible icon metadata; there is no conventional
marker-size fallback.

The private eight-icon import was replayed independently through the ART atlas
converter: whole PNG bytes, dimensions and crops match for both the owned and
original catalogs. The original frame maxima are `19x18`. Eighteen private
files were installed only when absent or byte-identical; existing content was
preserved. Extraction, derivation and installation receipts are under
`local-data/research/townmap-notes-2026-10-18/`.

Explicit loose private suppliers can be staged with:

```sh
node scripts/with-local-tmp.mts node scripts/import/import-townmap-note-icons.mts \
  --names /absolute/private/art/interface/interface.mes \
  --art-root /absolute/private/art/interface \
  --output local-data/imports/townmap-note-icons
```

The importer preserves complete source files and derives crops with the shared
ART converter. Paths identify explicit loose suppliers, not a guessed archive
winner. Identical publication is a no-op; differing installed files are
preserved and a separate candidate is produced. Retail bytes remain private.
Owned fixtures author their own ART/MES/PNG content; no retail images are
embedded in public source.

## State, authority and persistence

`OriginalTownmapNotes` supplies the ordered marker coordinator and detached
projection, reverse lookup, rectangle and append helpers. These data helpers
grant no object handle, world membership or execution authority.

`OriginalTownmapState` snapshot **version2** stores each character's discoveries,
last completed source-sector context, active mode2 cache ID, next-ID counter,
ordered notes and virtual per-map backing records. Explicit empty backing
records differ from absent files. The cache is not replaced with per-map
deduplication: native `564AF0` searches the active array before assigning its
cached map ID. A duplicate leaves that ID unchanged. A full insertion can still
change it without allocating a new note or incrementing the counter.

The virtual backing store models complete logical writes/reads and the source
save bound. It is a modern checkpoint representation, not native `.tmn` binary
compatibility, legacy partial-I/O emulation or a claim about native global
initialization. The current profile begins with an explicitly modern empty
cache/counter and supports natural Scenery notes. It does not add user editing,
arbitrary note import or sharing. Stored creation text and numeric IDs are
detached; retiring or moving the source Scenery does not erase its note.

`AuthorityTownmaps.prepareRefresh` combines discovery and note reload in one
prepared state participant. Its modern completed-sector context prevents an
ordinary same-sector PC step from repeatedly reloading backing notes. Entering
another source sector can reload the same townmap ID and restore older backing
notes. This implements the verified note transition at existing startup,
physical movement and relocation hooks; it does not substitute the other area,
button, drawing or notification32 services reached by native `564F60`.

`prepareSceneryNote` reviews genuine current PC/Scenery allocations, canonical
prototype bindings, map and captured poses. It describes only a duplicate miss,
freshly with a null observer, then returns one reversible note participant.
Its icon catalog contributes to content identity. The host refuses stale or
reentrant preparation and does not truncate unsupported text. The note stage
does not roll back already committed Examine scripts. A changed note publishes
a revision before the owner-only townmap invalidation, including scriptless
Examine requests.

Only the owner `townmap` ACK contains note text, coordinates and icon paths.
`selected.notes` is always present, including an empty array in discovery-only
worlds. The existing invalidation carries only context/revision fields, and
public snapshots and observers receive no notes. The client preserves notes
when removing the transient current-cell marker, and the DOM presents the real
source icon crop at the supplied pixel coordinates. This is modern DOM
presentation, not original font, widget or pixel parity.

Outer checkpoint schema **45** requires townmap state/null and rules suffix
`object-terrain-runtime-references-source-ground-order-light-population-townmap-notes-skill-purchases-script-health-recovery-v63`.
Protocol13 remains in use. Restoration validates the complete private state and
source identities, restores it directly without creating notes or discovering
cells, and joins the existing rollback barrier before physical placement undo.
Unknown maps, altered profile identities, malformed natural-note fields and
invalid counters/ordering are rejected. Fresh-world restore recreates scalar
state without retaining the original Entity, Manager or target allocation.

## Verification scope

The completed receipt is
`local-data/test-results/2026-10-18-townmap-notes/verification-attempt1.json`.
It records **282 targeted tests across 23 files** and the complete production
build: TS7 checks 1,141 authored source/declaration files and compiles 2,410 script
modules, including all 2,399 converted original scripts. The build completed in
62.82 seconds with 2,072,152 KiB peak reported RSS. Compiler-spawn and loopback
sandbox denials are preserved in earlier attempts; retries used the same memory
limits and succeeded.

The real Electron workshop completed in 153.416 seconds. Its note slice used
native mouse hover and pane buttons to verify a visible decoded icon 143,
escaped creation text at `[80,60]`, unchanged ID/payload after repeat hover,
checkpoint rewind with the pane open, and rejection of an in-flight read with
`TOWNMAP_SUPERSEDED`. Notes did not revive after rendered frames. Fourteen
observer snapshots contained no note data, and the observer received no owner
townmap event. World, Manager, entity, Sprite and texture identity remained
unchanged. The ordinary inventory, pickup-hover and Container checks also ran.

The installed Bates regression completed in 93.698 seconds with the private icon
catalog loaded. Both native reports have empty application-error and
failed-request lists, zero launcher exit codes and stopped servers with null
PIDs. Bates is a real-content regression; the new note interaction was witnessed
in the owned workshop. Added GUI unit cases were authored but not separately
executed; UI acceptance here is the actual native workshop slice.

The owned regressions cover note-only maps, duplicate boundaries/order,
capacity and counter wrap, cache carry/reload, source-frame geometry, strict
CP1252 admission, private projection, stale allocations and same/fresh restore.
Earlier selected-detail and townmap receipts keep their historical scope.
This evidence does not establish the full native note editor, AP/window
behavior, queued32, Wine gameplay, hardware performance or native raster parity.
