# Original window vaulting

Vault14 now runs through the authoritative World, common path bank, PC Motion
and CurrentAid owners. A retail-window replay witnesses selection, facing,
trigger-frame crossing, applied undo and return to the parent walking path.
This is a bounded human-PC slice in the explicit native profile. Campaign-wide
window coverage, active movement saves and desktop/Wine parity remain open.

## Native flow

The complete 512-byte table at005A73D0 matches all128 DWORDs in the supplied
executable. Eight explicitly selected callbacks were exported from an
independent Ghidra project copy; the original executable and project were
preserved. Existing position/frame exports resolve the called movement helpers.

| Operation                                 | Original callback | Implementation                    |
| ----------------------------------------- | ----------------- | --------------------------------- |
| Biped and optional Portal permission      | 4288A0            | `originalVaultInteractionAllowed` |
| Select Vault13 or Walk1                   | 42BD40            | `selectOriginalVaultAnimation`    |
| Face the accepted path byte               | 42C780            | `faceOriginalVaultPath`           |
| Begin the jump                            | 42D7D0            | `beginOriginalVault`              |
| Advance frames and trigger bit4           | 42D910            | `updateOriginalVault`             |
| Cross the adjacent cell at the trigger    | 42F000            | `crossOriginalVault`              |
| Consume the path byte and resume movement | 42F140            | `finishOriginalVault`             |

Movement61 can push14 after the biped/permission query. Goal14 selects Vault,
faces the current path direction and, when necessary, pushes Portal11 with its
original50ms delay. Trigger bits4/8 permit one crossing during the animation.
The crossing preserves the actor's screen point by subtracting the original
isometric direction vector from its offset while changing packed LOCATION.

Completion increments the existing path index. Even directions retain the
actual adjacent-query output, including partial writes on failure; odd
directions explicitly clear extraTarget. A failed even query marks the path
exhausted but still runs the original movement tail. A continuing path returns
through `0x31000000`, preserving its parent and path bank. No second route or
synthetic destination is created.

An important distinction is430490: it calls43EAF0 and replaces screen offset,
including the defining global Y base. Completion sets the negated old offset;
it does not add that delta. The exhausted branch sets(0,0). The live host joins
43E770/43F7F0/4423E0 through genuine Source position, Ground, References,
tile-script, light and render participants. Its selected nonfloating profile
has zero temporary Y lift; Floating remains unsupported. The ignored40D9F0
query still reads the actual headless local-PC policy. The native zero
extra-target LOCATION becomes the scheduler bank's `null` sentinel, rather
than a target at the map origin.

## Source artwork and content

PC content declaration8 adds `vault`. The original `hmmuwxan.ART` resolves to
Unarmed/Vault: eight directions, four palettes, nine frames,8fps, trigger2 and
motion flag2. Intake checks original bytes, source resolution, metadata, every
palette's indexed PNG pixels and signed frame deltas. Raw weapon0/1 words retain
their original identity while filename normalization selects Unarmed artwork.
Metadata readers support the four captured palettes; the CurrentAid writer's
separate palette policy is unchanged.

An original-data fixture adds65 runtime atlas files, the raw ART and a separate
declaration8 to a copy of the existing data. Its original declaration remains
unchanged. Startup, the existing genuine PC path query and completed checkpoint
restoration pass with a new content identity, unchanged actor position/artwork,
zero game diagnostics and clean teardown. Older content checkpoints are rejected.
This is content/save acceptance, not a witnessed live Vault or window crossing.

## Native window state and rendering

The native server profile opts into Source windows in the Portal controller.
Their raw Portal words retain their identity, use frames0/1 and change only
the native flag mask420. A legacy Door category cannot supply a Window role.
Window snapshots are labelled accordingly; the client plays the exact announced
Vault frame using Unarmed artwork without advancing it from local time.
Protocol37 carries the explicit `vault` animation mode. Rules127 rejects older
content/checkpoints; World73 now carries Native18 for active PC action saves.
The Native reader now validates Window0/1 and420 separately from Door frames
and430. Completed open-window checkpoints restore in a fresh original-data
world and through another save/load cycle.

