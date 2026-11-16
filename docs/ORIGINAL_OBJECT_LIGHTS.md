# Original object lights

Opted-in authority worlds now bind source-backed light fields to the complete
active allocation population, including runtime births and inventory transfers.
One transaction owns references, ordered spatial effects, canonical render147
and logical lights. The client owns only their projected GPU resources.
Original bootstrap, the complete queued position-refresh host and native
buffered-pixel parity remain unfinished.

## Source fields and defaults

An object has a base light and four independent overlay slots. The source
fields are `LIGHT_FLAGS`, `LIGHT_AID`, `LIGHT_COLOR`, `OVERLAY_LIGHT_FLAGS`,
`OVERLAY_LIGHT_AID` and `OVERLAY_LIGHT_COLOR`. The old converter discarded the
three overlay arrays. Its `Visual.light` output is consequently insufficient
to recover the original light configuration.

The field-presence bitmap selects either the entire instance field or the
entire prototype field. It does **not** select a supplier independently for
each array index. A null selected array or absent sparse slot returns DWORD
zero. For `OVERLAY_LIGHT_AID`, zero is an actual ART identity; it must never be
rewritten to the inactive sentinel `0xffffffff`.

`OriginalObjectLightContent` captures the raw six-field envelope and verifies
the supplying PRO/MOB/SEC or mobile aggregate, plus the converted owner and
prototype files. These facts do not allocate an ECS entity or a native light
handle. Binding them to an exact current Manager allocation remains an
authority-host responsibility. Ambiguous legacy source-to-JSON correlations
are rejected rather than inferred from nearby objects.

Light ART admission independently checks the original ART and name table,
playback metadata, frame geometry, hotspot, motion offsets, palette and atlas
pixels. Original main-object artwork aliases are a separate compatibility
question and do not become verified through light admission.

Literal AID0 has a separate optional `art.literalZero` supplier: the original
Tile name table, whole Tile ART, Meta/Stage JSON and atlas PNG. It preserves the
selected palette's RGB vectors and transparent key rather than substituting a
gray or procedural mask. The retained retail Tile0 has FPS8 and one frame, so
it creates no animation19 timer. An independently owned multi-frame supplier
checks that a logical timer can still requeue while the family0 AID remains
unchanged. RGB0 may omit a zero-contribution public mask; it never permits the
host to skip reached ART metadata or rewrite zero to `FFFFFFFF`.

## Logical state

`OriginalObjectLightState` keeps mutable owner-field overlays separate from
live nodes. A live node has an allocation generation, ART identity, flags,
cached RGB, location and offsets. Imported source documents stay immutable.

The verified flags used here are Off `0x1`, Dark `0x2`, Animating `0x4`, indoor
ambient `0x8`, outdoor ambient `0x10`, animation-start block `0x20`, and Modified
`0x80`. The name of `0x20` intentionally describes the observed predicate;
these routines do not establish a complete day/night policy. Role markers are
base `0x08000000` and overlay0 through overlay3 `0x10000000` through
`0x80000000`.

Relevant original behavior:

- Synchronization processes base, then overlays0–3. It can create, update or
  remove nodes, but does not relocate an existing node.
- Requesting both ambient flags selects indoor. Flag and ART writes use the
  first matching role marker, which can differ from the node's physical slot.
- Refreshing an ambient-following node updates its cached RGB. Clearing that
  flag retains the cached ambient color. It does not restore the imported
  custom color.
- Custom color clears ambient-follow flags and updates the owner color.
- A successful animation advance can change node offsets without moving the
  owner's position. It writes ART identity back to the owner.
- Off does not itself prevent animation startup. Frame counts above one use
  an interval of integer `1000 / fps`; zero FPS is explicitly rejected by the
  modern host instead of reproducing an unsafe native division.
- Node generations distinguish a removed light from a later allocation in the
  same slot. Retired GPU handles cannot mutate their replacements.

