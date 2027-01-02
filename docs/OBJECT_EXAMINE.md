# Object descriptions and Examine

The modern client shows a private description panel when the owner points at
an available object. Real Pixi hover events submit an `examine` intention with
the selected source ID, current script epoch and, in travel worlds, map epoch.
Moving off the object submits an explicit null selection. Replies from an old
map, checkpoint, selected target or client world cannot replace current text.
Selection also retains a genuine Manager allocation lease. Snapshot application
clears the panel when the object becomes Off, Destroyed, DontDraw, held or leaves
the active map; pending replies recheck the same lease before publishing. A
retired and pooled object cannot inherit the previous selection even when its
runtime ID and source path are reused. These changes clear presentation without
automatically rerunning an Examine hook. A later explicit hover can select an
available object again.

The server resolves a genuine current allocation on the active map. It excludes
Off, Destroyed, DontDraw and Inventory objects and held items. This is a modern
availability policy; server-side roof, pixel and line-of-sight selection are not
implemented by this command.

The live SAP_EXAMINE0 hook runs on the authority with the PC as triggerer and
the selected object as attachee. An empty attachment permits the default.
Successful RunDefault and SkipDefault hooks commit once; script faults roll
back their transaction. A later formatting or AI publication fault cannot undo
that successful hook: effect flushing and publication are still attempted, and
the acknowledgement reports the committed fault. The client never automatically
retries a hook. Trap-metadata and Generator hooks remain unsupported here rather
than bypassing the original central invoker.

## Source-backed text

`OriginalObjectDescription` follows the selectors in `00441B60`, `00464370`
and `0045F970`: Keys use `gamekey`, unidentified complex items use their unknown
description, PCs use their current name, and NPCs use actual meeting memory.
Other objects use DESCRIPTION. System indices below 30000 route to
`description`; module indices route to `gamedesc`. Missing rows produce empty
text. Unavailable current fields or meeting services produce an explicit
unsupported result, without guessing a name or zero field.

`ConvertedObjectDescription` supplies current converted field aliases to this
command. It does not grant native field storage or complete selected-refresh
admission. Private text is returned only in the owner's acknowledgement;
ordinary observer snapshots carry no Examine result.

Install explicit whole loose MES suppliers with:

```sh
node scripts/with-local-tmp.mts node scripts/import/import-object-descriptions.mts \
  --output /absolute/module/data \
  --description /absolute/source/description.mes \
  --gamedesc /absolute/source/gamedesc.mes \
  --gamekey /absolute/source/gamekey.mes
```

`gamedesc` and `gamekey` are optional. The importer preserves complete source
bytes, pins their hashes and emits `rules/OriginalObjectDescriptions.json`.
Its explicit intake profile accepts unordered unique nonnegative MES IDs and
bounded CP1252 brace rows. It accepts adjacent brace rows, `//` comments and
same-line unbraced annotation after a completed row, ending at the next newline.
Annotations cannot contain braces or NUL; malformed or truncated rows reject.
This is an explicit bounded grammar, not full native permissive recovery.
The verified `004D4920` → `0058A548` sorting path
uses the signed-ID comparator `004D4D10`; `004D40D0`/`004D4160` then read the
final sorted entry as the description bound. The catalog uses that maximum
without changing the original supplier's order or bytes. It does not infer an
installed archive/VFS winner. Identical imports are no-ops; changed
imports preserve installed edits in separate candidates. Catalog bytes and the
descriptor contribute to authority content identity.

The redistributable inventory workshop supplies its own MES files, PC name and
known/unknown NPC description fields. Retail text remains private local data.

## Optional noncritter details

The same owner panel can now show [source-backed selected details](re/ORIGINAL_SELECTED_DETAILS.md)
for Portals, Containers and Scenery. The optional text/icon catalog pair requires
the existing object-description catalog. It uses current flags, signed native
HP arithmetic without clamping, whole intgame status text and the source-selected
Interface ART crop. The result remains owner-only and shares the description's
stale selection/allocation guards. Known unsupported later stages retain their
completed prefix and mark additional details unavailable.