## Witnessed scope

Normal movement reaches the retail window beside(84131,90224). Its native
Use/11/12/70 sequence opens it and proceeds into Vault. The bounded closed-window
run witnesses crossing and all nine Vault frames before its diagnostic CPU
budget ends. A second run opens the same Window through the already implemented
original script operation88, then completes Vault and pops back to40/8/61.
Neither run edits Source locations, saved poses or ART deltas.

At trigger frame2 the player moves from(84131,90224) to(84130,90224), replacing
offset(-20,-10) with(20,10), which preserves the screen point. Applying and
rolling back that crossing restores the full recorded pose, Ground and
Reference state. Completion negates the final offset(10,5) to(-10,-5), installs
Walk and preserves the parent path. Real server snapshots expose Vault frames;
client tests verify atlas selection, crossing and absence of local ticking.

Fresh verification covers47 content cases in separate processes,59 Native
checkpoint cases,26 client cases,7 Portal-state cases and18 ordinary PC-motion
cases. One existing GC-lifetime case remains skipped. The separate20 numeric
Vault and44 goal-run cases cover the original interpreter and callbacks.
These counts describe the initial binding increment. Broader public attack coverage,
general NPC vaulting, uninterrupted full-route completion and real-time
performance remain separate work.

## Active approach and Vault saves (2026-11-12)

Native18 saves the actual retained PC action, operand References and physical
motion together with the complete common scheduler and its path bank. The
active motion image records location, signed pixel offset, artwork word, frame
interval, frame-start game time and numeric cell identity. It carries no key,
entity, callback or writer capability. Ordinary public route movement keeps
its existing centered-idle save policy.

World restoration reserves a new real common cell, resolves every retained
operand through the genuine candidate References and Manager leases, then
rebinds Motion and CurrentAid to that same allocation. A Vault word requires
the restored World/Motion/common provenance. Ground and lighting candidates
use the saved physical offset, not immutable retail `Base.offset`. Their final
population check runs after the real physical owner installs. A future frame
start relative to the saved ScriptEngine clock is invalid.

The parser and live owner share the admitted PC stack definitions: attack
18/79/61, item-use40/8/61, Vault14 and its Use11/12 children, plus the existing
attack19 and knockdown62/63 lanes. Other numeric kernel support does not grant
an NPC or a different Source actor that role. Missing or aliased cells,
operands, words and timing reject before installation.

Original-data capture6472 reaches the same retail Window using genuine public
movement, opens it through original operation88 and captures three committed
boundaries: Vault frame1 before crossing, frame2 after crossing, and the resumed
parent Walk. Three fresh-process replay6475 runs restore each exact pose,
action and scheduler image, then perform another active-to-active save/load.
Both Vault saves finish at the identical recorded Walk boundary; the approach
save matches its next original continuation. A paused production frame stays
frozen, and `advanceSimulationAsync` resumes it after the public Resume command.

Rollback6476 rejects a future clock, a foreign cell generation and an aliased
word. A deliberate exception after complete Source/Reference installation
rewinds the retained active pose, scheduler, Ground, References, Resources and
scripts. The prior common allocation then executes again. All these runs have
zero diagnostics and clean teardown. They witness this selected PC, direction
and item-use approach, not a full campaign, general NPC Vaulting, public distant
Attack or desktop/Wine raster parity.

New receipts use `2026-11-12-pc-active-motion-` under `local-data/test-results/`.
The corresponding frozen harnesses are in
`local-tmp/scratch/pc-active-motion-root-2026-11-12/`.
Focused6477 passes209 checks across the codec, Motion, CurrentAid, client and
numeric kernels. Its four conditional lifetime skips are each run separately
with `--expose-gc` in lifetimes6479; all four pass at the unchanged focused
memory limits. This is213 distinct checks, without treating a skip as a pass.

Private research is under `local-data/research/2026-11-10-pc-vault/attempt1/`.
Verification receipts use the `2026-11-10-pc-vault-` prefix under
`local-data/test-results/`. The original-data copy and frozen runners remain in
`local-tmp/scratch/pc-vault-root-2026-11-10/`.