The reducer accepts only completed position writes. Native sector-list
admission, detach/prepend behavior, crossed loaded-sector predicates and
timer ownership cannot be inferred from that pure operation.

## Selected overlay-light removal

`AuthorityObjectLights.prepareOverlayLightRemoval(actor, index)` prepares a
direct participant for one already admitted owner. Script callers use
`stageOverlayLightRemoval(actor, index, draft)`, with an overlay index0–3 and
the genuine configured ScriptEngine draft. The latter captures the reached
map, LOCATION and offset, and rejects staged travel rather than synchronizing
against a different final pose.

The selected removal uses the actual `43EE10` setter with flags0, AID`-1`
(`0xffffffff`) and color0, in this order:

1. Read the stored overlay node from field14A. If it exists, `D8620` stops its
   matching event19 timer only when its Animating4 flag is set, then clears
   that flag.
2. Write the overlay flags, AID and color, even when the stored node is NULL
   or the inactive field still contains nonzero flags or color.
3. Clear bit31 of the canonical render147 word.
4. Execute `D9590` synchronization mode1 over the base and all four overlays.
   Existing nodes retain their own LOCATION. Reached creation, retirement,
   ordered-list changes and animation timers use the normal light lifecycle.

This can recreate another active field whose node was previously removed.
Base and unrelated overlay timers are preserved or changed by that actual
all-five synchronization; removal is not a blanket timer cancellation.
Repeated cleanup still performs the field writes, render mask and sync1.
Neither a no-Light EyeCandy row nor a scratch light index proves an empty
stored slot.

Source-backed owners join captured `remove-overlay-light` operations through
`preparePopulation({...options, draft})`, producing one reference/render/light
candidate. `hasOverlayLightOperations(draft)` lets the finalizer retain a
cleanup-only batch. An unjoined captured prefix rejects commit. The separate
owned subset uses `finalizeDraft(draft)` to seal its one participant. Both paths
retain rollback barriers, canonical-render preflights, partial-apply undo and
terminal candidate release; two candidates cannot independently own the same
light epoch.

The explicit constructor alternative `ownedEmpty` has profile
`owned-five-empty-light-slots-v1`. Each declared actor must be a genuine
current owned-combat Resources allocation with its canonical prototype and
loader-time instance/PRO document identities. Each declaration supplies an
unsigned initial render word. The service owns five real mutable field triples,
five NULL logical node slots, empty timer/list/alias storage and its canonical
render owner. The initial all-five sync is an authored initialization policy.
Missing native BSS or missing ART does not supply it.

This policy is closed to the declared subset and empty fields: every slot has
flags0, AID`0xffffffff` and color0, with no nodes, statics or animation timers.
Restoration rejects a forged active slot. Its content identity uses stable
document hashes and declarations, while current Manager leases and component
identities are checked separately. It can restore into a fresh genuine world
with the same content. It does not admit retail NPCs, items or an incomplete
source light population.

The Server currently binds this separate owner as `ownedSpellLights` for the
explicit owned item-spell policy when a complete source light owner is absent.
It contains the controlled PC, has its own private version1 snapshot, and
projects genuinely empty resource/emitter arrays. A genuine complete source
owner continues to use its population version2 snapshot. The separate owned
field is included in checkpoint49 and the world content identity. These stored
fields support cleanup execution; they do not certify a live native Healing
Salve route or native light pixels. See [item spells](ORIGINAL_ITEM_SPELLS.md).

## Server/client boundary

The authority owns light fields, nodes, animation clocks and ordered emitter
state. The client owns GPU masks and temporary atlas leases. Light modules do
not advance through a client Sprite animation clock.

Current numeric render147 belongs to the shared `AuthorityRenderState` service.
Light reducers read that word and stage their resulting write with the light
transaction. Snapshots reflect the current canonical word, including a later
position handler's masked entry overwrite. The population batch prepares one complete genuine render-binding candidate,
including its final words. Restore uses that same owner instead of installing a
second independent render snapshot. See [position refresh](ORIGINAL_POSITION_REFRESH.md).

