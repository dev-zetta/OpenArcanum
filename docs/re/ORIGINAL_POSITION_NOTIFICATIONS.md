# Original position notifications

The engine now separates native notification-32 queue machinery from the
ScriptEngine's delayed script calls. The queue is a private, world-owned kernel
with explicit reference and refresh hosts. Physical movement uses a shared
script coordinator with explicit native mode 1 or 2. Full original-world queued
position refresh remains unfinished: loading a source reference does not grant
permission to execute all the original handler's world and rendering delegates.

[Live object references](ORIGINAL_RUNTIME_REFERENCES.md) now join the real
server's initial, startup, NPC, item, Container and Gold lifecycles, direct
travel, ground transfers and checkpoint41 restore. The isolated queue also
has a versioned modern checkpoint preserving both ordered lists, references,
clock, next ID and fault state at an idle boundary. That queue format is not
yet installed as a live server lane or serialized as an ordinary native save.

## Queue and clock rules

The original type-32 descriptor selects Game-Time, one object parameter, handler
`0043EAC0`, no cleanup callback and no ordinary-save persistence. The handler
returns immediately for a null current handle; otherwise it invokes position
refresh `00444270` in mode 2. It is not the Teleport script hook.

An immediate request is due one game millisecond after the current clock. Native
DateTime compares the unsigned day word first, then the unsigned millisecond
word. Addition wraps unsigned DWORDs and normalizes only when milliseconds are
strictly greater than 86,400,000. Exact midnight representations therefore stay
distinct. Clock input already contains game-time scaling; the queue does not
multiply it again or read the host wall clock.
This kernel represents an enabled queue lane. Global queue-disable/editor
gates, wall-clock pumping, pause and turn-based clock selection still belong to
the future native scheduler host.

Each request is a separate node. Equal due times insert before existing peers;
there is no implicit object-ID deduplication. During dispatch, ordinary requests
enter the pending list, while the original immediate-wrapper policy forces main
list insertion. A new request at current time plus one is ordinarily future
work even when inserted directly into the main list.

After dispatch finishes, pending promotion checks only current pool-handle
validity, without dispatch recovery or a Destroyed/Off filter. It consumes an
invalid node; a valid node is recaptured from its current object and reinserted
at its original due time. Native null handles count as pool-valid. Recapture
updates saved static LOCATION/map hints and retains the slot's unwritten bytes.
The two insertion reversals matter: equal-time requests A then B enter pending
as B,A, then promote into main as A,B ahead of equal-time existing main nodes.

A due node leaves the main list before validation and callback execution.
Invalid references and ignored callback return values never automatically retry
or requeue it. The isolated game lane yields after its 501st processed node,
including invalid nodes. The complete native pump shares a counter across three
clock families; this kernel does not claim those other families or their pause
and turn-based policies.

## Saved references and live allocations

`OriginalNotificationReferences` models the written fields of `00443EB0`, one
declared object-parameter slot of `0045B620`, and `00443F80` recovery. It keeps the
current two-word handle separate from all 24 saved ObjectID bytes, a two-word
saved LOCATION, the saved current map and the untouched four-byte slot tail.
Capture accepts the prior 40-byte slot instead of assuming native zero
initialization. Null and Destroyed capture preserve unwritten ObjectID bytes;
Destroyed additionally writes the original sentinel in its union word.

Live mobiles save LOCATION zero. Statics retain LOCATION as a recovery hint.
Static recovery requires current-map equality, the full positional query and
its cleanup, then the ObjectID lookup. Cache-only lookup does not implement that
query. A valid current handle follows native generation validity without a
new invented saved-ID equality check. Recovered objects are checked for
Destroyed; Off alone does not suppress them. A nonnull saved ID paired with a
zero current handle skips ordinary recovery unless forced validation is
explicitly requested.

These are pure data/host operations. Raw native handles, source IDs and decoded
references grant no ECS ownership, active-map scope or bootstrap chronology.
The eventual authority facade must also prove the current Manager allocation,
map/world lifetime and complete supported handler profile. Source-only objects
remain inert until those execution requirements are implemented.

## Position script coordinator

