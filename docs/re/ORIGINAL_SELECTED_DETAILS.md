# Original selected-object details

The optional owner Examine panel now projects the original Portal, Container
and Scenery detail operations into the existing Ember interface. It can show a
source-selected icon, lock/status text and current object HP alongside the
[source-backed description](../OBJECT_EXAMINE.md). This is a modern presentation
of those operations; the complete original selected window and requirement/AP
preview remain unfinished.

## Activation and privacy

An opted-in module must supply all three rules:

- `rules/OriginalObjectDescriptions.json` for the enclosing object name;
- `rules/OriginalSelectedDetails.json` for whole `mes/intgame.mes` text;
- `rules/OriginalSelectedIcons.json` for whole Interface names/ART suppliers and
  their derived PNG crops.

The detail text and icon catalogs are a required pair. A missing half, or a pair
without object descriptions, rejects startup. With neither detail catalog,
the existing description-only path remains available. A catalog does not grant
permission to inspect an object or execute its scripts.

Real Pixi hover uses the existing owner-only `examine` command. The server
reviews the current target and observer allocations and their genuine reference
handles. The result travels only in that owner's acknowledgement; public
snapshots carry no selected text, HP, status, icon paths or detail DTO. Existing
selection, script/map epoch, checkpoint and allocation guards also apply to the
details. Off-object hover clears the panel. A stale reply cannot restore it or
automatically rerun an Examine hook.

Successful SAP_EXAMINE0 effects commit before default formatting, including a
successful SkipDefault veto. SkipDefault suppresses the default text/details.
A later unavailable detail is not permission to replay the hook. Unexpected
postcommit formatting/publication faults retain the existing committed-fault
acknowledgement behavior described in [Object Examine](../OBJECT_EXAMINE.md).

## Current fields and ordered operations

`OriginalSelectedDetails` follows retained `00555EC0` (Portal), `00556040`
(Container), `00555D80` (Scenery) and `00550770` (plain text) control flow.
Reached delegates are synchronous and mandatory. Earlier completed operations
survive a later failure; there is no synthetic display rollback or retry.

| Target    | Reached order                                                                                                                                           |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Portal    | Clear, icon, name, status, current HP, maximum HP, HP text. HP is always read.                                                                          |
| Container | Clear, icon, name, status, then current Base Invulnerable check. HP is omitted when Invulnerable is set.                                                |
| Scenery   | Empty description performs no detail operation. Otherwise clear, icon, name, optional HP after the Invulnerable check, then current MarksTownmap check. |

The pure text alternative sends feedback type `6` when a feedback callback is
registered. Otherwise it draws centered text only when the UI exists. The live
Ember panel does not recreate that native window geometry or callback registry.

`ConvertedSelectedDetails` reads current converted aliases rather than
manufacturing missing fields. Portal flags use field `0x2e`, Container flags
`0x38`, Scenery flags `0x45`, and Base flags `0x13`. Unknown flag names, missing
required current fields, invalid current ART identity and unavailable reached
services produce an explicit unsupported detail.

Jammed takes precedence over MagicallyHeld, which takes precedence over the
lock getter. Text comes from whole `intgame.mes` rows `26`, `27`, `9` and `10`,
respectively; there is no hardcoded English fallback. The lock path follows
`00441CF0`/`00441D40`: basic prototype `3023` is not lockable; Busted or
NeverLocked returns false before the clock read. Other Portal/Container calls
require the current saved world-calendar hour even without a timed flag.
LockedDay permits hours `7..21`, LockedNight permits `22..6`, and the remaining
answer is the Locked bit. AlwaysLocked does not create that bit. The live host
uses `OriginalCalendar` at the current script game clock; it never substitutes
the wall clock or hour zero. A reached missing calendar leaves the later status
unavailable.