Pending light participants retain only a weak service reference and scalar
token. Publication, discard, supersession and teardown release their private
candidate graphs. Genuine Manager registration admission precedes staged
callbacks; an unplaced birth requires its declared canonical map before first
installation. Later ordinary travel remains possible.

The public projection contains opaque emitter incarnations, ordered poses,
RGB, Off/Dark presentation state and source-pinned resources. It exposes no
owner GUID, hidden inventory owner, source path, raw mutable fields or native
pointer. Its world epoch, map and revision must match the enclosing snapshot.
Client map retirement, world replacement and superseded asynchronous loads
revoke publication authority.

The client loads the exact Meta JSON, Stage JSON and PNG bytes named by the
projection's hashes. It creates a private frame from those bytes, avoiding a
possibly older Sprite cache entry. An atlas lease releases its own frame and
decoded atlas, never another object's shared artwork.

An authority lighting profile must cover the complete ordered union,
including static SEC lights, before the Scene bypasses its legacy static
masks. Partial source catalogs must not silently duplicate or remove lights.

The live profile requires complete active owner admission, one matching
controlled-PC prototype and complete static SEC coverage. The legacy admission
path also requires homogeneous ground on each map and one consistent constant
indoor/outdoor ambient pair across the selected maps. Births, currency and movable items use the real population commit
seams below; unknown provenance or a missing reached material rejects admission.
Worlds without the profile retain their existing rendering path. In particular,
the ordinary Bates world has no complete opted-in population catalog and still
uses its legacy static-light path.

Current checkpoints use **schema50 / rules v69**, ending in
`item-spell-goals-live-casting-cancellation-realtime-actions-source-spell-world-v69`.
The optional light projection uses **protocol16**. The source private version2 light
state records stable reference keys/incarnations and seed identities alongside
owner fields, nodes, aliases, ordered lists, timers and clock2. Actual ECS IDs
remain allocation-checked runtime details; a fresh world may remap them without
changing saved source identity. Read-only preflights run before physical writes;
saved light state installs after the exact candidate allocation, physical world
and script Off state. Animation advances the public frame revision without
expiring unrelated private command views through the gameplay mutation revision.

### Original map ambient schemes

The selected source spell world can instead declare byte-backed
`OriginalMapLighting.json`. Its registry, mapinfo and scheme MES files join the
genuine loaded maps and original ground suppliers. A nonzero SEC light scheme
overrides the mapinfo default; zero selects the default. Runtime sector
coordinates retain the converter's original-axis transpose.

Seven complete executable functions recovered through the guarded Ghidra copy
establish mapinfo selection, scheme loading, the 24-hour parser and hourly timer
callbacks. Each scheme row contains outdoor RGB first and indoor RGB last.
Missing intermediate hours use one signed integer division per channel, then
repeated additions; this differs from rounding a floating-point interpolation.
The loader rejects missing endpoint hours and incomplete suppliers explicitly.

The host samples the current canonical game hour and active player sector after
committed world/calendar changes. This is a modern scheduling policy. It does
not reproduce native event13's remaining deadline or its load-time reschedule.
Saved ambient colors must match the saved map, position and calendar candidate.

The optional client projection carries both ambient colors. Indoor and outdoor
floor runs share light masks while using separate composition buffers. Runs
preserve the real sorted child order; Pixi's reverse-order `removeChildren()`
return value must not determine that order. Object sampling follows the genuine
ground environment, and roof tint follows outdoor ambient. Wall tint retains
the documented modern approximation. Focused tests cover source selection,
integer interpolation, admission and rendering ownership; native raster parity
remains unverified.

## Verification scope

The selected overlay-removal file passes **14 focused cases** under the
512MiB heap, 8MiB young-generation and 1GiB data caps. It covers a real animated
overlay and surviving base timer, NULL-node field writes, recreation through
sync1, all overlay indices, a genuine source population join, missing-finalizer
rejection, late-fault and partial-render-apply undo, same/fresh-world restore,
owned empty storage, foreign owner/draft rejection, stale prototypes and
disposal. This is focused service coverage. The following historical build,
GPU and native receipts do not certify the later overlay-removal increment.

