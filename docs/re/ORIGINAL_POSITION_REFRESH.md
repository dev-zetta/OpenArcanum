# Original position refresh

`executeOriginalPositionRefresh` implements the control flow of `00444270`
for modes 0, 1 and 2. Its host must provide every service synchronously. The
coordinator supplies no sector-loading, hover, rendering or allocation proof.
It therefore does not itself enable the live notification32 lane.

The handler captures FLAGS and render147 at entry. Nonzero modes also capture
LOCATION once. Terrain uses the entry Wading/DisallowWading bits; later world
callbacks retain that LOCATION while reading the current map at each stage.
For the local PC, townmap, roof, wall and camera-anchor updates precede the
jump callback. PC/NPC tile Use follows the jump. Selected-object refresh
receives both the local PC and the captured hover object. Mode2 then reaches
the local PC sector notification and light synchronization. Mode1 skips those
last two stages. Mode0 only conditionally writes render147 and invalidates.

The final render word is the **entry word masked with `0xF9FFFFFF`**. It does
not merge later light writes. Editor mode restores the entry FLAGS after
terrain side effects. A later callback fault retains earlier committed effects
and prevents the remaining callbacks and final writeback. Each reached stage
rechecks the subject's allocation lifetime.

## Shared render state

`AuthorityRenderState` owns an unsigned render147 word per explicitly admitted
allocation/key. It validates real Manager leases, component/prototype aliases
and canonical world maps. It supports direct completed-stage writes, reversible
transaction batches, exact candidate registration and private checkpoints.
Unknown initial words are rejected rather than inferred from a converted
`Flags` set. This separates the original numeric transient word from modern
renderer flags.

The object-light integration uses this same current word. Light synchronization
and subsequent position writeback must never maintain independent current
copies. The modern light bootstrap's explicit creation word remains a modern
initializer; it does not attest original sector/bootstrap history.

## Ordered client presentation

The version2 position journal carries private roof, wall and camera stages with
their captured coordinates. Every row includes a fresh unsaved authority-world
ID, independent `positionEpoch`, map epoch, sequence and revision. ACKs carry
the same world/position session and acknowledge only callbacks that completed.
`positionEpoch` begins at1, survives travel, and renews on checkpoint/world
replacement. Ordinary `scriptEpoch` still protects scripts, items and private
script effects; its travel increments do not retire captured position work.
Delayed ACKs from an older position lifetime cannot prune new rows.

The client buffers sequence gaps, rejects altered replays and expires old map
resources. Source-map callbacks must drain before map retirement; destination
callbacks wait for their actual resources. A callback fault consumes that row
and halts the remainder instead of replaying unknown external effects. Camera
capture stores the anchor; viewport centering is a separately named modern
adapter. Ordinary per-frame roof/wall polling remains active without an admitted
ordered presentation profile.

The optional snapshot marker is
`positionPresentation: {version: 2, worldId, positionEpoch, mapId, mapEpoch}`.
The private event channel is `authority:position`; its owner ACK channel is
`authority:position-ack`, with `{version: 2, worldId, positionEpoch, sequence}`.
A server enabling the profile must publish each reached map context before its
stages. The client retains profile transitions in a bounded FIFO, including
intermediate maps during asynchronous loading and increasing script epochs;
a final latest-map snapshot cannot substitute for a missing context.
Checkpoint renewal expires the old position FIFO and ACKs. Private stages and
ACKs require a completed owner join. Version1 was never advertised by the live
server and is not admitted by this optional profile. The current surrounding
authority transport is protocol14, including when the profile is absent.

This transport is groundwork for the complete handler host. It must not be
advertised by a server whose selected-object, sector-query, light-population
or scheduler capabilities are incomplete.

## Examine scripts

`AuthorityScripts.prepareExamine` resolves the live SAP_EXAMINE0 attachment.
The local PC is the triggerer and the selected object is the attachee. An empty
slot permits the caller's default. Both RunDefault and SkipDefault commit
successful script state/effects; faults roll back the current script
transaction. Hover admission and the original description/requirement UI remain the
caller's responsibility. This is not a replacement for `00441B60` description
formatting.

The [modern owner Examine panel](../OBJECT_EXAMINE.md) now connects real Pixi
hover to the live hook and source-backed base-description selector. A separate
mandatory-delegate coordinator preserves original selected display/requirement
ordering. Detailed original windows and requirement services remain incomplete; the
modern panel grants no full native refresh capability.

The six delegates reached by `00557370` preview integer requirements; they do
not execute use, attack, pickup, movement, spell or skill commands. Their common
`004B7790` can write the required-points global and notify the local PC's AP
display, then returns a Boolean which the caller ignores. The mandatory
`preview*Requirement` host methods therefore return synchronous Booleans;
false does not veto completed Examine/display effects. The accepted cost closure
also retains the backward `004B77BD` branch into `004B777B`, where nonzero
`006810E0` replaces the supplied requirement with four. Its runtime value is
not inferred. The three-body report is retained at
`local-data/research/position-refresh-2026-10-18/original-selected-cost-primary-attempt2/report.json`,
SHA256 `9f21c982e08ac7b36e73b4690ea19cfe0c6d2856470a614e94efdc0b2fa9b81e`.

