# Original position terrain

Authoritative completed PC and NPC steps can refresh effective Wading from
hash-pinned SEC ground entries and the original tile-name metadata. The server
owns that mutable bit; clients receive its public projection and apply a separate
presentation override. Imported object/prototype flags and original source bytes
remain unchanged. This is a bounded substage of position refresh, not full native
event-32 execution or native world bootstrap.

## Native rule and ordering

The retained `00444270` body distinguishes offset-only mode `0` from nonzero
position refresh. For nonzero modes it captures the object's LOCATION before
the ordinary PC jump-point and script stages. Unless FLAGS contains
`DisallowWading` (`0x04000000`), it queries `004D71A0`. That wrapper obtains the
tile ART selector through `004D70B0` and asks `004EBB30` for tile-name metadata
mask `0x2`. A zero result clears Wading (`0x00020000`) if present; a nonzero
result sets it if absent. DisallowWading skips the query and preserves the bit.
WaterWalking is not a terrain-refresh gate.

The Wading-only calls to the high-level flag setters are also bounded:
`0043D0E0` sets the requested Wading mask and `0043D280` clears it. Both perform
rectangle invalidation before and after the flag change. The Wading-only branch
does not add Dynamic, alter Off, or take the other flag-specific light/delegate
branches. Its render-flags read/write preserves the same value. These findings
do not grant the rest of either general flag setter.

`AuthorityServer` samples terrain immediately after physical placement. For the
PC this precedes exits, tile Use, sector Use and direct-follower NewSector.
An exit or later script teleport does not resample its destination as part of
that older step. NPC AI arrival refreshes terrain before its tile-dispatch
callback. A later script/callback fault preserves the completed placement and
terrain result, while the script transaction retains its normal rollback.
Quiet bit changes mark a mutation for publication even before a route finishes.

## Source rule and import

The optional rule is `rules/OriginalPositionTerrain.json`:

```json
{
  "format": "openarcanum-original-position-terrain",
  "version": 1,
  "profile": "original-sec-tile-metadata-v1",
  "sectors": [
    {
      "mapId": "Your map",
      "sector": {
        "path": "OriginalPositionTerrain/0.sec",
        "sha256": "<SEC SHA-256>",
        "sourceEntry": "maps/Your map/0.sec"
      },
      "tileNames": {
        "path": "OriginalPositionTerrain/tilename.mes",
        "sha256": "<MES SHA-256>",
        "sourceEntry": "art/tile/tilename.mes"
      }
    }
  ]
}
```

`loadOriginalPositionTerrainContent` validates exact plain-data declarations and
snapshots them before source awaits. It reuses the branded whole-sector v2
terrain intake, without the item-birth flag projection. Full SEC parses and
supplier buffers are discarded after compact ground/name tables are captured;
point witnesses are bounded and created lazily. There is no sparse tile-only
position profile. Numeric SEC filenames supply original sector axes; runtime
positions transpose them once as `[original y, original x]`.

The content identity binds the position profile and underlying sector catalog.
Sector entries, byte hashes and tile-name metadata enter that catalog identity;
packaging paths do not replace original source identities. When the authority
also has `OriginalGroundSources`, the service requires the exact admitted world
and complete matching SEC source entries, hashes and coordinates. Independent
owned worlds can opt in without that source-world capability.

When enabled, a reached map/sector without captured coverage faults explicitly;
it is never assumed dry. DisallowWading still skips that lookup. With no rule,
there is no automatic terrain refresh and the source/birth bit remains the
fallback.

The private import CLI retains complete SECs and one original tile-name table
from a supplied ZIP:

```sh
node scripts/with-local-tmp.mts node scripts/import/import-position-terrain.mts \
  --archive /path/to/original-data.zip \
  --map "Your map" \
  --output local-data/position-terrain-candidate
```

Repeat `--map` for additional explicitly selected maps. The bounded importer
checks every ground selector, emits the rule and retained bytes plus
`TerrainImport.json`, and preserves existing output: identical imports are a
no-op, changed or edited imports produce a separate candidate. It does not edit
the source archive, download retail assets, select installed VFS winners, or
prove that a ZIP supplier matches a different native aggregate/SEC profile.
The runtime's source-world matching checks still apply.

## World state, saves and public projection

`AuthorityPositionTerrain.prepareRefresh(actor, capturedLocation)` admits an
actual registered object of any of the 18 native entity types at that exact
current pose. The original terrain stage precedes the PC/NPC tile-script gate;
inventory objects, scenery and other noncritters therefore require the same
Wading calculation. Off and Destroyed are not additional terrain-stage gates.
The service pins the
headless Manager, canonical world/maps, allocation leases, component/prototype
identities and unchanged source flags. Critter component guards apply to PC/NPC
objects; noncritters require their canonical Base and Prototype instead.
Its reversible participant writes only
the instance's `terrainWading?: boolean`; it restores the exact prior own-field
descriptor or absence on rollback. Prepared state cannot revive a released or
reused allocation. Disposal rejects further work.