The 2026-10-18 [private final receipt](../local-data/test-results/2026-10-18-light-population/verification-attempt1.json)
passes with SHA-256
`6c70c00fdb5c40378db6430c41a2ed30ab4916ff423060b64f0d2244ed52c90b`.
That delivery used schema43 / rules v60, ending in
`object-terrain-runtime-references-source-ground-order-light-population-v60`.
It verifies 7,836 recorded code/data input pins, every script source/compiled
supplier and the unchanged nine guarded Ghidra originals and source executable.

Selected capped verification passes **1,013 tests across 51 files**, with no
skips, cancellations or todos and a peak process RSS of 371,084 KiB. Its
[focused receipt](../local-data/test-results/2026-10-18-light-population/focused-combined-attempt1.json)
combines the unchanged first 21 passing files with 30 fresh processes after a
standalone terrain-lifetime test fixture correction; production inputs did not
change. This is selected regression coverage; the full repository and UI suites
were not run for this delivery.

The receipt includes 17 seed/provenance, 18 population-batch, 12 operation and
seven existing actual-server light cases. The six new actual-server cases also
pass: complete initial binding, two born Containers, genuine direct lamp
pickup/drop, late-fault undo, held-pose restoration on the same and a fresh
server, retained-future rewind/replay, idle animation and existing NPC Off.
They preserve immutable source inputs and shared reference/render/light
ownership.

That delivery's full production TS7 build passes for **1,110 authored files and 2,410 script
modules**: 2,399 retail and 11 owned. Its recorded elapsed time is 62.65 seconds
and peak process RSS is 2,314,420 KiB. Source, compiled and supplemental script
supplier hashes are checked by the final receipt.

That delivery's owned GPU run passes **21 stage-pixel probes** on SwiftShader,
including ordered bright/Dark composition, all five slots, colored Tile0 and
its transparent key, movement, frame changes, camera transforms and resource
retirement, with no application errors. The separate actual
`ClientEngine`/socket run also passes movement, idle authority animation,
checkpoint, advertised-exit travel, superseded-adapter retirement and real
stage readback. Its 1,426-file input remains unchanged and its server stops
cleanly, with no application errors. These checks use the modern full-resolution
lighting model; they do not establish native buffered-grid or Wine pixel parity.

That delivery's Bates gameplay run passes in 94.3 seconds with empty application
errors and failed requests and clean server shutdown. It uses the default
driver with `--disable-gpu-vsync`, `--disable-frame-rate-limit`,
`--disable-backgrounding-occluded-windows`, `--disable-renderer-backgrounding`
and `--disable-background-timer-throttling`, with no software-renderer override.
Bates still exercises its legacy static-light path, not a complete original-world
population catalog. This test profile does not certify an unmodified-default
launch, hardware performance, original bootstrap or the full live type32 host.

The following renderer and Bates results are retained from the preceding light
delivery. Their original scope remains separate from that final receipt.

Owned GPU fixtures verified the ordered bright/Dark rule against pixel readback.
A separate real `ClientEngine`/socket run loaded the admitted atlas bytes and
rendered seven initial emitters, then moved, animated while idle, travelled and
rewound a checkpoint. It checked the same world/player/Manager/socket,
superseded adapters and exact saved emitters, with paired lit/unlit stage
readbacks. It used an explicit software-rendering/frame-scheduling test
profile. The lower-level mask fixture also passed on the host's Intel ANGLE
renderer.

The earlier ordinary Bates gameplay smoke passed with the established software
graphics profile, including movement, doors, containers, checkpoints and pause. Its
original default-driver attempt reached a visible ready scene but received no
animation frame callbacks, including a separate probe. That failure is retained.