`executeAuthorityPositionScripts` receives an already captured LOCATION and an
explicit mode. Mode 1 runs tile Use. Mode 2 also runs sector Use and the captured
direct-follower NewSector sequence for the controlled PC. It does so even when
the object's location and sector have not changed, as required by queued type
32. Each reached service reads the actor's current map, while retaining the
LOCATION captured before an intervening jump or script teleport.

Tile, sector and individual follower effects use the existing separate
transactions. A later fault preserves earlier committed effects. Sector
writeback completes before the direct-follower roster is captured. The
physical movement adapter still samples terrain before exits and script
callbacks, and abandons a route superseded by a teleport. NPC movement uses
the same tile coordinator after its terrain refresh.

This coordinator supplies the script substages. The new
[full refresh coordinator](ORIGINAL_POSITION_REFRESH.md) preserves the complete
mode-dependent ordering, captured entry render word, selected callback's two
arguments and partial-commit behavior. It requires a complete synchronous host;
its presence does not enable queued original-world admission. Existing
camera-follow and roof rendering are not evidence of those ordered
captured-LOCATION callbacks.
The [roof](ORIGINAL_ROOF_OCCLUSION.md) and
[wall](ORIGINAL_WALL_OCCLUSION.md) profiles now supply source-backed roof
FILL/FADE, coverage, wall selection and horizontal fading through a modern
current-PC render adapter. The frame host runs roof refresh before wall refresh;
explicit captured-location seams keep those calculations separate from the
current PC pose. They do not connect the queue or establish the complete native
refresh ordering.

## Lifecycle and checkpoint scope

Queue records contain detached scalar/byte data; the queue does not retain its
host callbacks or ECS graphs between pumps. Prepared enqueue is reversible
until superseded. Disposal expires outstanding operations and clears both
lists. The inspection DTO is private diagnostics, not a public projection or
an admitted save format.

`prepareBatch(requests, {gameTime, clearForMapClose32})` prepares all requests
and an optional type-32 map-close clear as one reversible participant. A later
transaction failure restores both lists and the prior next-ID value together.
This avoids trying to undo several independently prepared enqueues after their
mutation epochs have superseded one another. Requests retain their original
order, duplicate targets and forced-main policy; no deduplication is added.

The explicit detached candidate clock determines each due time. It does not
advance the last-pumped clock: a delayed script's candidate clock can be ahead
of the authority's committed calendar until its transaction succeeds. Candidate
times older than the last pump reject. ScriptEngine now supplies its sealed
candidate clock through a frozen `ScriptFinalizationContext`; ordinary draft
reads remain revoked. Querying that revoked draft or substituting the previous
committed clock is incorrect. This batch API supplies neither mutable reference
registration nor a live scheduler connection. Private
[all-object terrain checkpoints](ORIGINAL_OBJECT_TERRAIN.md) use schema39 /
rules v56 while retaining the protocol13 character audience.

JavaScript host faults consume the current node and freeze the lane, preserving
earlier effects and preventing automatic retries. This is an explicit modern
safety policy, not a claim about native exceptions. The owning authority must
choose an admitted checkpoint policy: a drained boundary or a separately
versioned modern snapshot. It must not silently omit pending work or serialize
it as an ordinary ScriptEngine timer. The notification delivery retained schema
36 and protocol 13 because the live source world did not enqueue this native
lane. [Town-map exploration](ORIGINAL_TOWNMAPS.md) now uses schema 37 / rules v52
with protocol 13; it does not yet connect the native queue to world refresh.

## Native evidence

All addresses refer to the locally supplied executable SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
Private executable bodies, assets and debugger/export artifacts remain ignored.

The exact five-function copied-project batch is retained at
`local-data/research/original-ground-queries-2026-10-17/original-position-refresh-queue-primary-attempt1/`.
It closes `0045A970` (comparison), `0045AA10` (clock advance), `0045B750`
(pending promotion), `0045BCE0` (map-close dispatch) and `0045BD70` (typed removal
from both lists). Original project and frozen input guards pass. The typed
removal of 32 establishes this lane's removal substage; the other map-save,
party and queue delegates do not become implemented through that result.