The lock path uses the saved world calendar when reached; it does not invent an
hour. Scenery townmap-note insertion remains unsupported, and Item/Critter
details and AP/requirement services are still incomplete. The new feature passes
732 targeted cases, the TS7 build and completed native workshop/Bates witnesses;
see its [delivery document](re/ORIGINAL_SELECTED_DETAILS.md#verification) for the
interrupted workshop-supervisor qualification. The receipts below describe
earlier Examine increments.

## Original selected callback

`OriginalSelectedRefresh` separately reproduces the reached order of
`0057CCF0`/`0057CD60`, display dispatch `00553BE0` and requirement-preview dispatch
`00557370`. Every reached detail, requirement, input and field delegate is mandatory.
The modern description panel now has the optional noncritter detail projection
above. It does not implement the original item/critter detail windows, their
formatting, drag state or requirement state. This coordinator does not enable
the full native position-refresh lane.

The six preview callees calculate requirements and call `004B7790`; they do
not execute the named gameplay commands. The common evaluator can update the
required-points global and local-PC AP display, but `00557370` ignores its
Boolean result. The mandatory preview host preserves those effects without
turning a false result into an Examine veto. Accepted callers and the common
cost closure are under
`local-data/research/position-refresh-2026-10-18/original-selected-action-primary-attempt1/`
and `original-selected-cost-primary-attempt2/`. The latter report SHA256 is
`9f21c982e08ac7b36e73b4690ea19cfe0c6d2856470a614e94efdc0b2fa9b81e`.

The accepted executable export is retained privately at
`local-data/research/original-ground-queries-2026-10-17/original-map-reset-identity-selected-primary-attempt2/`.
Its 17 complete bodies include description initialization/module bounds, key
lookup, current-ID leaves, reset routines and two insertion delegates. Both UI
switch tables were independently decoded and bounded against the executable;
the original Ghidra project was never opened and its files remain unchanged.
This establishes those bodies' control flow, not complete reached UI services
or Wine gameplay parity.

Seven further exact UI bodies are now retained at
`local-data/research/position-refresh-2026-10-18/original-selected-details-primary-attempt2/`:
portrait/icon selection `00553D10`, critter `00553F70`, item `00554F10`, scenery
`00555D80`, portal `00555EC0`, container `00556040` and text `00550770`.
Report SHA256 is
`fcc7672e5daa2bf21e670eeca990c4c0ebc6be164c3df80b24a6bbc4465e8e36`;
the copied-project finalizer is
`1cde4023fcc8b5a1d7214e5529e9c6eaa909a34ba9e9b0e81cadd5a3c2ba9084`.
All seven bodies and bounded raw windows match the executable. Four indirect
dispatches have explicit PE-backed bounds, byte maps and target tables; the
critter awareness dispatch also proves its constant-one bypass in assembly.
The first rejected export remains preserved separately. Original executable
and all nine original Ghidra project files remain unchanged.

These bodies establish missing behavior, including portal jammed/magically-held
status precedence, container Invulnerable HP suppression, item type dispatch
and critter awareness text. Scenery can invoke a separate townmap-marker
operation, which is not the existing exploration service. The live noncritter
host now supplies its reached current fields, source icons, status text and HP
text to the modern panel. Scenery note insertion and the remaining item/critter
formatting, portraits, bars and real requirement/AP state are still needed for
the complete selected host. Reading the bodies does not enable those services
or the full position-refresh lane.

## Verification

The allocation-bound hover and loaded-query increment passed **612 tests across
27 fresh processes**, with no accepted failures, skips, cancellations or TODOs.
Every file used a 512 MiB heap, 1 GiB data cap and 90-second deadline; peak RSS
was 434,260 KiB. The full TS7 production build passed for **1,110 authored files**
and **2,410 script modules**. The real Electron workshop also verified that
selecting the pebble and then picking it up clears both owner state and the
visible panel, alongside actual pointer hover, privacy, inventory and checkpoint
regressions. Its application errors and failed requests were empty and its
server stopped. The built Bates movement, interaction, lighting, pause and
checkpoint regression passed in 92.970 seconds with the same clean application
results and a stopped server. Both runs used the default graphics driver and
five explicit scheduling/background switches. Driver warnings are separate
from application errors. These are modern client/server checks, not native UI
or Wine pixel parity. The consolidated private receipt is
`local-data/test-results/2026-10-18-loaded-selection/verification-attempt1.json`.

The earlier description-source delivery passed **711 tests across 57 fresh processes**, with no
failures or skips. Each file used a 512 MiB heap, 1 GiB data limit and 90-second
deadline; peak test RSS was 460,944 KiB. This is selected regression coverage,
including network, movement, source admission, AI, combat, inventory, travel,
checkpoint and description cases, rather than a new full Node/UI suite.

The complete TS7 production build passed for **1,077 authored files** and
**2,410 script modules**: 2,399 private originals and 11 owned scripts.

The actual Electron workshop passed native mouse movement onto the box,
visible private text, two further animation frames, off-object clearing,
observer privacy and unchanged player/sprite/texture identities. Its complete
inventory/checkpoint scenario also passed. Bates then passed movement, doors,
containers, lighting, pause and checkpoint restoration with the newly installed
system-description supplier. Both scenes reported zero application errors and
failed requests and stopped their local servers. They used the default graphics
driver with five explicit scheduling/background test switches; this is not
hardware performance or Wine pixel certification.

The supplied `mes/description.mes` remains byte-identical at 39,124 bytes,
SHA256 `d019b4ec222143e0b05500513ad7e44de5204950f87995f63813c0d55471dc91`.
Only that explicit system supplier was installed privately; module `gamedesc`
and `gamekey` suppliers were not inferred. The import candidate is ignored by
Git alongside installed retail data.

The consolidated private receipt is
`local-data/test-results/2026-10-18-source-history-examine/verification-attempt1.json`,
SHA256 `40bfb6d735f3ae6b15423f1f055ec9d7dd4303ebee1ae220be0e3550e9cad69d`.
It rechecks 7,803 source inputs, 26 exact executable bodies, the unchanged
original executable and all nine original Ghidra project files. Earlier failed
assertions, strict intake rejection and sandbox compiler denial remain in their
separate logs and receipts.
