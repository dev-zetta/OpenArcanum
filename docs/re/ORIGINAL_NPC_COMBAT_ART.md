# Original NPC combat artwork

Native NPC defenders may opt into a separate, byte-verified combat-art catalog.
Standing-only rotation keeps its original admission rules. Merely declaring an
animation number does not make a clip available or authorize an animation write.

`rules/OriginalNpcCombatArt.json` is optional. It requires Native combat, a
version 4 `OriginalSourceAttacks.json` target declaration, and that target's
`OriginalNpcRotation.json` standing catalog. Startup captures the catalog for
the actual target's original MOB/PRO and includes its identity in world content
identity and the actor animation checkpoint. An incompatible checkpoint is
rejected through the existing content-identity checks.

The version 1 document has `format: "openarcanum-original-npc-combat-art"`,
`version: 1`, and an `actors` array. Each actor declares:

- `actorId`, `sourceSha256`, and `prototypeSha256` for the loaded Source NPC.
- `missingArt` and `names`, retaining the original filename-resolution tables.
- `clips`, each with an explicit `weapon` and `animation`, original `source`,
  converted `meta`, and eight ordered `stages` containing `rotation`, `stage`,
  and `texture` references.

Every file reference has `path`, `bytes`, and `sha256`; original sources also
have `sourceEntry`. Supported roles are standing (0), throw (14), attack (20),
and low attack (21) for the captured Critter or UniqueNpc body. FallDown7 and GetUp8 may be explicitly captured for supported weapon words;
unarmed death roles17,18,19 may also be declared; admitting their
artwork does not implement their NPC actions. Each requested
role is resolved again through the original MES/missing.dat rules. This retains
real fallback aliases, such as the GnomeVillager's Default throw resolving to
the Unarmed throw file. A role is admitted only when its declared raw file and
canonical converted paths agree with that resolution.

The loader decodes the raw ART and checks the source palette, all eight
directions, every frame's geometry, hotspot and motion, indexed PNG pixels,
palette and transparency, and Meta timing/action-frame fields. The catalog
retains immutable per-direction motion and timing data. Version 1 admits only
ordinary eight-direction ART with source flags zero and the actor's captured
palette. Additional bodies, equipment, palettes, and unsupported ART layouts
need their own verified content.

`readOriginalNpcCombatArtClip` checks a word's body, palette, shield, weapon,
animation, and frame against captured content. `validateOriginalNpcCombatArt`
models the native file-existence query: it ignores frame bits, while word/clip
admission checks the frame range. An uncaptured role raises
`UNSUPPORTED_ORIGINAL_NPC_COMBAT_ART`; it does not invent an available fallback
or a missing-file verdict. Content objects use private ownership checks and
become invalid on teardown.

The initial unarmed standing clip is supplied by the existing standing catalog,
including its original FPS, action frame and verified eight-direction atlases.
It needs no duplicate combat declaration. Frame admission still enforces that
standing clip's single frame; the existence query retains its frame-ignoring
native behavior.

Catalog-backed defenders publish `source-npc-body-v1` through protocol 28. The
detached body includes the actual prototype, initial Source AID, content hash,
current canonical AID, screen offset and selected clip metadata. The resource
path comes from the original resolver, preserving missing-art aliases. The
client reconstructs dynamic character selectors from that path; it never writes
the imported visual or puts a character path into the static `Original/...`
resource-path field. Source identity, complete clip acquisition and metadata
are checked before displaying a server frame. Playback does not extrapolate
while waiting for the next authoritative frame.

The private original-data check for William Radcliffe (prototype 17190) verified:

| Requested role | Original file  | Frames | FPS | Action frame |
| -------------- | -------------- | -----: | --: | -----------: |
| Default Stand  | `ghmvgxba.ART` |      5 |   5 |            4 |
| Default Throw  | `ghmvgxao.ART` |     11 |  12 |            4 |
| Default Attack | `ghmvgxbu.ART` |      9 |  15 |            6 |

Fresh server startup, queries in all eight directions, invalid-frame/role
rejection, public save/load, and teardown were checked with these original
files. The retail files and generated atlases remain in ignored private data.

The catalog backs the `42B9C0` combat-mode/current-word adapter, attack begin and
frame updates, and public defender body playback. See
[NPC attack body](ORIGINAL_NPC_ATTACK_BODY.md) for the current original-data
counterattack and checkpoint witness. Full NPC death/corpse behavior, general
outgoing damage, campaign coverage and pixel parity remain separate work.

## Knockdown and recovery artwork (2026-11-13)