Noncritter HP uses explicit signed32 `Base.health.points`, `adjustment` and
`damage`, corresponding to original HP_PTS, HP_ADJ and HP_DAMAGE. Maximum is
`(points + adjustment) | 0`; current is `(maximum - damage) | 0`. Native ADD/SUB
wrapping is preserved, including negative, zero and over-maximum values. Current
and maximum are read independently in source order and formatted as
`current/maximum`, without clamping or replacing them with modern combat vitals
or character-progression previews.

The owner DTO reports `ready` or `unavailable`, with nullable icon, status and
HP fields. A known unsupported later stage preserves only the already completed
fields. The visible panel labels additional unavailable details explicitly.
Unexpected host faults propagate instead of becoming a successful empty panel.
Empty-name Scenery returns no new detail DTO.

## Source icons and suppliers

The noncritter selector comes from `00553D10`. Scenery selects `437`;
Portal selects `436` for current family-3 Door ART with bit `0x400`, otherwise
`786`. Containers select `435` by default or `832..839` for the reached basic
prototype cases. The adapter obtains the basic ID from the actual canonical
prototype payload minus `20`; it does not guess from a filename or display
label. Portal selection requires a real current `Visual.rawId`.

Retained `00554560` calls Interface AID constructor `00504330` with the selected
index and zero palette/rotation/frame selectors. The constructor requires an
index below `4096`. The supported catalog therefore uses actual palette `0`,
rotation `0` / North, frame `0` of the named ART. It does not substitute an
arbitrary icon, portrait or existing ItemDisplay image.

The icon rule pins the complete `art/interface/interface.mes`, each selected
whole ART, and its derived PNG. MES names must identify the declared supplier
case-insensitively under `art/interface`; paths cannot escape that namespace.
The runtime parses the source ART and checks frame dimensions, palette and
bounded PNG/crop metadata. The importer establishes exact atlas packing and
pixels with the shared converter. The client receives only the safe
`asset://Gfx/2D/SelectedIcons/...png` path, image dimensions and crop; it renders
that crop without changing the selected world Sprite, texture or picking area.
Runtime PNG-header checks alone are not a claim of converter or native GPU
pixel parity.

Whole explicit loose private suppliers can be staged with:

```sh
node scripts/with-local-tmp.mts node scripts/import/import-selected-details.mts \
  --intgame /absolute/private/mes/intgame.mes \
  --source-entry mes/intgame.mes \
  --output local-data/imports/selected-details

node scripts/with-local-tmp.mts node scripts/import/import-selected-icons.mts \
  --names /absolute/private/art/interface/interface.mes \
  --art-root /absolute/private/art/interface \
  --indexes 435,436,437,786,832,833,834,835,836,837,838,839 \
  --output local-data/imports/selected-icons
```

The paths are explicit supplier choices, not an inferred installation/archive
winner. The icon root is the physical `art/interface` directory; each component
must have one case-insensitive match and no symlink. Source bytes, hashes and
file identities are reviewed before publication. MES uses the same bounded
CP1252/unique-ID/annotation intake as object descriptions. Identical imports
preserve timestamps; changed or edited outputs produce separate candidates.
Review the two output trees and install their emitted rules, sources and Gfx
files together into the intended module. Separate import outputs are not an
automatic merge into an existing module tree. Retail suppliers stay private.

Catalog descriptors and supplier hashes contribute to authority content
identity. Adding, removing or changing these catalogs changes that identity,
so checkpoints from the previous content do not restore even when their schema
number is unchanged. Detail panels themselves are transient and are rebuilt by
a later explicit selection; they are not saved UI state.

The current private import selected the complete two MES files and twelve named
ART files from `local-data/unpacked_data.zip`: **14 suppliers, 74,887 bytes**.
Each payload has a CRC32/SHA256 receipt and the archive's file identity remained
unchanged. No whole-archive digest or installation precedence is inferred.
An independent converter replay matched the exact PNG bytes and crop metadata
for all twelve retail icons and all twelve owned example icons. The resulting
28 rule/source/image files were installed into `local-data/` using create-new
or byte-identical publication; existing differing content was not overwritten.
The extraction, derivation and installation receipts are retained under
`local-data/research/selected-details-2026-10-18/`.