The pending delegates `0045B7A0` and `0045BB40` are independently closed at
`original-position-refresh-pending-primary-attempt1/` in the same research root.
The five-function report SHA-256 is
`a57df9afd5cdad16ad94dd25be1fad9758fc0af4dac47ee8e6dc715831f54eff`;
its derived-project finalizer is
`3ff4a2774abd89a0d59331f4c7da746aa25251f033c817da25b6d63ded44af26`.
The two-function pending report is
`1e7d53ff018326611bb1f5f2dd2628ded57206aa094993ff8fe3d026899a691a`;
its finalizer is
`0beb60cc39e37e3ae7a15810faa07c81567965339ceeabfddb93e2c440a9f540`.

The four local-PC delegates are now exported with complete PE/CFG evidence at
`original-position-refresh-pc-primary-attempt2/`, report SHA-256
`435dc3ac030f09f0e66a26eac14d4b1480c029c304b5b4927d4335dc47ce6d0d`,
finalizer `49bfe7f9a01d826dec510aa189e2b1a51978435a0cc62243f14680b411e166d9`.
The roof body required a precise proof of its guarded 13-target switch and
table; the unsuccessful first export is retained separately. These bodies show
real town-map discovery, roof fading and wall queries, plus a two-word camera
center store. Their complete export establishes implementation evidence, not
implemented engine services or witnessed native gameplay.

Earlier capture, enqueue, validation and pump bodies are retained under
`local-data/research/item-destruction-timers-2026-10-15/ghidra/`.
The stronger recovery export is under
`local-data/research/original-ground-queries-2026-10-17/original-position-refresh-prerequisites-primary-attempt1/`.
The original bootstrap trace establishes a witnessed traversal before event
dispatch; it is not an event-processing acceptance trace.

The next five-function copied-project batch,
`original-selected-light-primary-attempt1/`, closes the exact bodies of
`004D8500`, `00444020`, `0043C270`, `0057CCF0` and `0057CD60`. Its report SHA-256
is `5d71bb08c37556ebb0703b825f2842c84e70a97f3b4f14ed79dadadea2dc8ac4`;
the derived-project finalizer is
`f5a2d8ddcfbe7962e63a1b67b6083ae56d7e1d4d6c2cd9eddf87165c5dd167f5`.
All five bodies and raw windows complete, with unchanged original inputs.
The roof color function reads a mutable global; its zero-initialized storage
does not establish the runtime roof color. The selected-object callback can
run the target's Examine script before publishing its description. It therefore
requires an authoritative script stage, rather than a presentation-only stub.

The 22-function light batch, `original-light-lifecycle-primary-attempt1/`,
adds complete bounded bodies/windows for object-light synchronization, creation,
removal, updates, initialization and ambient setters. Report SHA-256:
`ee8c59415df78a417392b39796e83bfe069ec5d37747e4909b6db3681bf4a0b0`;
derived-project finalizer:
`31a7de36bc325e3bd77c1168fb661ddd147496b68409fe1322d6350dc0dad8b5`.
Original source and project guards pass. These facts constrain the remaining
implementation:

- Synchronization processes the base light, then four overlay slots. Existing
  handles update ART, flags and custom color in that order. They do not move to
  the object's new location in this routine; light movement has separate calls.
- Light flag updates combine flags and write back to the owner. Repeated
  synchronization therefore cannot be modeled as copying an immutable source
  descriptor into the renderer.
- The routine sets transient render bit 31, but position refresh later writes
  its entry-captured render word. Merging the latest word would change this
  ordering.
- The outdoor color is mutable global `00602EA8`; indoor color is `00603408`.
  Successful initialization packs white, and later setters replace these values.
  Initialization alone does not establish a loaded map's current color.

The batch does not close every reached light delegate. Sector registration,
movement, animated-light scheduling, the enabled ambient refresh tail and the
live hour-to-color caller still need their own implementation/evidence. The
current static SEC-mask composition and empty object-light class do not supply
those services. Existing roof tint is consequently unchanged by this research.

## Runtime verification

The full TS7 production build passes for **970 authored source/declaration
files**, all **2,399 retail scripts** and **nine owned scripts**. Current test
typechecking also passes. The final focused run has **197 passing tests across
14 files**, with no failures, skips or cancellations. This includes **51 new
cases**: 13 reference, 26 queue and 12 script-coordinator tests. It is a selected
regression run, not a new complete-suite result.