The current live movement callers still refresh PCs and NPCs. Generalizing this
service does not enable notification 32 for items or static objects. Their
checkpoint universe and public presentation must also retain the effective bit
before that queue integration can be admitted; the existing critter-only save
and wire shapes below remain unchanged.

The shared effective value is:

```ts
entity.terrainWading ?? entity.base.flags.has('Wading')
```

This separation follows the existing `scriptOff` pattern. It preserves source
checks for fixed and born NPCs, merchant admission, reference bindings and
prototype inheritance. It does not modify `Visual.render.flags`, add Dynamic,
or change WaterWalking. Entity pool initialization removes the old override.

Checkpoint schema **36** includes mandatory `critterTerrain` with version `1`
and sorted `{id, wading}` rows for the complete actual registered PC/NPC universe,
including registered Off/Destroyed critters. The controlled PC uses its
authority ID; other critters use their stable source identity. Source-only
records without ECS allocations and noncritter Items/Containers are not rows.
Saves record actual effective booleans, including DisallowWading and a bit left
at a dry teleport destination. Restore does not infer Wading from saved poses.
It validates the complete candidate universe, including actual staged NPC
registration, and joins the ordinary checkpoint apply/rollback sequence after
AI placement. Source flags remain the baseline throughout.

Rewinding a save from before a generated NPC's birth is a deliberate exception
to the candidate roster equality check. The NPC birth service retains that
future allocation for deterministic replay and supplies an opaque proof of
exactly those omitted future identities. Only those rows reset to their captured
creation Wading bit; a saved inactive row remains authoritative. Missing ordinary
rows, injected future rows, forged proofs and proofs from another world reject.

The current rules identity is
`movement-doors-ownership-attributes-weight-scripts-ai-equipment-combat-travel-creation-original-regions-dialogue-party-generators-calendar-social-campaign-merchant-items-containers-ground-tile-sector-follower-terrain-scripts-v51`.
Older development saves reject. Authority protocol **13** carries the same
small `critterTerrain` shape, but only for the exact union of already-public
`actors`, `npcs`, `managedNpcs.objects` and `generatedNpcs.objects` IDs. Overlap
between NPC rosters deduplicates; actor/NPC identity conflicts, missing rows,
extra undisclosed IDs and nonboolean values reject. This adds no private source
catalog, AI brain, inventory, reference-cache or script state to the wire.

`ClientCritterTerrain` stages fixed NPC/PC overrides in the accepted snapshot
transaction; generated NPCs stage theirs with their allocation participant.
Both use actual allocation guards and rollback, preserving source Base flags.
The client never resamples SECs to choose this bit. A same-pose or paused
snapshot can change it without waiting for an animation or locomotion update.

## Bounded artwork presentation

The primary `0043B390` ordinary artwork branch tests Wading and the absence of
WaterWalking (`0x00040000`). The non-Flat branch uses a 15-screen-unit downward
offset and a lower 15-unit alpha pass with byte alpha `92`, followed by the
ordinary upper pass. The rectangle/crop and scale order matters: the depth is a
destination interval, not an arbitrary percentage of the ART source image.

The current client Sprite reads effective Wading at presentation time. Its own
WebGL filter attenuates premultiplied RGB and alpha together below the calculated
waterline, without altering ART textures, logical pose, source offsets,
hotspots, depth ordering or shared atlas resources. WaterWalking bypasses this
artwork effect while preserving the authoritative Wading bit. The native
graphics claim is bounded to ordinary non-Flat PC/NPC artwork with native scale
100, default blend and full ordinary alpha. Owned geometry tests also exercise
scaling, flips, frame changes and camera transforms; those are not a retail
pixel comparison or a claim about the original camera.

Flat's unusual source-Y branch, nonordinary blend/constant-alpha modes and
undersized destination frames are outside this presentation profile. Unsupported
plans preserve baseline artwork instead of inventing an approximation. Native
shadow placement/darkening is separately visible in `00443620` and is not
implemented by this Sprite effect. No light, ambient sound, town-map,
selected-object, full Flat, queued-event-32 or full-bootstrap behavior is
claimed here.

## Primary evidence and verification scope

All addresses below refer to the supplied executable SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
Private exports remain local; no executable bodies or retail assets are
redistributed in this document.