The original critical-hit path reaches NPC knockdown, whose recovery animation
was absent from the captured catalog. Unarmed GetUp8 is now an explicit server
content role and an accepted `source-npc-body-v1` client frame. The current importer also captures the original Default-weapon aliases for
FallDown/GetUp. Each alias needs its own verified catalog entry; declaring
unarmed artwork alone does not admit another weapon word. The client retains the conscious life marker
and shows only committed frames; a final FallDown frame is not proof of death.

The private William Radcliffe capture verifies these original clips:

| Requested role    | Original file  | Frames per direction | FPS | Action frame |
| ----------------- | -------------- | -------------------: | --: | -----------: |
| Unarmed FallDown7 | `ghmvgxah.ART` |                   11 |  11 |           10 |
| Unarmed GetUp8    | `ghmvgxai.ART` |                   19 |  14 |           18 |

All88 FallDown and152 GetUp frames have zero movement deltas. The fresh Source
server loads the actual actor's private content brand and verifies native ART,
Meta and every atlas frame/pixel in all eight directions. Queries cover every
frame; out-of-range frames and uncaptured weapon/animation roles are rejected.
Detached client-frame decoding accepts the actual GetUp selectors. These are
content and presentation checks, not execution of NPC goals62/63 or a new
desktop/Wine comparison.

Use the redistributable importer with private original inputs:

```sh
npm run local -- node scripts/import/import-npc-combat-art.mts \
  /path/to/unpacked_data.zip /path/to/actor.mob /path/to/actor.pro \
  Map/Sector/X/Y/Npc/actor.json /path/to/private-output
```

It parses the native NPC MOB and matching PRO, honoring instance overrides to
the body/palette. The same archive supplies `missing.dat`, UniqueNpc names and
resolved ART files. The output captures initial unarmed Stand, Default Stand,
Throw and Attack, plus unarmed and Default FallDown/GetUp and three unarmed death roles. Canonical
fallback aliases remain explicit; for example, Default Throw resolves to
Unarmed Throw. Complete source/timing/palette/direction metadata is retained,
including preserved trailing source bytes. The profile currently supports
Critter and UniqueNpc bodies with a static initial standing clip and ordinary
eight-direction artwork. It does not publish arbitrary Monster or gait data.

The output includes both NPC rotation/combat declarations, their bounded
source files, selected-palette atlases and an `Import.json` inventory. It is
for one explicitly selected NPC: installing it alongside other actor catalogs
requires an explicit reviewed merge of their actor arrays. The importer never
updates a running world or merges source declarations silently. Identical
imports are no-ops; edited output produces a separate candidate with a
comparison report. The original-data run preserves all seven previous combat
clips, including converted metadata and atlas hashes, byte for byte.

The additional clip and its catalog references change content identity. The
verification creates a separate private fixture and a fresh world; the old
pre-critical save is rejected and is not rebased. A newly captured save restores
all50 gameplay sections exactly except `savedAt` in an independent process,
then resumes a250ms production async frame with unchanged HP and no PC attack.
Both accepted processes have zero game diagnostics, healthy worlds and clean
teardown. Content brands expire when the server closes.

Private receipts under `local-data/test-results/2026-11-13-npc-knockdown-art-`
include `import6684-runtime.json`, `fixture6689.json`, `live6691-runtime.json`
and `fresh6692-runtime.json`. Initial owned fixtures omitted ART bpp and used
the wrong original Throw alias; those two failed test runs are excluded from
acceptance. `import6683` completed import but misread the decoder's motion
property in its reporting harness. `api6685` used an incorrect diagnostic
export path. `live6690` called a nonexistent diagnostic subscription; its
corrected successor uses the established diagnostic capture. These harness
failures remain recorded separately from accepted content/runtime checks.

The NPC action now has an experimental implementation with its own request,
word-write and common-goal ownership. Its end-to-end critical-hit acceptance is
still pending. See [NPC knockdown runtime](ORIGINAL_NPC_KNOCKDOWN_RUNTIME.md)
for the current implementation, verification boundaries and remaining work.
The artwork-only checkpoint witness above used World73/Native18/rules128;
the runtime candidate uses World74/Native19/rules129 and protocol37.

## Stunned artwork (2026-11-13)

The next actual critical hit reaches stun 0x40. The importer and native catalog
now admit explicitly captured Stunned 23 roles. William Radcliffe's unarmed and Default
requests resolve to Default `ghmvgxbx.ART`:8 frames in each direction,6 FPS,
action frame 7 and zero motion in all64 frames. All eleven earlier roles remain
unchanged. Client catalog bodies present all frames without extrapolation and
retain conscious collision; other fixed profiles do not gain23.

See [NPC critical stun](ORIGINAL_NPC_STUN.md) for the original order, exact
encounter/save evidence and the separately verified goal57 runtime. The
artwork tests establish content admission and playback; the runtime witness
additionally verifies actual Stunned words, seven cycles and recovery. No new
Wine or desktop parity claim is made.