Queue cases cover duplicate/equal-time ordering, forced main versus pending
insertion, double reversal during promotion, raw-reference recapture with the
real pure handle pool, null/Destroyed handling, stale prepared operations,
rollback, bounded processing and fault consumption. Empty thrown strings and
empty Error messages freeze both dispatch and promotion. Coordinator cases
exercise real ScriptEngine transactions, independent commits, captured
LOCATION/current-map ordering and superseded physical routes. Existing terrain,
tile, sector, follower and party-travel integration files pass too.

The private final receipt is
`local-data/test-results/2026-10-18-position-notifications/run5/verification.json`,
SHA-256 `9b59d9b35fb9c27a1716ad5feaaee94a07a3e4dc8cae2e174cbe29807fcf5c45`.
It rechecks **13,451 project inputs** and **58 production runtime outputs**.
The input inventory excludes Markdown and ignored dependency/private/build
data; it is not an all-installed-dependencies attestation. The successful full
build comes from run4. Before reusing it, run5 proves that only two standalone
test-fixture files changed, with current production inputs byte-identical,
then reruns strict test typechecking and all 14 selected test files. Earlier
failed attempts remain intact.

A separate final audit rechecks the current project/runtime hashes, retained
logs and game report, and all **2,408 compiled script modules** against their
manifest hashes and current editable TS sources (including the retail symbol
helper). Its receipt is `run5/post-doc-audit-attempt2.json` under the same
test-results directory, SHA-256
`7a1bfaed4bc447b8e532f8f0d49105abf489b6ef77cdb99096a58826373b50fd`.

The regression work also removes concrete test-world retention paths. Cleanup
hooks now clear their resource cells, and sequential multi-world cases dispose
and yield between worlds. The final sector unit/movement files pass at
215,880/209,260 KiB peak RSS under the unchanged **512 MiB old-space / 8 MiB
semi-space / 1 GiB data** per-file caps. No diagnostic limit was increased.
Builds, tests, Ghidra and Electron ran sequentially with project-local temporary
storage.

The original-data Electron gameplay smoke passes with no application errors,
console errors or failed requests, and clean local-server shutdown. Bates
renders **2,983/2,983 tiles** and **72/72 roofs**; movement, doors, containers,
checkpoint save/rewind and pause checks pass under protocol 13. The report is
`local-data/test-results/2026-10-18-position-notifications/run5/original-data-game.json`.
These checks use the game's local assets and programmatic client actions;
they do not establish OS-input, Wine/original-executable, pixel or full queued
refresh parity. Town-map exploration and the remaining PC/light refresh
services are the next gameplay work.

## Current batch and terrain verification

The queue-batch and all-type terrain changes pass **139 selected tests across
ten freshly run files**, with no failures, cancellations or skips. They include
ten new batch/phase cases and four terrain cases covering all sixteen noncritter
types, DisallowWading, source/prototype tampering and actual pooled allocation
reuse. Peak test-file RSS is 313,808 KiB under the unchanged 512 MiB old-space,
8 MiB semi-space and 1 GiB data limits.

The full TS7 production build succeeds for 1,019 authored files and 2,410 script
modules (2,399 retail and 11 owned). The first sandboxed build was denied when
launching a compiler child; an isolated host retry and full host build pass.
The first new ABA fixture used ordinary setters, which correctly copied its
component values. The corrected fixture restores exact own-field descriptors
and passes in isolation before the fresh ten-file run. Only that test changes
after the successful production build; the final receipt verifies all other
source inputs are byte-identical, reruns test typechecking and checks the core
runtime output hashes.

The receipt is
`local-data/test-results/2026-10-18-position-refresh-services/run3/verification.json`.
This is a selected regression result, rather than a new full Node/UI/GPU suite
or admission of the live native notification handler. All 13,788 recorded
project inputs remain unchanged during the final run. Research exports and
test/build jobs use local temporary storage and run sequentially.

The default original-data Bates Electron run also passes in 101,824 ms:
movement, doors, containers, checkpoint rewind, pause/resume and the explicit
captured-location roof diagnostic. It reports no application/console errors or
failed asset requests and a stopped local server. The roof diagnostic retains
72 source allocations and exercises visible counts 0 → 72 → 0; this is distinct
from ordinary movement and is not a new retail roof-alpha or Wine pixel proof.
The live receipt is `live-attempt1/verification.json` under the same result root.
It rechecks the project inputs and 58 core engine/UI/desktop output files.