| Retained evidence                                                                                                                                                                                              | Supported substage                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `local-data/research/original-merchant-runtime-2026-10-15/copy-initialization/00444270.{c,asm}`                                                                                                                | Nonzero refresh ordering, captured LOCATION and DisallowWading gate                           |
| `local-data/research/original-merchant-runtime-2026-10-15/generator-birth-world/004d71a0.{c,asm}` and `local-data/research/original-merchant-runtime-2026-10-15/generator-birth-world-detail/004ebb30.{c,asm}` | Tile lookup and metadata mask `0x2`                                                           |
| `local-data/research/original-ground-queries-2026-10-17/original-position-refresh-prerequisites-primary-attempt1/`                                                                                             | Exact setter `0043D0E0`, tile lookup leaf `004D70B0`, flags reader `00443F80`                 |
| `local-data/research/original-ground-queries-2026-10-17/original-wading-render-primary-attempt1/`                                                                                                              | Exact `0043D280`, `0043B390`, `00443170`, `00443620` C/ASM and PE-matched bounded raw windows |

The accepted four-function Wading/render report SHA-256 is
`1f478d9cbb3d28fb2e62b1bb05a0485515d31513baac1c0726818c47fb3d2638`;
its derived-project finalizer is
`original-wading-render-derived-project-attempt1/derivation-verification.json`,
SHA-256 `522338898fecc575d1f98d43fb175cadacab65f199d9d4af7e9fb2428f38d543`,
under the same ground-query research directory. All four bodies and reachable
raw instructions complete; original-project and 45 frozen-input guards pass.
The prerequisite three-function report SHA-256 is
`e7f0b2aca8c55d3c0a70213450b06ec4fbef3d6b6bccd616747cac1d7bf024aa`.
The earlier copy-initialization report SHA-256 is
`774cecdd5b589b8a3a47c5a94ae82db08b5921b5fc82ec35acbbdc9c0305f2fa`.

Focused suites cover complete byte-backed coverage and compact SEC metadata,
actual Manager/Prototype lifetimes, descriptor rollback, poisoned declarations,
source/prototype tamper, staged NPC checkpoints, client exact-roster admission,
and real Sprite resource/transform lifetimes. PC movement tests use original
source intake and compiled owned tile/sector scripts, including wet exits and
late faults. The separate NPC Server/AI witness observes committed occupancy and
effective Wading at the position-script coordinator boundary, then delegates unchanged;
its owned world has no tile catalog, so it does not prove a compiled NPC tile
invocation. The original-data Bates gameplay smoke below now includes the
terrain rule. Retail wet-artwork pixels, comparison with the original under
Wine and the rest of native position refresh remain separate acceptance work.

## Runtime verification

The TS7 production build passes for **964 authored files**, all **2,399 retail
scripts** and **nine owned scripts**. Test typechecking also passes. Complete
Node test discovery has **3,747 passing tests across 283 files**, with no skipped
or cancelled cases, including 69 new terrain/presentation cases.

That test total consolidates successful per-file executions: 928 tests from the
first 64 files of `full-attempt2`, 2,816 tests from the remaining 218 files in
`full-attempt3`, and three normal-launcher contract tests run separately under
their intended limits. The earlier runner stopped at an outdated handbuilt
checkpoint fixture. Its raw failures remain retained. Only two standalone test
entrypoints changed before the suffix rerun; the receipt verifies those repairs,
unchanged production/shared inputs and exact current source coverage. This is
complete consolidated coverage, rather than one uninterrupted successful run.

The private receipt is
`local-data/test-results/2026-10-17-position-terrain/run3/verification.json`,
SHA-256 `5b63b15f1220411055b3514955ec44132ec25074300a8699d71c3ccf5345b9c2`.
It rechecks **25,145 source/build inputs** and **25,492 referenced files** by
content and final file state. Focused/per-file tests retain the 512 MiB old-space,
8 MiB semi-space and 1 GiB data limits. Jobs run sequentially using project-local
temporary storage. The full build took 1:01.96 at 1,944,132 KiB peak RSS.

The actual WebGL stage-pixel harness passes **23 RGBA sample checks** with no
application or GL errors. Its owned two-color atlas exercises the downward
offset, alpha band, WaterWalking, a transparent hole, frame changes, trimming,
mirroring, ART scaling, camera zoom and dry restoration. The report is
`local-data/test-results/2026-10-17-position-terrain/owned-wading-pixels-attempt1.json`.
These checks validate the implemented presentation against explicit owned
expectations; they do not compare retail artwork with native output.

The terrain-enabled original-data Electron smoke also passes, with no
application errors or failed requests. Bates renders **2,983/2,983 tiles** and
**72/72 roofs**; movement, doors, containers, checkpoint save/rewind and pause
checks pass under protocol 13. Its report is
`local-data/test-results/2026-10-17-position-terrain/native-game-attempt2.json`.
The importer retains all nine original Bates SECs, covering **36,864 ground
cells**. Those sectors contain no wet tiles, so wet/dry transitions and the
waterline effect are demonstrated by owned worlds and artwork. Full queued
event-32 refresh, native bootstrap, Flat artwork and shadow parity remain open.