## Owned example and remaining scope

The [inventory workshop](../examples/inventory-workshop/README.md) generator
authors whole intgame/Interface MES files, twelve single-frame ART suppliers and
matching indexed PNGs using Node built-ins. The box has explicit HP
`100 + 0 - 20`, its NeverLocked state selects the owned Unlocked row, and icon
`435` uses a `32x32` source frame/crop. No retail artwork is redistributed.

Scenery MarksTownmap reaches native `00564AF0` only after its preceding stages.
The live delegate now uses the separate source projection, ordered cache and
insertion services described in [Scenery townmap notes](ORIGINAL_TOWNMAP_NOTES.md).
It creates owner-private notes with real source icons and fresh null-observer
text. Existing exploration-cell discovery is not used as a substitute. The
notes increment has its own pending verification section; the historical
selected-detail receipt below predates that extension.

Item and Critter detail formatting, portraits, drag/selection state, requirement
previews, real AP services and the outer native selected callback remain
incomplete. These noncritter services do not enable the live queued
`00444270` / notification32 position-refresh profile. Source-control-flow
evidence also does not establish Wine gameplay, native window layout or backend
pixel parity.

## Verification

The delivery passes **732 targeted Node tests across 39 fresh processes**, with
no failed, skipped, cancelled or todo cases. All **7,858** frozen source/code/data
inputs remain byte-identical. Each focused process used a 512 MiB heap, 8 MiB
young generation, 1 GiB data limit and 90-second deadline; peak test RSS was
435,964 KiB. The full TS7 build checks **1,129 authored files** and compiles
**2,410 script modules** (2,399 private retail and 11 owned). A final test-source
type check also passes. This is targeted coverage rather than the full repository
or UI suite.

The real Electron workshop witness uses native mouse movement and Pixi picking.
It verifies the box's ready icon `435`, decoded `32x32` image/crop, **Unlocked**
and **HP: 80/100** in the visible pane across painted frames. Moving off clears
the pane; observer snapshots omit its details; world, Manager, scene, stage,
Entity, Sprite and texture identities remain unchanged. The existing ground
pickup witness also clears its retired hover selection. The complete owned
workshop and installed Bates scene reports both finish with `errors: []`,
`failedRequests: []` and their local server stopped with `pid: null`.

The combined workshop supervisor received SIGTERM (exit `143`) before it wrote
its aggregate report. Its child continued within the original timeout and
completed the full workshop report successfully; an independent check confirmed
all eleven observed test processes had exited. The child's launcher exit code
was not observed and is not invented. Bates then ran separately with supervised
exit `0`. The recovered witness receipt records this qualification explicitly;
the interrupted supervisor is not relabelled successful. Default graphics and
the existing scheduling switches were retained, with no software override or
hardware performance certification.

Four accepted copied-project primary batches retain twenty selected UI/icon,
state and current-field helper bodies with independent executable byte checks
and complete bounded reachable control flow. The HP, lock, hour and basic-ID
helper batch uses **559 bytes across nine windows**; its initial overlong lock
window remains a rejected diagnostic. The original executable and all nine
original Ghidra project files remain unchanged. This verifies the reached
noncritter arithmetic/selection rules, not the unimplemented Critter effect,
full-window, AP or queued-refresh services.

The private accepted receipt is
`local-data/test-results/2026-10-18-selected-details/verification-attempt1.json`;
completed native reports and `native-recovered-attempt1.json` sit beside it.
Source exports remain under
`local-data/research/position-refresh-2026-10-18/`. Retail artwork and these
private records are ignored by Git. Wine gameplay and native-window pixel
parity remain separate verification work.