## Executable evidence and remaining work

The complete handler is retained at
`local-data/research/travel-2026-10-14/ghidra/00444270.{c,asm}`. The selected
refresh bodies are in `original-selected-light-primary-attempt1` under
`local-data/research/original-ground-queries-2026-10-17/`.

The new `original-refresh-query-cleanup-primary-attempt2` export covers eight
explicit bodies: list destruction, node free/allocation, sector unlock, UI
callback bridge, current ObjectID getter, positional-ID constructor and its
static-domain predicate. All bodies/windows match the supplied executable;
the postexit receipt verifies the original Ghidra project is unchanged. Report
SHA256: `07b6770b51140888995e07bcc0766e7c00a4f464270266b6dcac372694fca6f7`.

The current-ID getter `00407EF0` initializes a live null ID before notification
capture: noneditor static-domain/static objects receive LOCATION, transient
TEMP_ID and current map; other objects use the GUID initializer. It publishes
the ID to the permanent cache and marks the object modified. Serialized source
ObjectID bytes remain immutable. The live registry now admits source-null
static initialization with genuine source-history TEMP_ID and a declared
numeric current map. It never substitutes source null for a live notification
subject.

`OriginalCurrentObjectId` implements that getter's branch/read/publication
order and the positional constructor's final bytes behind explicit synchronous
hosts. It preserves all six padding bytes, separates GUID generation and ID
validation delegates, and rejects recursive use of the same host. The detached
constructor does not reproduce incremental writes to a locked native record.
Exception cleanup releases a host lock as a modern safety policy; it makes no
native fault-parity claim. The live registry binds this initializer to its
mutable current-ID overlay and retained source-history TEMP_IDs. Its GUID
initializer remains the explicitly named modern codec.

The live source-ground ledger maintains all18 loaded/Find domains for its
admitted source profile. The paired static-query service now binds saved
reference recovery to those ordered buckets, including the separate warmup
and positional-fallback cleanups. Neither current IDs nor loaded membership
are rebuilt from a final ECS census; loaded-list queries add no Inventory
filter. See [reference recovery and its bounds](ORIGINAL_RUNTIME_REFERENCES.md).

Full queued original-world execution still needs sector acquisition/eviction,
authoritative native selected detail/requirement services and a scheduler
policy. Opted-in population lights now share the final reference/ground commit;
this closes that lifecycle dependency without advertising the queued handler. Ordinary movement uses immediate
modes0/1/2; the distinct post-load Teleported scan produces queued mode2 work.
The live server does not yet advertise the full handler or ordered presentation
profile. Wine behavior/pixel parity has not been established by these kernels.

## Verification

The latest recovery/presentation/requirement increment passed **568 tests across
24 files**, the full TS7 production build for **1,099 authored files / 2,410
scripts**, and built Bates gameplay/checkpoint checks with clean application
logs and stopped server. It rechecks 7,825 source/data pins and the nine original
Ghidra project files. See [current evidence and its limits](ORIGINAL_RUNTIME_REFERENCES.md#verification).
This includes the version2 optional transport and semantic requirement API;
it does not enable the complete live refresh host.

The earlier coordinator run passed **576 tests across 27 files**, each in a fresh
process with a 512 MiB heap, 1 GiB data cap and 90-second deadline. It covers
the coordinator, real light/canonical-word integration, genuine staged births,
retained transaction cleanup, current-ID branches, client FIFO/ACK lifetimes,
Examine rollback and existing authority-world/relocation/runtime regressions.
Peak focused-test RSS was 221,496 KiB. This is targeted coverage, not a full
repository test run.

The full TS7 production build passed for **1,062 authored source/declaration
files** and **2,410 script modules** (2,399 private original and 11 owned).
The built Bates scene passed movement, input, doors, containers, lighting,
townmap, pause and checkpoint checks with empty application-error and failed
asset-request lists, followed by a stopped local server. It used the default
graphics driver and the five established scheduling switches, without a
software-renderer override. Runtime was 87.30 seconds; peak runner RSS was
353,564 KiB. This does not establish an unmodified-default frame fix or Wine
pixel/hardware-performance parity.

The final audit verifies unchanged implementation/test hashes and all frozen
primary inputs:
`local-data/test-results/2026-10-18-position-refresh/final-audit-attempt1.json`,
SHA256 `767884a205abe8751606bb60e2cdc7ebbd165a24cd020f263037eec2bbe0f3ea`.
The focused receipt is `focused-attempt3.json` in that directory; the runtime
receipt is `bates-default-driver-attempt1.json`. Earlier failed fixtures,
staging checks and typing attempts remain preserved in local logs/receipts.