A later retained default-driver run passed the complete Bates smoke with only the five
frame-scheduling/background-throttling test switches. It selects no `use-gl`,
`use-angle` or unsafe SwiftShader override, and records empty application errors
and failed requests with clean server shutdown. This isolates scheduling options
as sufficient for that successful run; the unmodified-default launch and exact
driver behavior still need investigation. Wine/native buffered pixel parity is
also unverified. No production graphics flags are changed by these fixtures.

## Rendering policy and remaining native work

The original direct-point routine `0x004D89E0` applies lights in list order,
saturating each RGB channel after each addition or subtraction. Bright and
Dark lights therefore cannot be freely reordered.

The client floor-light layer uses a modern full-resolution approximation
derived from that direct-point color rule. This is not a claim of parity with
the original buffered grid. Recovered `0x004DE900` writes bright and Dark
contributions into separate positively saturated buffers; the final buffered
composition remains a separate research boundary.

The native shared clock pump, network/combat gates, original object-pool
bootstrap chronology and the complete queued position-refresh chain remain
separate engine work. A deterministic modern per-map MMO host policy must be
identified as such; it must not be described as native startup parity.

## Primary evidence

The reference executable SHA-256 is
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
Evidence is retained privately under
`local-data/research/original-ground-queries-2026-10-17/`:

- `original-light-runtime-primary-attempt1/report.json`: 24 recovered bodies;
  SHA-256 `10975a2505f157e208171827b85d4f9c4393e87751bb9941a0c2b3b86e0e32d4`.
- `original-light-defaults-primary-attempt1/report.json`: 11 bodies closing
  whole-field selection, defaults, ART metadata and ordinary clock behavior.
- `original-light-composition-primary-attempt2/report.json`: nine bodies;
  SHA-256 `b22a76070b64a675d74cd019049cb84ab4e00eb6405862a67316f746c95e6231`.

The 2026-10-18 light-population receipt additionally pins
`local-data/research/position-refresh-2026-10-18/original-light-pixel-primary-attempt1/report.json`:
one recovered body at `0x00502E50`, SHA-256
`96ed314fa505ca54de63cd17e1d05bfcd4d68e2cd9855bea4f9aefd10fee5f51`,
with its matching C, assembly, raw PE window and successful derived-project
finalizer.

The selected setter evidence is retained under
`local-data/research/spell-engine-2026-10-18/`:

- `original-item-spell-overlay-removal-primary-attempt1/report.json`: exact
  `43ECF0` and `43EE10` bodies and their two bounded raw windows, SHA-256
  `889a243ab8ecec2990389753916743f8d684162653577243cfa8782a96d27336`.
- `original-item-spell-overlay-removal-derived-project-attempt1/derivation-verification.json`:
  successful finalization with source originals unchanged, SHA-256
  `99561b1de06611e86260f0276f73a1d17fe03e517cbb7bfb6e4ac2def43bde1d`.

Existing lifecycle exports supply `D8620` timer stopping and `D9590` sync1.
The two setter bodies alone do not close a complete spell, UI or light lifecycle.

All exports used bounded derived Ghidra projects and verified that the nine
guarded original project files remained unchanged. CE code was used for
navigation; the executable-backed exports above are the semantic evidence.

## Live population integration

`AuthorityObjectLightSeeds` distinguishes raw original fields from explicitly
owned five-slot policy. Initial source allocations join branded source rows;
legacy converted initial allocations additionally match the actual Manager's
loader-time owner and canonical PRO document fingerprints. Those detached
fingerprints are captured before loader defaults and are bound to the genuine
allocation token. A matching filename, prototype or present `Visual.light`
component cannot mint this grant.

Startup Gold/clothing use their genuine startup allocation and raw PRO witness.
NPC copies use the exact copied source member and generator template digest;
Item and Container births use their real source template. Owned templates,
including owned Gold, instead declare all five ordered `{slot,aid,flags,color}`
triples in `rules/OwnedObjectLightSeeds.json`, bound to the actual template
identity. An authored all-`FFFFFFFF` array is explicit absence policy, not a
claim about original bytes. A null or missing original array slot remains
literal zero under whole-field fallback.

`AuthorityObjectLights.preparePopulation` consumes the real final reference
allocation capability, exact registry, genuine common registration and complete
active executable binding universe across all eighteen types. Source-only rows
and inactive retained futures are excluded. It prepares one canonical
`AuthorityRenderState.prepareBindings` participant and one logical light state.
Only an unchanged reference key/incarnation/seed can preserve current mutable
fields and node identities.

Per-owner seed reads use an explicitly selected-allocation reference reader.
It checks the actual pending candidate, phase/epoch, selected components,
prototype and allocation lease, plus the genuine registration's open lifetime
and exact registry identities. This lifetime record contains weak references
and never approves registry contents. Newly staged actors still require the
full staged-member proof. Complete roster, population, apply and undo checks
remain mandatory, so unrelated registry corruption cannot commit through a
successful selected read. Applied-before reads are limited to genuinely
unchanged registrations; closed or superseded registrations are rejected.

The separate ordered operation stream contains `admit`, `synchronize`,
`capture`, `remove`, `move`, `offset`, `flags`, `render`, `mask-render` and
`retire`, plus the selected `remove-overlay-light` operation above. These are
data, not authority. Admission requires the genuine final
allocation; it creates no node. A final roster difference does not invent a
native synchronization or removal. Retirement requires its actual removal
prefix and cannot silently unlink remaining lights. The compatibility flat
modern birth policy is admitted only with its explicit owned five-slot seed.

The initial Server bootstrap is an explicit modern policy: admit all active
bindings, then synchronize unheld allocations in the captured registry order.
It makes no claim about original allocation, cache or initialization chronology.
Later script births and currency join the final-world hook after
`AuthorityItemTransactions.finalCandidate`; NPC generation joins its real
final-world callback. Direct pickup/drop supplies its captured operation plan
to `InventoryOwnership.prepareGroundReferences`. AI and party/PC movement
supply operation-time poses and offsets, rather than a reconstruction from the
final registry.

The represented native lifecycle distinctions are:

- Ground pickup `4417A0` captures physical-slot fields through `D9990`, then
  removes through `D9A90`, before loaded unlink and Inventory/parent writes.
- General cleanup `443770` removes through `D9A90`, then masks the working
  render word with `89FFFFFF`; it does not capture fields first. Native
  remove-all is itself gated by current render147 bit31.
- Drop clears Inventory, places the object with zero offsets, writes render147
  zero, then synchronizes. Held destruction retains this drop prefix before
  cleanup and Destroyed marking. Destroyed alone does not retire an allocation.
- Changed LOCATION uses the existing-node movement path. Equal-LOCATION offset
  handling preserves each node's independent LOCATION, uses that node's sector
  for detach/prepend, and does not replace it with the actor's current LOCATION.
  Failed native list updates retain their pose. The complete surrounding
  refresh0/1/2 handler is still a separate live integration boundary.

`AuthorityWorldCommit` installs references, spatial lists, then the shared
render/light batch after registration and physical state. All derived undo
preflights and undo precede physical rewind. A partial apply or cleanup failure
keeps a sticky barrier; retrying or discarding cannot silently permit earlier
physical undo. Terminal publication releases every candidate even when a
notification fails. Apply and undo consume before/installed capabilities;
publication reviews live leases, reference revision and canonical state after
the common registration may already have irreversibly published.

Version2 light restoration uses the exact saved active allocation universe and
common registration. It restores fields, lists and timers directly, omits
inactive futures, and cannot adopt their later mutable state. Replayed retained
allocations receive a new reference incarnation; a fresh host can restore saved
newborns through genuine staged registration. This is modern world persistence,
not native pointer serialization.

The complete queued notification32 host, synchronous native sector acquisition,
original bootstrap parity, native network/pause gates and full buffered-light
pixel composition remain outside this delivery. Public projection and owned GPU
checks do not establish Wine, original-driver or original buffered-render parity.
