# Original ranged combat: implementation in progress

The original ranged path now has readable TypeScript kernels for attack
admission, animation, resolution, projectile creation/collision and impact.
They follow the supplied executable's control flow and arithmetic. The existing
authored melee encounter remains its own implementation.

**Playable original ranged combat is not enabled yet.** The kernels expose
operation ports; those interfaces grant no Source, equipment, animation-slot,
allocation or damage permission. The next integration must supply genuine
world-owned services and save their live attack/projectile state. The first
fixed Source archer now has a genuine request/allocation, byte-backed movement,
combat animation and firing callback. A supported bow release commits a real
projectile and its goal36 allocation with Source, Reference, Ground and light
state, including full undo and clean retry. Goal 36 prepares its real straight
path, begins movement, and now commits its first physical flight update with
reversible ART, pose, Ground and light changes. See
[committed projectile motion](#committed-projectile-motion-2026-11-03) for the
verified scope. Canonical projectile destruction now also releases its common
animation and light state with undo/retry while retaining the destroyed object.
See [projectile destruction](#projectile-destruction-2026-11-03). Impact
notification and converted TypeScript hooks are connected. Weapon damage
ranges and ordered channel rolls now use the actual Source weapon and saved
draft RNG. The current owned one-shot scene commits the original bow's HP and
Fatigue damage together with native Goal 45 registration. Its five damage
frames run through the shared scheduler, freeze while paused, and clear their
foreground slot. Hit, first-frame and native cancellation undo/retry are verified.
See [native damage animation](#native-damage-animation-2026-11-03). Continuous
fire is now exercised by the explicit native AI development profile, and
schema-65 paused native checkpoints support the selected attack, projectile and
damage state. See [native combat AI](../NATIVE_COMBAT_AI.md) and
[native checkpoints](ORIGINAL_NATIVE_COMBAT_CHECKPOINTS.md). General public
combat requests and client visual acceptance remain unfinished.

## Native sequence

```mermaid
flowchart LR
  A[Range and obstruction admission] --> B[Attack animation]
  B --> C[Release callback]
  C --> D[Hit-location RNG]
  D --> E[One ammunition use]
  E --> F[Item aptitude and hit / Dodge]
  F --> G[Projectile creation]
  G --> H[Flight and collision]
  H --> I[Impact hooks and damage]
```

Release and impact are separate native boundaries. A server must commit the
released ammunition and projectile creation together, then resolve collision
and impact in their later transactions. It must not retain a prepared Script
transaction across flight or turn this into an adjacent melee strike.

- `4B3170` chooses a default hit location **before** ammunition consumption.
  `65A0` draws 1–100 and returns indices 0, 3, 2, 1 at thresholds 70, 85, 95.
  Insufficient ammunition is a normal false result: already-reached RNG and
  earlier valid effects can commit. A fault still poisons the whole draft.
- Item/owner aptitude failure (`461700`) and target/item interference
  (`461620`) precede the ordinary skill invocation. These are separate from
  the skill's critical chances. Original field `60h` is item magic/tech
  complexity, not item hit points.
- `39B0` can create two projectiles for Bow skill 0 at training level 2 or
  higher. It does not charge a second ammunition use. Its integer arguments
  come from the original `[0, 10]` table; their additional geometric meaning is
  not inferred from their representation.
- A missing missile AID can take the original immediate-impact branch. Native
  projectile allocation refusal does not introduce a refund. Creation also
  retains the original processing/multiplayer gate.
- `2870` uses captured projectile flags for the current invocation even after
  writing different persistent flags. Its scale calculation uses signed
  64-bit `totalDistance - 2 * remainingDistance`, with native multiplication,
  division and fallback behavior. This differs from a community-port formula.
- A hit runs weapon Hit7, applicable CriticalHit34 and attacker attachment26
  hooks before damage calculation/application. A miss keeps its distinct
  sound, NPC-AI and weapon Miss8/CriticalMiss35 sequence. Hook scalar returns
  do not suppress the original tail.
- `432990` owns the action-frame marker, repeat windows, frame rewind and
  deferred bit80 speed refresh. A notification must join the actual attack
  payload, including a notification nested inside its release step. Generic
  Run notification coverage does not authorize an attack payload.

## Code and context

| Source                                        | Implemented native control flow                                                                                            |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `server/combat/OriginalAttackAnimation.ts`    | `429960`, `432700`, `432990`, `432CF0`, `4B2210`, `4B2810`, `4B2650`                                                       |
| `server/combat/OriginalCombatMode.ts`         | `4B3D50`, `4B3F50`, `4B3F80`, `465020`, `41C4D0`: combat-mode gates, equipment artwork and music ordering                  |
| `server/combat/OriginalAttackContinuation.ts` | `4294F0`: lazy active/target checks, ordered obstruction query and conditional path probe                                  |
| `server/combat/OriginalAttackCallbacks.ts`    | `434B00`, `429450`, `4294A0`, `42B9C0`, `429760`, `42A930`, `432D50`                                                       |
| `server/combat/OriginalAttackRelease.ts`      | `42A630`, `4B3BB0`: captured frame operands, target suppression, `50000h` flags and caller hit location                    |
| `server/authority/OriginalAttackGoalRun.ts`   | Literal Attack18, AttemptAttack19, Approach79 and movement61/80 tables, native controls, cleanup and scheduling boundaries |
| `server/combat/OriginalAttackApproach.ts`     | `425130`, `4296D0`, `429AD0`: near-target, sound and ranged-child selection                                                |
| `server/combat/OriginalAttackPath.ts`         | `4280D0`, `425590`: approach planning, retries, path trimming and target refresh                                           |
| `server/combat/OriginalAttackMoveUpdate.ts`   | `4305D0`, `43F7F0`, `430FC0`: per-frame movement, direct artwork motion and crossing effort/fatigue control                |
| `server/combat/OriginalAttackMoveTiming.ts`   | `42EDC0`, `437990`, `42EE90`: Sneak/Walk/Run selection, native FPS tables and frame interval                               |
| `shared/character/OriginalCritterSpeed.ts`    | `4B0490` Speed11 branch, `4B0740`, `4B0EE0`: fresh Dexterity, current flags, effects and bounds                            |
| `server/combat/OriginalAttackResolution.ts`   | `4B3170`: target redirection, RNG/debit ordering, skill/Dodge, Fate and dispatch                                           |
| `server/combat/OriginalRangedAttack.ts`       | `4B39B0`, `4B24F0`, `4B2870`, `4B2F60`, `4B65A0`, `4B6680`                                                                 |
| `server/combat/OriginalWeaponCondition.ts`    | Weapon branch of `43D690`, `43D5A0`, `43D600`: current and maximum weapon hit points used by failed skill rolls            |
| `server/combat/OriginalCriticalEffects.ts`    | `4B6410`, `4B5F40` context transformations and stat2 `45F060` saving throws; physical effects require their later owners   |

Paths in that table are relative to `@openarcanum/agate/src`.
`OriginalCombatContext.ts` describes an internal semantic projection of the
native 68h-byte context, not a modern network packet:

| Offset              | Meaning                                                                           |
| ------------------- | --------------------------------------------------------------------------------- |
| `00h`               | Attack flags                                                                      |
| `08h`, `10h`        | Attacker and weapon object identities                                             |
| `18h`               | Native skill index                                                                |
| `20h`, `28h`        | Current and original target identities                                            |
| `30h`               | `field30Id`, initially copied from the attacker; broader semantics remain unnamed |
| `38h`               | Target location, with two native DWORD halves                                     |
| `40h`               | Hit-location index                                                                |
| `44h`–`54h`         | Normal, poison, electrical, fire and fatigue damage                               |
| `58h`, `5Ch`        | Damage flags and total damage                                                     |
| `60h`               | Difficulty; native2210 does not initialize it                                     |
| `04h`, `1Ch`, `64h` | Retained uninterpreted fields                                                     |

An unwritten location/difficulty stays unavailable. The initializer preserves
its actual before-image instead of inventing a zero value. Object identities
use stable IDs and native NULL uses `null`. Uninterpreted fields are not read,
serialized or used as permission by these kernels.

## Attack scheduling and original assets

`OriginalAttackGoalRun` keeps the literal parent18, attempt19, approach79
and movement61/80 tables, including unused rows and per-goal cleanup. Frame
operands remain distinct; replacement and inherited child pushes preserve
their values and native root-depth yield. Goal61 and80 retain their different
target-update and termination rows. Reached operations fail explicitly until
their real owners are bound.
The numeric interpreter uses named callback ports and the shared scheduler's
existing 216 cells, event clock and transaction receipt in tests. It does not
create a second private scheduler. The fixed Source request profile below
now joins that same physical scheduler.

The release-only numeric scope can OR the deferred speed flag into the same
working state during row8. It expires on callback exit. It grants no Source,
Speed, actor, draft or common-cell authority: the future world adapter must
join those real owners before forwarding an ammunition notification.

The ignored `local-data/workshops/source-ranged-attempt2/data` dataset adds
156 files to an independently cloned 27,161-file scene. It contains original
serialized projectile5048 (native basic5028), Fly_Arrow1 and HMF CityDweller
Bow Stand/Attack artwork. All eight directions and four bow palettes are
converted; the attack has eight frames, 10 FPS and action marker6. Installed
DAT provenance, exact source hashes, atlas metadata, independent files and no
archive-name collisions are checked. This prepares content without changing
the NPC's current AID or enabling attacks. Bitmap inspection is not a live
renderer or projectile-flight witness.

The converter also preserves `PROJECTILE_PARENT_WEAPON` (`50h`) as the
non-owning `Projectile.parentWeaponId` reference. An explicit null remains
null; a nonnull identity resolves only through the complete region census.
Native creation also stores non-Weapon parents, so their identities are
retained too. This reference neither assigns `Item.parent` nor grants wield,
allocation or damage access.

## First actual Source request profile

The visible NPC 17208 uses his genuine already-worn 6117 bow. A private initial
declaration captures original equipment metadata before startup changes the
world. The server later attests its actual World, Ground, AI and other service
identities through a dedicated Attack factory reader. This does not depend on
the separate speech presentation policy or automatically start combat.

AuthorityOriginalSourceAttackInputs supplies scoped native fields, sparse
skill arrays, resources, worn items and current encumbrance. Ports expire when
the read ends. It joins genuine Source, Ownership, References and Manager
allocations; disposing the metadata producer during a caught query still
poisons the real draft and rolls back earlier staged RNG. Normalized canonical
PROs use their existing private lineage reader; MOB loader checks remain intact.

The actual actor has effective Strength 10, HP 52/52 and fatigue 44/48 after the
ordered original effects 80 and 69. His seven-item inventory weighs 79 against
capacity 5000, yielding encumbrance 0 through the native weight/band helpers.
His bow speed 12 and untrained Bow tier give native attack cost 4. These are
calculated from authenticated current inputs, not hard-coded readiness values.

AuthorityOriginalAttackNative binds the supported 434B00 request to the real
AuthorityOriginalAttackPayload and existing common 216 pool. In the actual
3,420-entity server it allocates parent 18, flags 41h and deadline 5. Discard and
committed rollback restore the canonical state, RNG, references, allocation
registry, pools and common scheduler. A committed request survives until clean
teardown. Internal and public checkpoint paths refuse this active state until
it has a versioned save recipe.

The first twenty-two scheduler primitives commit individually:
target validation, continuation, get-up/concealment checks, range admission,
the native range-data update, far-target checks, the inherited Goal79 push
and their control transitions. The player remains
at the original development position, 60 tiles from the archer; the actual
worn bow has range 10. Range therefore returns false and selects the native
approach branch. No actor position, weapon range or VM result is substituted.

The continuation uses the original ordered ray helper, including native
blocker identity and cover semantics. Its conditional path solver remains an
explicit unsupported operation. The separate `425130` callback now reads the
actual locations and native distance; the far branch returns false without
inventing a collision result. Near-branch offset/direction and collision
services remain unbound. Goal79 retains the existing attack slot, allocation
generation and executing event. The actual scene now executes the `4280D0`
approach prefix through `426320` and `425BF0(mode0)` and the actual `41F3C0`
search. At the original 60-tile separation it now commits the normal no-route
result; complete undo restores earlier staged RNG, all canonical partitions,
physical poses, the common scheduler and its planning budget.
Source world teardown releases all 3,420 entities. This verifies the initial
attack decision sequence; it does not yet move the archer or release an arrow.

Focused checks cover the continuation's lazy branches and exact native path
arguments, genuine loaded-object order, Portal blockers, committed NPC Off
overrides, late-fault rollback and independent pending player movement.
The player target uses canonical Resources and the genuine current AID owner;
mutable player combat words are still a separate prerequisite.

Gaylin 17139 has a separate verified resource profile, HP 85/85 and fatigue 76/78,
with effective Strength 8. His source instance remains an Off generator. Its
already-reviewed unlisted 6049 weapon prevents full equipment reciprocity, so
it is not admitted to this first Attack profile. Resource admission does not
grant an inventory repair, activation or combat operation.

The current profile admits one fixed non-controlled Source archer and an
original-PC resource target. The request and initial decision callbacks are
bound; later unsupported callbacks still fail explicitly. Native
combat activation also has music, fidget and AID effects; it cannot be replaced
with an empty success callback. Multi-actor combat, animation, ammunition
release, projectile flight, non-NULL-attacker damage and saved attacks were
subsequent milestones at this boundary. The later sections and
[native checkpoint integration](ORIGINAL_NATIVE_COMBAT_CHECKPOINTS.md#public-server-integration)
cover the implemented bow release/flight/impact and schema-65 paused native
Save/Load profile. Rules remain v90; protocol 23 adds the two resource-profile
discriminants. A public Attack command and general multi-actor combat remain
separate work.

The ranged derivative now also contains 134 distinct Gnome/Male/Villager Bow
Stand/Attack files, chosen from the actual source AID through the original ART
codec. All prior 27,319 files and archive namespaces remain unchanged. Palette
indices, transparency, frame centers and deltas are checked against the source;
two converted atlases were inspected visually. This does not establish live
native-renderer or projectile-flight parity.

A further 68 distinct Gnome/Male/Villager Default Stand files now preserve the
intermediate `504100(currentAid, 1)` artwork role used by native combat entry.
It is distinct from Bow Stand. The private dataset contains 27,521 files;
all earlier files and archive namespaces remain unchanged. Original ART,
palette, bitmap, frame and PNG checks pass. Live combat animation and the
player's separate combat artwork profile remain unfinished.

## Approach and movement groundwork

The pure approach planner preserves the mutable native path buffer, fresh
post-query flag comparison, conditional retry and signed range trimming.
Target refresh keeps native slot flags separate from path flags and checks
only the reached ancestor frames. These kernels require real route, terrain,
object and cleanup services; a successful kernel test does not bind a Source
pathfinder.

Movement selection retains Sneak precedence, fresh training checks before
Run, fatigue refusal and its Run-bit write. Timing follows the original
ordinary and creature tables, raw ART fallback, signed interpolation and
30..800 ms clamp. Slow-spell doubling remains the caller's later operation.
The ordinary Walk/Run timing agrees with the existing reviewed locomotion
profile for all five supported body types and Speed 1..100.

A separate actual 3,420-entity scene authenticates raw Dexterity 8, effects80
and69, effective Dexterity 11 and initial neutral Speed 11. It preserves all
saved partitions, RNG, allocations and pools. The Gnome ART body and Halfling
stat race remain independent. This read-only check precedes Native pairing;
later mutable combat words must come from their actual owner.

The private derivative now contains 27,721 files after a strict append of
200 motion files. Unarmed Stand/Walk/Run and Bow Stand/Walk/Run requests resolve
through five actual ART suppliers: original Bow Run falls back to Unarmed Run.
The requested AID and resolved clip stay distinct. Existing data and archive
namespaces are preserved; palettes, metadata, deltas and PNG pixels are checked.
The server now seals and exposes these clips through the verified motion-content
loader described below. Live movement and rendering remain pending.

## Native pose ownership

The selected archer now has one private copy-on-write owner for current AID,
DA/DB/Spell words, packed LOCATION and screen offset. The genuine current-AID
reader delegates to that owner. Input and Equipment comparisons still check
the complete original physical components; only Base.location follows the
actual paired placement producer and its prepared/applied/undo phase.
Imported artwork and Base.offset remain provenance.

Every reached private setter records its field and immutable before/after
state in order. World composition prepares each intermediate/equal Ground
facts or pose operation and the corresponding Light operations, then installs
the final physical location through the existing placement primitive. The
same selected callback, transaction and animation cell must own every entry.
No public field setter or caller-supplied pose capability is introduced.

Mixed word/pose lighting admits only an actual selected-actor mask-render
prefix. That prefix changes render flags while the ordered position operations
preserve them. Other actors or overlay-removal prefixes refuse this path.
Prepared receipts preserve apply/undo/publication order and release retired
Native draft/owner references.

All 52 selected Light, Source-boundary and PartyPlacement cases pass in fresh
processes. The actual 3,420-entity scene also passes its 22-step attack sequence
with genuine Native, CurrentAid and Input physical projections agreeing on
the initial pose. These checks do not call a positive Native setter: the real
movement/cleanup callbacks, planner and effects remain integration work.
Motion-content loading is verified separately below.
Active attack saves and public original ranged actions remain disabled.

## Verified motion-content loading

`OriginalSourceAttackMotionContent` loads the fixed archer's private motion
rule during the initial server content capture. It checks the actual loader
and original actor document, `missing.dat`, five native ART files and all 325
Meta/Stage/PNG files. Validation compares all four palettes, transparency,
indexed pixels, frame sizes, centers, signed deltas, FPS and action markers
against the native bytes. Rehashing an incorrect atlas does not make it valid.
Generated retail content stays in the ignored local dataset; the focused
fixtures independently author their own native records and artwork.

| Requested role | Actual clip   | Raw FPS | Frames per direction | Action marker |
| -------------- | ------------- | ------: | -------------------: | ------------: |
| Unarmed Stand  | Unarmed Stand |       6 |                    1 |             0 |
| Unarmed Walk   | Unarmed Walk  |      17 |                   10 |             9 |
| Unarmed Run    | Unarmed Run   |      20 |                   10 |             9 |
| Bow Stand      | Bow Stand     |       5 |                    5 |             4 |
| Bow Walk       | Bow Walk      |      17 |                   10 |             9 |
| Bow Run        | Unarmed Run   |      20 |                   10 |             9 |

The sealed content survives the end of initial capture. A later one-time bind
checks the genuine World and Source Input identities without reopening an
already-active input review. Subsequent reads close the live owner/allocation
checks, return immutable numeric clip facts and preserve the requested AID
separately from its resolved asset. World references are weak, stale allocations
refuse access, and server teardown explicitly retires the content. The verified
asset identity contributes to the server's content identity.

Eight isolated owned-format cases pass, including altered palettes/deltas,
actor-document mismatch, unsupported artwork, fake owners and disposal. The
actual 3,420-entity scene also loads and binds the content, reads all six roles
inside an active input review, and checks rollback after a staged RNG change.
Its existing 22-step attack decision sequence and full fault rollback still
pass, and teardown releases all entities and content. No positive Native pose
setter or moving/ranged-combat acceptance is inferred from these reads.

Original cleanup still needs complete live effect bindings. Further primary
inspection confirms that the offset wrapper adds a mutable native vertical
bias, while the lower offset setter performs sector, lighting and other
updates. The artwork setter's later callback has separate Scenery branches.
Those reached services must be accounted for before enabling the actor writes.

## Source data for approach planning

The Source input reader now exposes a scoped way to reuse its already-open
invocation. It refuses independent or nested arms and expires public ports as
soon as their consumer returns, before the input reader runs its closing
providers. A retained DATA recipe keeps weak owner/allocation references and
checks the original physical inputs through receipt preflight and undo. Failed
or discarded drafts retire their captures; successful consumers release them
when their owning receipt finishes. Input teardown retires remaining captures.

The ScriptEngine distinguishes captured execution identity from a full planning
state verdict. The metadata check works after the public draft is revoked;
it cannot revive draft methods or certify current candidate values. Existing
full planning-state checks still detect changed Off, attachments, travel and
engine state. Native planning must join those checks, actual resources,
canonical ownership and the private animation Work separately. A DATA recipe
alone supplies none of those operation permissions.

The worn-item reader now covers native slots 1000 through 1008 and returns the
first dense-list match, leaving type decisions to its caller. The actual archer
has Weapon6117 in slot1004 and Armor8118 in slot1006; the remaining seven slots
are empty. Armor8118 has native type7, complexity0 and zero raw fire/magic-fire
resistance cells at index1. His raw base fire cell is0 and effective Strength
is10. These are witnessed current Source readings, not profile defaults.

Selected original attack callbacks now automatically retain a read guard
joining that Source recipe to the actual Native state and allocation, private
payload work and common animation work. It verifies their defining owners and
real preparation/apply/undo phases without extending an expired invocation
token. Preflight checks the captured Source data; undo checks it again after
the actual world has rewound. The guard retires on publication or discard,
including shutdown, and offers no public release that could bypass it.

An active Native cursor also provides lazy actor and worn-equipment readers.
They reuse the original open Source body and expire when it returns. This
does not make eager resistance queries part of earlier attack callbacks or
grant route, mutation or callback-readiness permission. Full Script state,
canonical ownership and resource checks remain separate requirements.

CurrentAid now has a separate Native planning branch. It retains the player
and other captured source rows and adds the selected archer from the exact
immutable Native candidate captured for that callback. The selected row also
supplies its actual screen offset and spell flags. Ordinary planning still
refuses Native and other unsupported word providers; a copied image or an
ordinary proof cannot substitute for this branch.

The actual attack ray and Goal79 preparation acquire this snapshot through
the existing Native read guard. It stays alive through commit and retires
with that guard. Its inner-undo check authenticates the genuinely rewound
Native work and captured execution while Engine.state is still installed;
this is distinct from the full Script-state assertion used before apply.
No expired draft method is revived and no path or actor write is granted.

Seventy-eight isolated cases cover Source boundaries, owned bytes, Script
planning, CurrentAid lifetimes, NPC delegates and PC word apply/restore. Real
3,420-entity scenes verify the continuation's artwork snapshot through
committed undo, publication and shutdown while still prepared. The selected
archer has current word705699872, offset[0,0] and spell flags0 in a three-row
snapshot. All captures retire. Earlier physical-data rejection, RNG rollback
and replay-refusal checks still pass. The existing 22-step attack sequence
remains unchanged and a caught unsupported planner fault restores the full
canonical image.

## Native approach preparation

The genuine Goal79 callback now runs the `4280D0` prefix against its actual
common scheduler scratch. `426320` initializes the existing 200-byte bank and
maximum length; it does not create directions or substitute the target object
handle for the frame’s packed target coordinates. Existing positive absolute
limits preserve the original lazy distance branch. Corrupted bounds and
unsupported overflowing estimates refuse before changing maxima.

`425BF0` is invoked with mode0. Verified original assembly confirms that the
separate `4B3D50` query and flag `0x10` belong only to nonzero mode, as used by
ordinary Run planning. The attack path reads the real NPC_AI_DATA packet’s
last DWORD, current artwork type and supported concealment gate. Its fire
avoidance decision uses effective Strength and fire resistance from the
actually reached actor/equipment leaves, rather than importing Run defaults.

A distinct planner-input reservation joins the genuine Native cursor and
candidate, already-open Source body, canonical held-item membership/order,
allocation stamps, canonical Resource planning life and full Script planning
state. It checks all nine first-match worn slots and the original effect-text
provenance. Persistent canonical inventory data is read passively, without
calling virtual inventory views or extending expired draft methods. A separate
inner-world-undo assertion uses captured Script execution metadata, leaving the
outer full Script restoration check intact. The mandatory Native guard owns
and disposes this reservation; scalar diagnostics grant no operation rights.
Resource planning now accepts the already Source-validated Elf and Halfling
profiles alongside the existing profiles, without admitting arbitrary races.

The final 3,420-entity scene observes Strength10, fire resistance0, seven held
items, Weapon6117 in slot1004 and Armor8118 in slot1006. Mode0 produces flags
`0x400`, maximum200 and the original endpoints `(90220,84131)` and
`(90237,84191)` in the same common bank. `41F3C0` now runs against the actual
retained world image and common search budget. Its normal no-route result
commits and publishes; genuine undo restores the full canonical image, earlier
RNG and the uninitialized budget. Parameter and service reservations are now
witnessed through that approach commit/undo, rather than only capture failure.
Actual positive path directions and archer movement remain unwitnessed.

The earlier initializer cut verified 88 distinct isolated cases. The latest
world-image integration verifies 54 selected Source-boundary, PC motion,
Social, Script and Ground cases, plus actual original-data scenes. These counts
have different scopes; neither establishes full-suite or playable combat
acceptance.

The native branch now also has a distinct actual Source Server service
capsule. The server captures its factory after startup has installed the real
Source owners. Acquisition requires the genuine private Native/World/Input pair
and its active callback capture before reading any supplied operands. The
capsule retains map/AI roster order and identity, map implementations, content
and script/map epochs, the Source offset provider, existing route terrain,
PC motion/input, CurrentAid, Editor and social owners. Weak references and
passive DATA checks preserve those identities after invocation ports expire.
It grants no Scenery-goal absence, search budget or movement permission.

The mandatory Native read guard owns this capsule and retires it on disposal.
The actual approach leaf uses the captured defining method, even when an
instance property with the same name is replaced. Ordinary Run planning keeps
its existing distinct owner policy. A copied capsule header or forged
Server/World/Native receiver cannot dispatch supplied object or draft getters.

The 3,420-entity scene acquires two registered map/AI associations and terrain
covering 13 sectors. It verifies refusal outside an active Native body and
ignores an instance service override. The full native materializer now retains
canonical Ground/reference population and original Source lifetimes, actual PC
motion, AI offsets, Editor/door facts, canonical resources, party leader and
Script prefix. Its selected Native current word, offset and spell flags override
stale authored values. Secondary NPC Motion and actor-word providers require
their own supported supplements; a copied Run role cannot bypass that gate.

Ground has a distinct native capture entry requiring the real Native capture,
service capsule and CurrentAid snapshot. The server separately authenticates
its actual current-word provider. The ordinary Ground entry still refuses that
dynamic provider. Passive native phase checks distinguish genuine current Work
from genuine rewind; PC and Social have explicit inner-world-undo checks, which
use captured Script execution metadata before Engine.state restoration. Normal
checks preserve their complete Script-state assertions. These are separate
checks, not a generic switch for weakening planning validation.

The World creates and executes the native image itself and joins search to the
same common216 Work and planning-budget owner. The native retry reuses that
image only for the same private callback/capture and Work. Each attempt reruns
the numeric solver and complete before/after reviews with a fresh actual budget
reading; both attempts’ consumed Editor/door/Scenery/Unlock facts remain in the
retained history. Ordinary images remain single-use. A duplicate snapshot on
the second attempt previously exhausted the 512 MiB heap; the real scenes now
pass at the same cap without diagnostic API patches or forced collections.

The original greedy gate accepts separation up to32; the weighted gate accepts
up to31. The unchanged scene places the player60 tiles from the archer, so both
search attempts produce no route. The weighted distance refusal still charges
one search before returning. Publication records count1/elapsed0; undo restores
ageMs=null/count0/elapsed0, and committed budget observation refuses while the
transaction is reversible. Original `4B7C90` returns before actor/action reads
under this fresh World’s explicitly owned inactive action-accounting state;
mode0 and realtime are not used to infer that state.

A late mutation of an unrelated real Scenery offset invalidates the prepared
full image before commit. Repair and rollback preserve canonical state, RNG
and budget, and the failed transaction cannot replay. Shutdown with a complete
image and budget still prepared releases Native, artwork and service captures
and rejects the stale commit. These no-route, late-fault and shutdown tests
preserve the initial actor positions.
Reached native Scenery-goal writer-policy checks still refuse until their actual
Source closure is implemented; this scene’s distance gates do not consume them.

The following control step and original `4246D0 pathPause` now commit in the
same common cell. The executable callback compares `4B6D70` with zero;
`4B6D70` reads `005FC22C`. The Native bridge authenticates its actual selected
World Work and capture before reading the same explicitly inactive fresh-World
gate used by `4B7C90`. It creates no delay or timer. Defining-method dispatch
ignores an instance shadow. A prepared callback with earlier staged RNG commits
and fully undoes, and publication releases the retained guard.

The original no-route branch now pushes goal6, named `ag_move_to_pause` in the
executable. Its table pointer is `005B03E8 → 005A65D0`; the complete 512-byte
table, three callbacks and null cleanup are recovered independently. Table
records cannot be indexed by assuming a contiguous sequence across absent
pointer entries. The original parent delay of 1,000 ms schedules this same cell 8,000
native milliseconds later. The third active-goal contribution, cell/allocation identity and
full push undo are verified. Three accepted 250 ms idle clocks do not dispatch
it; the fourth dispatches actual `424D90`. Callback preparation, commit and
undo restore the earlier RNG, clock, scheduler and canonical data.

`424D90` compares packed LOCATION2 with recovered selector5, stored at native
frame `+30/+34` and modeled as `targetTile`. Both coordinate halves matter.
`Obj.h`, the original `44DD80` resolver and the existing movement VM agree on
this meaning. The initial artwork interpretation was rejected before final
acceptance: both native result edges terminate, so matching final control
flow alone would not prove the correct field was read. The corrected named
predicate reads the genuine current Native position and initialized target
LOCATION. Numeric tests cover equal/different halves, DWORD bit patterns,
NULL-source assertion ordering and rejecting accessors before actor access.
Literal callbacks `427710/427720` preserve their original 0/1 return and delay.

Null cleanup skips operand recovery and Source dispatch in the forward,
pop and reverse phases. That cut stopped at `42B090` on the retained
goal79 frame, before a Native standing writer was admitted. Shutdown with goal6's
LOCATION callback prepared releases the retained Native capture, all 3,420
entities and archives; committing the disposed draft refuses. Receipts
`2026-10-29-native-goal6-scene52` and `2026-10-29-native-goal6-stop-scene54`
record the corrected runtime checks; earlier scene51 is rejected semantic evidence.
That cut passes 93 distinct isolated cases, including the prior 55
boundary/lifetime checks and complete Attack VM/approach tests.

The Native bridge now executes `42B090` through the real actor Work. Its
`410060` processing gate belongs to the selected fresh headless World and is
independent of combat mode. The original lazy legacy-network reads, NULL
assertion, slot bit `8000`, repeated gate and field reads retain their order.
`45EDE0` reads critter flag bit0 after checking type15/16: this is concealment,
not a prone predicate. `503E50` selects standing animation0 or5; `502C40`
selects frame0 with the original per-art-type masks and no ART lookup.

Both artwork and relative offset setters enter the existing authoritative
Native/presentation transaction, even when their values are equal. The actual
selected actor starts at `705699872` (`0x2a102020`), already standing on frame0.
The real-world witness proves explicit equal-word/zero-offset writes, their
Ground/CurrentAid agreement, commit/undo and publication. Numeric cases cover
changed-word masks and concealed standing. A genuinely different artwork word
in this Source actor's live presentation remains unwitnessed.

The original no-route sequence terminates: it does not schedule another
approach. All four reached standing cleanups commit, including forward/reverse
unwind, before event cancellation, common-slot release and the original
post-interrupt callback. The Native actor reaches revision4 while keeping its
original tile, word and offset. A new action request can prepare and roll back
after slot release. A paused Save then explicitly refuses the changed Native
state because its versioned checkpoint recipe is not implemented. Schema64,
rules `authoritative-ammunition-v90` and protocol23 remain unchanged.

Receipts `2026-10-29-native-cleanup-scene57` and
`2026-10-29-native-cleanup-scene62` record the actual transaction and complete
unwind in the checkpoint-restored 3,428-entity world. Fault/stop receipt
`2026-10-29-native-cleanup-fault-stop-scene63` verifies late actor DATA
rejection before commit, full state/RNG rollback, and shutdown with both Native
setter effects prepared. All retained captures release and the disposed draft
refuses a stale commit. Earlier diagnostic scenes are retained separately; the initial
incorrect artwork expectation and scheduling expectation are rejected.
This is a standing-cleanup delivery. Positive Native routes, motion,
activation/release, ranged combat and live rendering acceptance remain open.

The real 3,420-entity movement check uses ordinary Source PC Run and the common
clock, followed by a completed, centered Stand and paused Save. A fresh server
loads that checkpoint, continues Run and saves again. Loading the second
checkpoint into the Native attack scene verifies its full image and targeting
at the actual saved PC location `(90236,84198)`; the archer stays at its original
`(90220,84131)`. Both searches correctly refuse this 67-tile separation. Original
terrain requires a detour that initially increases separation. No pose edits,
teleport, weapon-range change or supplied numeric route stands in for movement.
The native offset is checked through the PC motion owner; unchanged raw asset
offsets do not establish a centered pose. An interrupted step with a retained
native offset correctly refuses saving.

Movement validation runs in bounded, separate processes, retaining the 512 MiB
heap, 8 MiB semi-space, 8 GiB data and 60-second limits. Long routes need genuine
checkpoint continuations or faster validation; these probes do not establish
responsive gameplay. Receipts `2026-10-29-native-pause-scene37`,
`2026-10-29-pc-checkpoint-scene43`, `2026-10-29-pc-checkpoint-scene45` and
`2026-10-29-native-moved-pc-scene46` live in ignored `local-data/test-results/`.
That earlier movement/checkpoint cut passed 55 distinct isolated cases.

A positive native path still needs the player legitimately within32 tiles
(weighted search31), using real PC movement. Reached Native Scenery goal policy,
original archer movement, activation, live attack rendering, public ranged
combat and active attack saves remain unfinished.

## Combat entry kernel

OriginalCombatMode now preserves the original combat entry and exit sequence,
including lazy living/dead gates, legacy network rereads, local turn-start
refusal, weapon/shield artwork selection and two AID installations. The music
kernel saves two channel positions, selects list 25, marks combat music active,
draws the original 1–6 RNG choice, and starts/stores the track and loop handles.
Hosts must supply actual world-owned audio and presentation services.

A normal ART failure restores the full captured DA word while retaining
already-reached music and RNG changes. An operational fault instead rolls back
the whole ScriptEngine transaction, including earlier script state. Fifteen
focused kernel cases cover these distinctions, native call order, fresh worn
fields and commit/undo/fault/retry behavior. Synchronous ports also reject
Promises without invoking supplied constructor or species getters. These are
kernel and transaction checks; Source combat activation and player combat-word
ownership remain unfinished.

## Original weapon inputs

`server/authority/OriginalSourceWeaponAttack.ts` reads original scalar and
sparse-array fields through the defining Source host. It joins the selected
Ownership record, active Reference allocation and genuine Manager allocation,
then closes Source, physical component data and passive metadata after the
last provider. Loader component proxies use the existing authenticated Raw
reader; arbitrary proxies do not acquire that role.

The result distinguishes immutable ancestry `sourceId`, current `objectId`
and runtime `allocationId`. It contains detached frozen facts, not a cached
readiness verdict or a wield/attack capability. Missing scalar fields refuse.
For native arrays, the resolved MOB/PRO field preserves null/presence and
explicit zero entries separately from the native missing-index zero result.
MOB field presence controls inheritance; this is not per-index PRO fallback.

The actual 3,420-entity Source server reads prototype6117 without mutation:

- Ammo subtype 0, consumption 1, range 10 and speed factor 12.
- Damage lower `[1,0,0,0,1]` and upper `[8,0,0,0,3]` in native channel order.
- Missile AID `40000000h`, paper-doll AID `60082200h` and visual-effect
  sentinel `FFFFFFFFh`, preserving their original bit patterns.

This is the original NPC's worn bow. Reading it does not transfer it to the PC
or establish a PC wield/attack permission. General copied-weapon gameplay is
also not established by the initial-bow witness.

## Verification and remaining integration

Forty-one isolated kernel checks cover the native ordering, lazy branches,
integer behavior, hit/Dodge/Fate, repeat/collision logic, hook sequences and
unknown asynchronous results. Real ScriptDraft checks verify pre-debit RNG
commit on native false and complete rollback after a caught later fault.
Additional focused checks cover request cleanup, actual AID selection, frame
release, native18/19 replacement/cleanup, shared scheduler transactions and
projectile reference conversion, including the real386-byte5048 prototype.
These exercise numeric/controlled operation ports rather than Source attack
admission. Six Source checks cover genuine and original6117 data, identity separation,
forgeries, changed components, late-provider faults and actual allocation reuse.
The full Source-server read preserves saved partitions, RNG, holder/slot,
registry identity, pool usage and teardown. These checks do not constitute
a live attack or projectile witness.

Still required for original ranged gameplay:

1. Extend the first Source request owner to complete 18/19 callback execution
   and multiple combat actors. Witness the real Speed grant and nested
   ammunition notification during the same executing release work; the
   existing numeric scope and adapter alone do not establish that behavior.
2. Native wield/weapon/ART admission and complete reached skill, aptitude,
   critical, effect and script operations. Authored melee rule data cannot
   substitute for these original roles.
3. Projectile5028 construction, the shared registration/Reference transaction,
   native motion/retirement and public presentation. Append, removal and
   boomerang behavior need their actual lifetime owners.
4. A genuine native damage coordinator joined to canonical Resources. The
   existing NULL-attacker script-damage capability and owned-combat candidate
   do not grant ranged damage permission.
5. Saved attacks/projectiles and RNG, pause/teardown, cancellation, no duplicate
   debit/impact after restore, private notifications after snapshots, then
   actual original-data and native-renderer play checks.

Primary extraction uses the supplied executable fingerprint documented in
[ORACLE](../ORACLE.md), with original headers for field identities. Private
decompilation, raw bodies, prototype bytes and extraction receipts remain in
ignored local data. The implementation and owned tests remain redistributable.

### Local continuation probe and a genuinely near player

The player now completes the 51 remaining steps of the obstacle detour using
ordinary Source Run commands and the common clock. Seventeen short runs finish
naturally, stand centered, pause and Save; each following server Loads the
preceding immutable checkpoint. The final checkpoint80 places PC16086 at
`[84162,90237]`, 31 tiles from the unchanged NPC17208 at `[84131,90220]`.
No pose, range, Source content or Native direction buffer is patched. The Run
stages have no Native attack actor bound; they exercise the ordinary movement
implementation. They do not establish a positive Native attack route.

That restored position reaches the previously unsupported `426500/426560`
inside `4294F0` continuation. The new TypeScript kernel keeps this temporary
probe separate from the common movement path. It preserves LOCATION capture,
native flags, door/biped/concealment checks, mode1 preparation, actual World
solver/budget use and PC/non-PC failure handling. Numeric cases also cover
noncentered neighbor/collision ordering and shifted output; those Source
runtime providers remain explicit unsupported operations until implemented.
Native field3/4 reads now use the actual Native actor offsets.

The recovered `4294F0` assembly initializes local path offsets00,D0,D4,D8,E0,E4
but does not initialize capacityCC. The engine deliberately uses a fresh typed
200-direction extent (`managed-local-probe200-v1`) rather than importing stale
stack memory. Other unavailable local fields are not padded with invented
values. The common path is never supplied as this temporary buffer.

The actual probe next reached a Portal at `[84152,90238]`, prototype2036,
handle `1073754266:194`. Original `4F08C0` reads CURRENT_AID through frame
getter `502B50`; it does not require an interactive Door state. The planning
kernel reads an original Window's frame from its separately retained current
word. Missing interactive Door state still refuses. Ghidra batch20 verifies
the exact original routine against the protected EXE.

The earlier permission refusal was incorrectly described as a source-only
object. Actual runtime receipt87 authenticates its live Entity, current
`Jammed` Portal flags, original allocation and absent Unlock3 attachment. It
has no interactive Door controller because it is a Window. The planning image
now combines those real facts, reviews the consumed Editor source and reserves
original/current/candidate Unlock absence through the actual ScriptEngine.
It does not infer an absent script from a missing Door state. Original Unlock
ordering before Jammed is preserved; bound or unavailable hooks still refuse.

That query reaches a distinct Native Scenery-goal writer check. A lazily
enrolled genuine Server/Native/capture/draft capsule now retains the actual
startup writer roster and reviews it at subsequent pre-Motion and outer-undo
fences. It requires the finite fresh Source branch, critter-only FX targets,
the actual fixed Casting goal policy and original item/Container/NPC/Gold
factories. Initial and current Scenery arrays/flags remain independently
required by Editor/Ground. No Run owner, clear-route assumption or new object
creation permission is substituted. Social's existing retained planning proof
supplies its catalog/map/PC identity; unrelated full social-entity validation
is not repeated as a Scenery writer check.

Normal current760 receipt92 commits the original local continuation in the
checkpoint-restored 3,428-entity encounter with no unsupported operation.
Receipt94 independently prepares and discards it, preserving canonical state,
the earlier RNG draw, Native actor identity and zero open retained services.
Receipt98 follows the alternating null transitions and original `426F10` and
`426E80` callbacks.
The original search budget is used. These are local continuation checks: the
common movement path remains empty, and the archer has not moved. Receipt100
also commits and fully undoes this near-player continuation, restoring canonical
state and the earlier RNG draw, with a genuine outer-undo rewind and no retained
service leaks. Far-target receipt99 separately rechecks the existing full
no-route cleanup, fresh-request rollback and changed-Native save refusal.

The original combined verification job exceeded its CPU60 guard because it
prepared, committed, undid and then repeated the expensive full-scene search.
Diagnostic-only receipt91 showed the new Scenery policy checks themselves
complete quickly. The normal commit and preparation/discard checks are now
separate runs; CPU, heap and DATA limits are unchanged. Diagnostic builds and
CPU-stopped attempts are not gameplay acceptance evidence. Full-scene
reservation and transaction validation remain costly; these bounded correctness
checks do not establish a playable frame rate.

The existing far-target no-route sequence remains a separate regression.
Positive Native directions, moving/different-word presentation, activation,
projectiles/damage, public rendering and active/changed-Native Save remain open.
No persisted or wire field is added: schema64, rules
`authoritative-ammunition-v90` and protocol23 are retained.

## Retained scalar ray and genuine approach entry

The actual Native callback now owns one literal planning image for its body.
The original attack ray and any subsequent path query use that same image.
The ray traverses immutable scalar object facts and retained loaded-link order;
it does not call back into live Entity/Ground services for every tile. Full
Source, Raw, Ground, CurrentAid, resource, social, Script/PC and Native reviews
remain at the ray and transaction boundaries. Disposal clears the scalar-view
closures as well as the retained planning implementation.

Normal receipt104 completes the near-player continuation and the original
`429960`, `42BEA0` and `425130` sequence in 27.9 seconds under the unchanged
CPU60/heap512/semi8/DATA8GiB limits. Goal18 pushes Goal79 on its genuine attack
slot: root18 remains active and the stack depth reaches two. Receipt106 then
independently commits and completely undoes the original local continuation,
including the earlier RNG draw and Native identity. Receipt109 changes an
unrelated Scenery `NoBlock` flag after preparation; the full raw flag review
rejects commit, and restoring that disposable test mutation leaves canonical
state, RNG and Native identity unchanged. Both runs release every retained
service. The earlier per-bucket retained-review attempt103 exhausted CPU60;
its replacement uses frozen facts rather than weakening the boundary checks.
The failed108 test-cleanup attempt is excluded from acceptance.

Receipt107 continues through Goal79 `425130`, `426F10`, `426E80` and `425740`
until real `4280D0` approach planning reaches a living/dead query for original
handle `2147485674:31`. The reference/Ground checkpoint identifies the actual
live Source rabbit, prototype28344, at `[84148,90232]`, original MOB
`G_2D67C03A_EF46_407B_A472_5939E4BDA133.mob`. Its converted records are available;
it has no canonical Resource binding. The engine explicitly refuses that
query and restores the entire callback rather than inferring life from flags,
assuming alive or borrowing another actor's resources.

Protected-executable exports identify `45D8D0` as null-or-current-HP-below-one;
`43D600` subtracts HP damage from the `43D5A0` maximum. That maximum includes
effective ST/WP/level and original special effects, so the raw HP-points field
alone is insufficient. Broader genuine Source NPC life admission is the next
integration. No Source content, actor position, route header or resource value
was patched to get past the refusal. The common movement path still contains
zero directions, the archer remains stationary, and this is not acceptance of
public rendering, playable combat or active Native saves. Schema64, rules
`authoritative-ammunition-v90` and protocol23 remain unchanged.

## Genuine Source NPC HP and the first common-path batch

A Resource planning capture can now expose an explicitly `source-readonly`
HP/life row for a genuine original NPC without a canonical resource binding.
It requires the immutable captured Source catalog, the unique initial runtime
allocation, its loader/prototype document identities and matching current
stat/health inputs. Initial private allocation lifetime is separate from each
body's current registry membership: startup may legitimately replace the
registry wrapper without replacing the NPC. A copied actor with the same path
and HP, or the same pooled object after a new allocation, cannot inherit this
read. The retained raw recipe also reserves absent independent `combatLife`
ownership, HP, ST/WP/level/race/poison fields, spell flags and component aliases.

This admission covers the verified no-modifier stat closure: original source
effect lists may be absent, empty or contain definitions with no instruction
text. Ordered effect IDs and cause slots remain explicit; an active modifier
is not treated as absent. The actual rabbit has Human64, whose original rule
is empty. Nonzero poison, current/source divergence, active effects and
unsupported inputs remain unavailable or explicitly refuse. Original NPC
background getter `4C2690` returns zero. Original effective-stat caps, the
`43D5A0`/`43D630` HP maximum and signed `43D600` current-HP subtraction determine
life. Zero or negative current HP means dead; no fatigue/consciousness claim
is made by this read.

The read grants no damage/healing, fatigue, effect or persistent resource
ownership. Existing canonical actors still use the actual candidate damage
table and maxima. Binding or projecting an independent resource owner invalidates
an older no-owner reservation. Nothing is added to saves or client packets.

Actual normal Source receipt113 verifies rabbit HP30/30 through its recovered
original handle and then runs `4280D0` successfully. Goal79 now owns the first
eight directions in the real common path, from `[84131,90220]` toward the actual
player at `[84162,90237]`, depth1. The original search produces that batch; no
route header, direction, actor pose or source data was patched. Receipt114
follows the next null transition and reaches original `4296D0` approach-sound
without moving the actor. At that cut it still required its complete native operation
owner and refused with full callback rollback. Both receipts release all
retained services. This is a positive common-path witness, not completed
physical movement or combat.

Independent receipt116 commits and completely undoes actual `4280D0`, including
an additional pending RNG draw, restoring canonical state, the original Native
actor identity and the previous empty common path. The eight-direction positive
witness is the separately published receipt113; no unpublished scheduler-view
bypass is used. Failed attempt115 tried a committed observation before
publication and is excluded. Attempts111/112 exposed empty-rule admission and
constructor-time registry scope and are likewise not acceptance evidence.

At that cut the next original routine, `4296D0`, reads the current frame's sound index at
`frame+98`; an index other than -1 calls `41B930(index,1,self)` and clears the
active frames' sound indices. The protected-executable C/assembly exports are
already available. The sound operation and subsequent Native motion need their
genuine owners before public ranged movement/combat can be enabled. Schema64,
rules `authoritative-ammunition-v90` and protocol23 remain unchanged.

## Native approach sound and target refresh

Original `4296D0` now executes through the genuine Native Goal79 body. It reads
that body's actual frame sound index, requires the actual self operand, and
uses the retained post-startup Server/World service capsule. The capsule carries
the immutable `server-muted-v1` policy already used by this authoritative server.
This takes the original `41B930` audio-disabled branch: return -1 before any
LOCATION, volume or playback query. It does not invent a sound handle or borrow
an ordinary Run owner. Audible client presentation remains unimplemented here.

The exact sentinel is -1. Other signed values, including -2, request playback.
After playback returns, including the muted -1 return, `4296D0` clears every
active frame's sound index to -1. An initial -1 skips both playback and clearing.
Named numeric checks cover these cases and lazy failure. Normal original-data
receipt118 follows the real sound callback, weapon selection and approach
callbacks through the next target-refresh refusal. Current-code receipt125
commits actual `4296D0`, undoes the applied transaction, verifies the canonical
image and original Native identity, and successfully commits the callback again.
All 12 retained captures are released on teardown. This verifies the server
state transition; it is not evidence of audible playback or physical motion.

Original `425590` target refresh now has a genuine Goal80/PC operation binding.
Root continuation and target maintenance share the same actual `4294F0` query:
source/target inputs, original mode1 temporary probe, World image, weapon/range
services and native ray traversal. The temporary probe remains separate from
the common path. Maintenance writes only actual ancestor range/frame90 fields,
and keeps slot flags separate from path flags. A reached `430FC0` motion cleanup
still refuses until its complete Native owner exists.

The V8-profiled diagnostic receipt121 executes unchanged-target `425590` and
then reaches the next missing operation, `427640` scenery context, with complete
fault rollback. Normal receipts119/120/122/123/124 stop at the unchanged
60-second CPU guard during target maintenance; they are not accepted gameplay
runs. Descriptor, JIT-loop and private-vector experiments did not resolve that
cost and were reverted. No resource limit was increased, Source input patched,
or failed scene promoted to a pass. At that cut the repeated Source DATA checks
still prevented normal target-maintenance acceptance; the following section records the later integration.

The archer remains at `[84131,90220]`, the player at `[84162,90237]`, and the
verified first common-path batch is still `[3,3,3,4,4,4,4,4]`. Physical movement,
client presentation, projectile integration and public original ranged combat
remain subsequent work. Active/changed-Native saves remain explicitly refused.
Schema64, rules `authoritative-ammunition-v90` and protocol23 are unchanged.

## Guarded equipment reads and native scenery context

Planner initialization now reads worn slots1000..1008 in one fixed read-only
Native operation, preserving order, first inventory matches and the first
unsupported Armor boundary. Each Source slot/field still contributes its actual
retained proof. Full Native/World checks surround the operation and remain in
the transaction. Individual slot APIs remain available. This removes repeated
whole-world validation between these internal reads without caching a verdict
or accepting a caller callback. Normal receipt127 first completes `425590`
target refresh within the unchanged CPU60/heap512/semi8/DATA8GiB scene limits.

Original `427640` now reads actual AID1 and LOCATION2, including the otherwise
unused AID read on the path-byte branch. It selects the signed current path
byte when path.flags bit1 is clear, or original `502880` ART rotation otherwise.
The shared `4273B0` helper queries current Wall1 before either Portal2 or the
opposite-facing neighbor Wall1. It preserves hard-piece precedence over an
earlier soft piece, lazy neighbor/Portal queries, the first Portal in maintained
order, and the legitimate matched-seam/null-Portal result. Only a successful
match writes the current frame's block handle. The original Run owner uses the
same numeric helper with its own acquired Static queries and cleanup.

Scenery has a distinct Native image, created only from the actual active
World/Input/Native body. It retains the complete reference population, Source
Ground order, loader/allocation lifetimes, current-artwork reservation and
Wall/Portal Visual fields. The original captured Source suppliers are reviewed
before capture; fresh passive checks surround scalar traversal and remain at
transaction apply/undo. The image exposes only Wall/Portal facts and original
map-bounded neighbor geometry. It cannot search, approve combat resources or
bind physical Ground writes. Combat life, party and AI inputs are outside this
operation's read set. Ray/path images retain their existing full services.

Normal current receipt130 commits both target refresh and scenery, then reaches
the next unsupported `4272E0` blocker classification and rolls that callback
back completely. Receipt131 commits and undoes actual `427640`, restoring the
canonical image, an additional saved RNG draw and the original Native identity.
Receipt132 changes an unrelated real Scenery object's NoBlock flag after
preparation: the complete Ground proof rejects commit and restores state/RNG
with zero retained captures. Query-lifetime tests also cover ordinary Run's
two Wall buckets, their independent closing review, late common undo and retry.

Earlier attempts128/129 used the full combat-planning image for scenery and
hit the unchanged CPU guard. They are excluded from acceptance. The dedicated
scenery read set removes those unrelated observations while preserving all
consumed fields and the complete retained Ground/Reference checks. None of
these bounded timings establish playable frame rate or broad campaign coverage.

The actual archer remains stationary, with the same first eight path directions.
The next integration is original `4272E0`/`440700` collision traversal through
genuine Native world services, followed by movement and presentation callbacks.
Audible presentation, projectile integration, public original ranged combat
and active/changed-Native saves remain unfinished. No save or wire fields were
added: schema64, rules `authoritative-ammunition-v90` and protocol23 are unchanged.

## Native blocker classification and local worker policy

Original `4272E0` now executes in the actual Goal80/61 frame. It reads current
AID1 before LOCATION2 even when the current signed path byte supplies direction.
With path.flags bit1 set it uses the original ART rotation instead. Its exact
`440700` wrapper invokes `43FE00` with flags OR5: critters are bypassed and
Portal blocking takes its forced branch. A nonnull blocker with class1 alone
returns true and updates frame.block. Traversal status and non-Portal scratch
handles do not change the frame's existing block operand. Pure numeric tests
cover forced Portal blocking, critter/death laziness, non-Portal and status-only
results, and open/damaged Portal handling.

The collision image is a separate capability minted from the genuine active
World/Input/Native capture. It retains actual Source Ground/Reference order,
current artwork, raw fields, and genuine Editor/Door supplements. Wall spell
flags and Portal state are reviewed when consumed and again at apply/undo.
Its per-call query borrows have real cleanup; it cannot grant physical motion,
combat resources or the ordinary Run owner's authority. Death and Portal
permission operations fail if reached: flags5 makes them unreachable here.
Forged images and movement-read capabilities are rejected before operand
suppliers execute.

The actual server's normal native query exclusion policy is now explicit3:
Destroyed1 and Off2. Native ray/scenery/collision queries preserve surviving
loaded order and retain NoBlock objects. Pending Off must agree with installed
spatial state. Filtering an excluded row does not demand its interpreted ART
or Portal controller. Complete raw Ground/Reference validation still covers
that row and rejects unrelated changes.

Planner initialization now obtains actor terms and the ordered nine equipment
terms in one fixed guarded operation. It retains all Source field/slot proofs
and the independent enclosing World/Native checks. It does not cache a world
validation verdict or run a caller-provided callback.

Real-data receipt139 commits collision after target refresh and scenery, then
reaches the explicit `moveBegin` refusal (`42E9B0`). Receipt140 commits and
undoes the collision callback, including an additional pending RNG draw, and
restores the canonical image and exact Native identity. Receipt141 changes an
unrelated genuine Scenery NoBlock flag after collision preparation; commit is
rejected with complete canonical/RNG/Native restoration. Every retained capture
is released and each scene tears down cleanly.

These current scenes run unprofiled with one V8 helper worker, 512 MiB old
space, 8 MiB semi-space and the unchanged DATA8GiB/CPU60/wall60 guards. The local
authority child now receives the fixed `--v8-pool-size=1` alongside its existing
bounded heap arguments. Inherited preload/debug options remain stripped. The
installed Electron executable accepts this flag in Node mode, and lifecycle
tests inspect the actual child arguments. Earlier default-helper attempts133
and134 hit the CPU guard; the composite read alone did not resolve that cutoff.
Receipt135 first passed with pool1. Failed136/137 reused a working-checkpoint
path and stopped before continuation; fresh139/140/141 use distinct copies.
No limits were raised and none of those failed attempts are acceptance evidence.
These measurements do not establish playable frame rate.

The next operation is genuine movement start, including animation selection,
action effort, original clip/FPS timing and reversible pose changes. The actual
archer remains stationary with the same eight-direction common path. Audible
presentation, projectile integration, public original ranged combat and
active/changed-Native saves remain unfinished. No save or wire fields changed:
schema64, rules `authoritative-ammunition-v90` and protocol23 remain current.

## Native movement start and shared pause timing

Original `42E9B0` now executes through the actual Goal80/61 body. Its slot100
and already-begun20 guards precede Source suppliers. It preserves the actor's
original current AID in native frame50, distinct from frame90, including the
concealed animation5 correction. Original `42EDC0` selects Sneak/Walk/Run with
fresh concealment/training/fatigue reads. The realtime direction comes from
signed path byte0, even when the path cursor differs. An animation change resets
the frame. The genuine Native writer installs that word before LOCATION and
neighbor geometry are read, and retains its ordered lighting/current-AID work.

Effort admission and action mode use the actual World's independently owned
inactive action-accounting gate (`5FC22C`). The original `4B7790` returns1 and
`4B8040` returns0 on that branch. Realtime configuration alone is not proof of
this gate. Active accounting, turn movement and slot400 interruption still
require their respective genuine operation owners. The numeric kernel retains
the full turn-loop ordering, including cursor advancement and its byte-minus-one
tail, without granting those unbound Source operations.

The bound motion reader obtains the exact content sealed by the real Server
factory for this World/Input/NPC. It reads verified Stand/Walk/Run ART, including
raw FPS, frame bounds and all eight signed motion streams. Actual Source17208
Dexterity/effect/bound readers feed the original Speed11 and movement-FPS
kernels; controlled-PC and current actor flags are queried in their original
order. No speed, fatigue, clip or action permission is supplied as a caller DTO.
Consumed content lifetime and actual map dimensions remain reserved through
commit/undo. Retiring the content after preparation rejects the real transaction.

The supplied assembly corrects an earlier timing interpretation. `42E9B0`
first writes raw-FPS pause milliseconds to slot+CFC. It then passes **CF8** to
`42EE90`, which preserves `pPauseTime[0]` and writes its computed interval to
`pPauseTime[1]`: the same **CFC** address. Thus the speed calculation overwrites
the raw-FPS value. SlowSpell80000 doubles that fresh computed CFC value after
the30..800 clamp. The shared scheduler's semantic `frameIntervalMs` represents
CFC; both writes use it. The preceding CF8 word is preserved and not interpreted
here. There is no separate saved pause field. Owned tests deliberately use
unlike raw/computed values and verify overwrite ordering, slow doubling,
zero-FPS faults and synchronous refusal/rollback.

Earlier original-data receipt150 commits the actual Run word `2A1019A0` from
initial `2A102020`, direction3/frame0, with37 ms timing. It schedules the next
original event, accepts the real clock's minimum5 ms advancement and resumes
until explicit `4270B0` next-tile interruption refusal, with complete callback
rollback. Receipt148 commits and completely undoes movement start, restoring
canonical common timing, earlier pending RNG, the original Native identity and
current-AID/lighting state. Receipt149 disposes the genuinely consumed motion
content after preparation: commit is refused and state/RNG/Native are restored.
All captures are released and every accepted scene tears down cleanly.

Receipts142/143 are diagnostic rather than final-current acceptance.142 predates
the corrected timing alias and attempted another event without clock acceptance;
143 supplied only1 ms, below the actual scheduler threshold, and its harness
received no step. They do not establish a missing callback.150 uses the genuine
5 ms clock rule. Current scenes run unprofiled with pool1/heap512/semi8 and the
unchanged DATA8GiB/CPU60/wall60 limits; no runtime code or Source assets are
patched in the harness. The measured timings are not playable-rate evidence.

The archer's LOCATION and screen offset remain unchanged. Movement start now
owns a real Run animation word and timing, but per-frame movement, tile-entry
interruption, terrain/hooks/footsteps, public original ranged combat, audible
presentation and active/changed-Native saves remain unfinished. Schema64,
rules `authoritative-ammunition-v90` and protocol23 are unchanged.

## Native next-tile membership and retained query cleanup

Original `4270B0`/`427110` now execute through the actual Goal80/61 body.
The numeric kernel preserves self assertion, LOCATION then current-AID reads,
signed path bytes, the original neighbor-failure result, the fresh flags2 gate
and the strict `count - 2 < index` near-end test. The near-end living-object
query uses mask `18000`; the following Trap query uses `20000`. Queries close
before later branches and on faults. A living first match writes the real
native frame blocker. Slot400 interruption and reached Trap restriction or
eligibility operations require their genuine owners and still refuse explicitly
when reached. The owned kernel tests cover these branches; the current original
encounter witnesses the ordinary initial-index path and its actual empty Trap
query, not a near-end living blocker or active Trap action.

A distinct next-tile capability captures actual maintained Ground membership
and order from the defining World/Input/Native tuple. It retains the complete
Reference population, Source/raw recipe, loader allocations, current-AID and
Script state, installed Off aliases and actual map bounds. The two allowed
query masks keep the real server's Destroyed/Off exclusion mask3, retain
NoBlock rows, and require proved loaded coverage. This capability does not read
interpreted Wall/Portal artwork or supply traversal, life or Trap permission.
The near-end life port separately requires the actual retained native ray/life
image. Private query borrows are retired by real cleanup and all image leases
are released on publish or discard. Forged capabilities are rejected before
operand suppliers run.

The Source actor and nine ordered equipment terms are now read by a fixed
operation in the defining Input owner. Exact active World/Input/Native identity
and complete raw-state checks surround that synchronous, nonreentrant body.
Individual Source fields, slots, effects, allocations and retained transaction
proofs remain checked. Only this fixed body avoids repeatedly rescanning its
accumulated raw recipe at each internal port; generic caller operations retain
their existing checks. No caller callback or cached world verdict is accepted.

Final-code receipt157 commits next-tile checking and then reaches the explicit
`4305D0` per-frame `moveUpdate` refusal with full callback rollback. Receipt158
commits and undoes next-tile checking, including an earlier pending RNG draw,
and restores the canonical common state and exact Run-state Native identity.
Receipt159 changes an unrelated genuine Scenery NoBlock flag after preparation;
commit refuses the changed retained Ground/raw state and restores canonical
state, RNG and Native identity. Every capture is released and all three scenes
tear down cleanly. These checks supersede the next-tile limitation at the
preceding movement-start cut.

Default-GC attempts151/152 stopped at the unchanged CPU guard before next-tile
completion; separating the membership constructor alone did not cure the
cutoff. Fixed Source reads in153 saved about three CPU seconds but still hit
the guard. Unprofiled156 first completed with V8 `--single-threaded-gc` and
pool1. Final157/158/159 use that same policy with heap512/semi8 and unchanged
DATA8GiB/CPU60/wall60. Local-server children with heaps of 512 MiB or less now
receive this GC flag; larger heaps keep their preceding GC policy. All retain
pool1 and their existing heap, scratch and inherited-option controls. Tests
inspect actual child arguments, and the installed Electron accepts the flag in
Node mode. This changes collector scheduling, not any resource limit; these
measurements do not establish playable frame rate.

The original archer still has LOCATION `[84131, 90220]`, offset `[0, 0]`,
Run word `2A1019A0` and37 ms timing. No physical movement has been witnessed.
The next implementation is the complete `4305D0` per-frame owner: real frame
advance, motion offsets, maintained Ground/CurrentAid/lighting writes, reached
terrain/interruption/hooks and sound operations. Public original ranged combat,
audible presentation and active/changed-Native save acceptance remain unfinished.
Schema64, rules `authoritative-ammunition-v90` and protocol23 are unchanged.

## Per-frame control and the native rectangle dependency

Readable `OriginalAttackMoveUpdate.ts` now implements the original `4305D0`
control flow and the distinct `43F7F0` frame-advance sequence. Numeric ports
preserve the unused initial PC check, captured Run request, slot100000/10
writes, signed path bytes, legacy desync repair, Floating goal44, the local
pre-frame AID used for footsteps, centering, Trap Use1, slipping, end/turn
handling, effort, crossing, replication, PC camera and timing refresh. A
crossing can pan the original camera twice. Refresh overwrites raw pause at
CFC with CF8[1] and doubles that computed value using the captured Slow flag.

Center handling keeps the original distinction between stack-only Y reset
and actual offset writes. It reads the next padding byte before checking path
end, keeps an existing extra target when neighbor lookup fails, invokes only
the first Trap handle, and updates cursor/flags before closing that query.
Provider and cleanup faults are both retained. The frame-advance routine
captures the original rectangle before advancing, stores field1 directly,
applies signed frame motion through offset relocation, clears render_flags147
bit08000000, captures the new rectangle and calls the real union/invalidation
ports. Its direct CURRENT_AID store is distinct from the `43EB30` setter used
on turns and finish; reusing that setter would add lighting effects.

Twenty owned cases cover these operations, including signed overflow,
pre-frame footsteps, Floating, slipping/LCG, Trap cleanup, two camera pans,
CFC overwrite, synchronous refusal and real Engine rollback of earlier RNG
and staged effects. Rectangle-owned cache changes before and after the frame
remain visible; clearing08000000 must preserve the independent04000000 and
10000000 bits. These are numeric control tests, not Source pose or rendering
acceptance.

The genuine Native Goal80/61 body now enters the original per-frame control
and `43F7F0` flag check. Original-data receipt160 reaches the required
`43DFD0` rectangle operation and explicitly refuses its missing genuine owner.
The complete callback rolls back, including the new slot flags. All18 captures
are released. Current-code receipts161/162 reverify preceding next-tile applied
undo/RNG/exact Native identity and rejection of an unrelated Scenery NoBlock
change. All three scenes tear down cleanly within the unchanged diagnostic
collector, memory and CPU/wall limits.

The recovered `43DFD0` C and assembly show why an empty rectangle or a read of
persistent Source fields is insufficient. The helper reads viewport bounds,
frame dimensions/hotspots, BLIT_SCALE and object flags, combines applicable
overlays/shadows and the selected-object rectangle, and can write transient
render caches. Field147 is `obj_f_render_flags` in the original header; cached
bounds occupy140..143 and shadow handles14B. These transient fields require an
actual Native/presentation owner with reversible state and invalidation, not
a fabricated zero viewport or the ordinary Run owner's permission. Current
sealed motion content supplies motion streams but does not grant this service.

The next integration must supply that complete rectangle/cache owner, direct
field1 writer, current-frame metadata, maintained `4423E0` offset operation and
invalidation, then continue through reached terrain, Trap, sound and crossing
operations. The original archer still has Run word `2A1019A0`,37 ms timing,
LOCATION `[84131, 90220]` and offset `[0, 0]`; physical movement has not been
witnessed. Public original ranged combat and active/changed-Native checkpoint
acceptance remain unfinished. Schema64, rules `authoritative-ammunition-v90`
and protocol23 are unchanged.

## Authoritative motion frames and client presentation

The server now commits the original archer's first real movement frame. Its
byte-backed `502BC0`/`502C40` family2 operation advances Run frame0 to frame1
using the actual ART frame count; original wrapping changes only bits14..18.
The genuine next-frame motion is `[13, 7]`. A private Native frame operation
stores CURRENT_AID directly as `2A1059A0`, then applies that signed offset
through the existing ordered Ground/lighting transaction. This direct store
has its own `rawCurrentAid` tape entry; it does not invoke `43EB30` or add that
setter's lighting invalidation.

The MMORPG engine separates simulation from viewport-dependent presentation.
The literal `43F7F0` rectangle routine remains available as reference control,
but its Win32 viewport, cached pixel rectangles and shadow buffers do not
supply server movement permission. The authoritative frame implementation
publishes the committed pose through the existing strict `sourcePose` wire
contract. Each client selects the announced clip/direction/frame and renders
the exact signed offset without local frame prediction or movement authority.
The server's non-Floating profile has no shared GUI vertical-offset global;
only its zero reset is admitted, and reached Floating remains unsupported.
This supersedes the preceding Native-rectangle integration requirement.

Canonical field147 remains in the existing `AuthorityRenderState`, shared
with position refresh and `AuthorityObjectLights`. A private frame claim,
valid only inside the actual Native callback, stages bit27 invalidation into
the same ordered light prefix. No render word is duplicated in Native actor
state and no second render participant is prepared. Word facts, offset moves,
canonical flags and common timing commit and undo together. The original
`4B9420` normalization uses actual retained map bounds, shared signed64 screen
geometry and signed32 offset arithmetic. The following section adds the first
verified location/continuation slice.

Original-data receipt167 commits frame1/offset `[13, 7]`, verifies maintained
Ground current-art and offset facts, and obtains the actual server snapshot:
Run, direction3, frame1,37 ms, LOCATION `[84131, 90220]`. All18 captures are
released and teardown is clean. Receipt165 commits and undoes that frame with
a pending RNG draw, restoring canonical common/Ground/lighting/render state
and the exact previous Native identity. Receipt166 retires genuinely consumed
motion content after preparation; commit is refused and state/RNG/Native are
restored. These are first-frame witnesses, not completed tile walking or
public original ranged combat.

Attempts163/164 logged the real frame commit but reached the CPU guard while
building the public snapshot; neither is final acceptance. Reducing redundant
harness observers saved little.167/165/166 use fully single-threaded V8 in
addition to pool1/single-threaded-GC, with the same heap512/semi8,
DATA8GiB/CPU60/wall60 limits. This is an explicit diagnostic scheduling policy;
production child defaults are unchanged and these timings do not establish
playable frame rate.

At that first-frame cut, the next work was continued original movement across
tiles. The first crossing is now verified below; center, terrain transitions,
Trap and footstep operations remain subsequent work. Public attack actions, projectile integration,
audible presentation and active/changed-Native saves remain unfinished.
The existing pose contract is reused: schema64, rules
`authoritative-ammunition-v90` and protocol23 remain unchanged.

## First original tile crossing

The selected original archer now crosses an actual tile through the Native
movement callback. Its second byte-backed Run frame contributes `[9, 5]` to the
previous `[13, 7]` offset. Original normalization produces LOCATION
`[84132, 90220]` and offset `[-18, -8]`, with CURRENT_AID `2A1099A0` (frame2).
The server publishes that exact pose at37 ms through protocol23.

`43E770` stages LOCATION and OFFSET as one private `locationPose` operation.
The existing physical placement producer, loaded ordering, Find relocation,
Ground artwork/offset facts and `4DD020` light-node movement join the same
transaction. The frame's direct CURRENT_AID remains distinct from `43EB30`.
`444270` mode1 contributes its captured field147 mask `F9FFFFFF` to the existing
canonical render/light participant, following the frame's `F7FFFFFF` mask.
There is no second render store or viewport-dependent server permission.

This initial Source binding requires an already loaded, same-sector move,
unchanged Wading state (or the original DisallowWading branch), and a genuinely
empty tile Use header read from admitted SEC content. Missing coverage,
present/modified hooks, a Wading transition, sector notification or text/floater
notification cannot be replaced with an empty callback: they remain explicit
unsupported boundaries. Nested tile scripts and mode2 sector/light work need
their actual transaction producers. This does not claim complete `43E770` or
`444270` campaign coverage.

The `430FC0` kernel preserves exhausted Run-to-Walk selection, fresh slot flags,
the separate frame+90 counter, DA/DB thresholds5/20/1/5, signed overflow, fatigue
damage refusal and later `4B7CD0` effort refusal. Eight owned cases cover these
branches and rollback. The actual Source archer exercises positive fatigue,
the real disabled running-fatigue gate and the retained inactive action
accounting branch. Counter-enabled fatigue damage and active-turn accounting
still require their genuine mutable owners; they are not inferred from this
witness. Server planning services are captured before frame writes and reviewed
later through that same capsule, preserving the original captured actor identity.

Receipt177 on current839 completes the original approach and both motion
frames, obtains the actual server NPC packet, releases20/20 captures and exits
normally with clean teardown. Receipt178 applies and undoes the crossing with
a pending RNG draw: physical tile/sector bucket identities, complete stored
Ground and light state, the actor's canonical render word, common state,
references and the exact previous Native actor identity are restored.
Receipt180 retires the genuinely consumed tile-script service after preparation;
commit refuses it and restores the pending state and RNG. All captures are
released. Stored-state fingerprints are read-only diagnostics, not saves or
Source/planning grants; live transaction checks still execute in full.

A bounded profile of the real next-tile callback showed substantial temporary
allocation and garbage collection. Raw/Lookup projections now build private
null-prototype vectors before exposing the same ordinary frozen arrays, and
private appends use a captured native call. No input, descriptor, Source fact
or validation result is cached. Poisoned prototype/iterator/index and late
mutation checks remain in the verification suite.

Attempts168–173 and176 are diagnostic failures, not accepted runtime gates:
localhost sandbox denial, time limits, probe iteration count and a corrected
post-write planning-capture error are retained separately.172 reached and
serialized the real crossing but timed out; its output alone is not final
acceptance.174 is profiling-only.175 accepted the crossing before the added
read-only diagnostics;177/178/180 verify current839. Tests retain heap512,
semi8, DATA8GiB, CPU60/wall60, pool1 and fully single-threaded V8. These runs
establish bounded correctness, not playable frame rate or GPU/native raster
parity.

That cut stopped before center comparison, Trap/terrain handling, footsteps
and path continuation; the next section records the subsequent route witness. Full tile-script/sector crossings, public
original ranged actions, projectile integration and active/changed-Native
saves remain unfinished. Schema64, rules `authoritative-ammunition-v90` and
protocol23 remain unchanged.

## Original NPC route centers, turn and stop

The selected Source archer now completes the original eight-step path through
`4305D0`: `[3, 3, 3, 4, 4, 4, 4, 4]`. The actual server scene advances 52
byte-backed Run frames, passes all eight centers, turns south and returns to
Stand at `[84139, 90225]`, with offset `[0, 0]`, AID `2A102020` and path index
8/8. The controlled PC remains at `[84162, 90237]`; no Source placement or path
is patched. Protocol 23 publishes the matching south-facing standing pose.

`42EF60` reuses the shared signed-offset octant predicate, including zero
boundaries and the unsigned invalid-direction refusal. The movement callback
uses the actual maintained current-tile Trap bucket with native exclusion 3,
retains ordered handle facts through preflight/undo and releases its query
borrow. A reached Trap Use still requires its script execution owner. Terrain
and slipperiness come from the genuine captured terrain catalog.

Footsteps retain the original pre-advance frame test and `4F0ED0` lookup.
The actual controlled PC flags, candidate AID/location and tile sound material
feed the existing sound kernel. All ten reached footstep lookups consume the
correct saved original LCG draw before the actual server-muted `41B930` leaf.
This verifies sound selection/RNG integration, not audible client playback.
`430490` and `43EB30` use the existing authoritative offset/current-word
producers for the supported nonfloating reset and turn/finish branches.

The reached `426560` noncentered local path probe now uses actual map limits,
`41F570` collision flags, captured terrain and `43FD70` collision through the
same complete Native planning image as its ray and subsequent search. Ordered
queries, reached field/life/Portal-state reviews and cleanup remain intact.
A reached interactive Portal permission still refuses until its real
`4AEB70` owner is connected; it never becomes an assumed clear edge.

Local receipt 191 also applies and undoes the first center, restoring the
whole stored Ground/light fingerprints, canonical render word, physical
bucket/sector identities, common state, references, resources and script/RNG
state. A later genuine copied-header invocation of retail `arcanum:2894`
entry 1 changes Off in the same draft. The existing Source presentation
composition guard refuses that conflict and the same state is restored.
All 150 Native captures are released; no open services or active handles
remain after natural teardown. The actual final packet also passes the strict
client parser and real client methods using owned allocation/Map/Sprite
fixtures: exact south Stand frame 0, tile and position, without extrapolation.
This is no retail atlas, GPU or native raster comparison.

The longer harness yields only between completed transactions, matching the
real server timer's job boundaries. Its earlier all-synchronous version kept
WeakRef targets alive through one long JavaScript job and hit the diagnostic
heap cap. The accepted complete scenario retains heap 512 MiB, semi-space
8 MiB and DATA 8 GiB. Its explicit 300-second CPU/wall budget includes startup,
two rollback/refusal checks and the complete route; it exits in about 272
seconds. This remains correctness evidence, not playable-rate performance.

Broader Native walking remains unfinished: present tile/Trap scripts, Wading
transitions, sector/mode-2 and text/floater notifications, counter-enabled
running fatigue and active-turn accounting. Public original ranged actions,
projectile release/flight/impact/damage, changed-Native saves and audible
presentation remain subsequent work. Schema 64, rules
`authoritative-ammunition-v90` and protocol 23 stay unchanged.

## Movement cleanup returns to pursuit

The actual Native flow now continues after the first route. `430F20` marks
path flag 1 when the path belongs to the current goal or its parent. Native
slot `14h` is the path-owner stack index; it is represented by the common
scratch's `path.ownerDepth`, separately from the callback row/state. Slot
`30h` is the current top goal index. Cleanup compares the captured owner with
that top index and with its signed decrement.

The original callback reads CURRENT_AID and computes Stand/frame 0, then
discards that result. It calls no CURRENT_AID or screen-offset setter. The
implementation reuses the existing pure standing-word codec and performs
only the original shared-path flag write. Slot `8000h` and map-clearing mode
retain their lazy refusals. A NULL object reports the assertion and calls
returning `444EEE0` animation statistics, then returns zero without reading
AID/path data. Exact executable disassembly confirms its return at `44EF4D`;
the diagnostic is not a fatal exit.

Local Source receipt 194 follows the same 52-frame route, original center
undo and conflicting retail-script Off refusal. At its actual `430F20`, owner
1 matches top goal 2's parent: path flags become 1, while the exact immutable
Native actor state remains at revision 53. Popping the movement goal changes
active-goal contributions from 3 to 2. The parent runs `4280D0` again from the
actual new LOCATION `[84139, 90225]` and obtains a fresh eight-step south path.
A new goal restores contributions to 3, and `42E9B0` installs Run/South/frame 0
at revision 54, with zero offset and the unchanged physical tile. The server
publishes that exact protocol-23 pose with a fresh 37 ms interval.

This distinguishes two real start branches: an existing slot-`20h` motion
resumes without a Native actor write; a fresh child after pop installs its
new animation. All 161 captures are released, with 160 preflights, one applied
rewind, clean teardown and no active handles. The scene exits naturally in
about 294 seconds at the same 512 MiB heap, 8 MiB semi-space and 8 GiB DATA
caps. Actual Stand and restarted-Run packets also pass the strict client
parser and real client methods using owned allocation/Map/Sprite fixtures;
there is no local position extrapolation or spurious tile move.

This proves the movement-goal cleanup and subsequent pursuit cycle. Continued
pursuit to attack range, reached target-NoBlock/near-target collision, attack
animation and projectile release/flight/impact/damage remain unfinished.
Active/changed-Native saves, broader movement hooks, audible playback and
playable-rate performance remain open. No save or protocol format changes
are introduced by this callback.

### Near-target collision after pursuit

The Native source adapter now connects `425130` to the original `4B8D50`
direction codec and a literal `425840` collision bracket. A fresh Ghidra export
of `4257E0` and `425840`, with original executable bytes and assembly, confirms
that the unused terrain output remains initialized to zero. `4B8D50` consumes
two packed tile locations; the caller's extra target words are not screen
offsets. Distance and direction therefore use the original tile semantics.

`425840` reads collision flags, tests the target terrain, then temporarily
sets target `NoBlock400` only if it was initially clear. It calls the real
ordinary `43FDC0` traversal. A living destination critter can count as near;
a class-zero Wall cannot. An unwritten class out-slot on a nonzero traversal
status remains an explicit unsupported case, rather than a guessed verdict.

The Source adapter executes against its genuine retained Native image,
including maintained loaded-object order, current life/Spell/Portal facts,
map limits and terrain. The temporary bit lives in invocation-local collision
state. For the literal `400` setter mask, original `43D0E0` and `43D280` have
no Ground, Off or Light side effect, and their `147` mask is zero. No script
callback or await runs inside this bracket. The server publishes no transient
flag or original Win32 rectangle invalidation; the exact bit is restored on
success and faults. No ordinary NPC Run capability or caller clear-ray verdict
is accepted. Reached interactive Portal permission remains unsupported.

Owned tests compose the routine with the real collision traversal and verify
living critters, Walls, target Scenery, pre-existing NoBlock, blocked-terrain
laziness, unwritten out-slots, synchronous-only operations, independent cleanup
faults and actual ScriptEngine transaction rollback. A close-range original NPC
pursuit witness remains outstanding. Preparing one through actual PC movement
exposed an original tile script interruption after its first tile. The initial
collision diagnosis was incorrect: the exact command result was
`SCRIPT_FAILED`, reporting missing `getObjectType` in `arcanum:30286` row0.
The actual stopped pose retained offset `[20,9]`; it was not a centered save
fixture. Failed preparations are diagnostic evidence, not completed movement
or near-target witnesses.

The SCR34 object-type read is now implemented against registered, current
ScriptHost views and the same canonical Obj.h type identities as the converter.
`Pc` returns15, `Npc`16 and `Trap`17; ART categories and prototypes do not select
a type. Original `447220` resolves its operand with `44B960` (the first
quantified producer), reads `OBJ_F_TYPE14F`, then writes the numeric destination.
Missing/unknown type metadata and unproved NULL reads fault explicitly. A
script-supplied `type` label cannot override the registered object. Caught
faults poison the transaction and roll back state, RNG and queued effects.
These semantics have owned Engine tests; the original SoundSchemePlayer's
remaining sound-scheme operation still requires separate implementation and
presentation verification.

The next live attempt passed SCR34 and reached `30286` row2, exposing an
independent stat-routing error: alignment19 was forwarded to the absent
magick/technology16 service. The controlled Source PC now reads alignment
through `OriginalConversationState.readReviewedAlignment` and its canonical
campaign character. This validates the real script draft, progression and
reviewed neutral identity/effect profile, with the original -1000..1000 bounds.
Other objects and unreviewed effective stats remain unsupported. This does
not initialize magick/technology or invent an alignment for an NPC.

## 2026-10-30: genuine close-range PC checkpoint and goal19 boundary

SCR87 now has a transactional PCM-loop/ambient implementation. The real sound
attachment at the previously blocked tile selects music4/ambience30, rather
than the30286 template's25/29. Its installed WAV tables and exact referenced
assets were imported privately. See [sound schemes](ORIGINAL_SOUND_SCHEMES.md).

Actual Source PC Run/clock/Save/Load stages208 and209 moved from the protected
checkpoint80 through `[84148,90234]` to `[84132,90220]`. The saved final PC has
zero native screen offset. The original17208 NPC stayed at `[84131,90220]`.
The final checkpoint is a legitimate result of movement and save, not a copied
baseline or a pose patch. Stage209's checkpoint SHA256 is
`7ec97c3226fac359bb8e51db2f0a6a50a19fabd482d44f0ff12e0d7ea4e4123c`.

Native close-range diagnostic211 loaded it, constructed genuine Source attack
inputs and motion content, submitted root18, and advanced to goal19. It used
the real common scheduler's pump-completion boundary between events. The next
explicit unsupported callback is `faceTarget`, which requires its complete
native operation owner. The failed transaction preserved the observed pose,
RNG and scheduler state, with no open Native/server planning handles. Teardown
released the world. This is a diagnostic, not completed or public combat.

The close PC skips the approach branch; it does not establish a Source425840
near-target collision witness. The Source movement validation still costs many
seconds per tile, so playable-rate movement remains unaccepted. Next integrate
`faceTarget` using verified native semantics, genuine facing/current-AID and
allocation owners, then continue goal19 and obtain actual attack clips/action
frames. Do not use a direct Base-direction or pose substitution.

## 2026-10-30: native faceTarget publication and undo

The genuine close-range Source fixture now executes42C0F0. Its kernel preserves
NULL diagnostics, SPELL_FLAGS and type/posture guard order, target-before-source
LOCATION reads, native4B8D50 direction,502930 art composition and502220 file
existence. File existence is separate from frame-range validation. Unsupported
Source art roles report a gap instead of inventing a missing-file result.

The Source bridge uses the existing private43EB30 publication path and records
native current-frame48 as `animationAid`, independently of frame90 `word` and
frame50 `previousWord`. Critter, Monster and UniqueNpc rotation composition uses
the verified native mask and signed normalization; other art families still
require their complete implementations.

Actual Source diagnostic214 loaded genuine checkpoint209, turned the unchanged
NPC from art705699872 to705697824, and published direction3 while preserving its
LOCATION and zero screen offset. It checked the CurrentAid owner, Ground facts
and render flags. A committed-turn undo restored pose, RNG, references, pool,
Ground, Light and CurrentAid fingerprints. A retry published the public standing
pose with direction3. All Native/server planning handles were released and the
world tore down cleanly.

Public snapshots were observed after publication. The inverse test deliberately
keeps a committed transaction unpublished, where the existing common-owner
quiescence guard correctly refuses snapshots; diagnostic213 recorded that test
phase error and is not an accepted integration result.

The next explicit Source callback gap is `selectAttack`42B9C0. Attack selection,
actual attack clips/action frames, release/resolution and projectile ownership
still need integration. Original combat and playable-rate movement remain
unaccepted. Private primary exports are batches19..21 under
`local-data/research/2026-10-30-native-near/attempt1`; the current Source receipt
is `local-data/test-results/2026-10-30-native-close214.json`.

## 2026-10-30: current-resource action guards

The Source action guard now runs the native45D790 predicates instead of refusing
all non-conscious resource labels. `OriginalCritterConditions.ts` centralizes
45D8D0 death and45D800 unconsciousness: NULL is dead/unconscious, present actors
use signed current HP, and unconsciousness checks native type, CRITTER_FLAGS4
and signed current fatigue. The original second TYPE read for a non-PC and
short-circuit read order are retained. CRITTER_FLAGS4 suppresses the fatigue
query. The subsequent DA60 and SPELL_FLAGS10000 action guards remain separate.

Source continuation and the parent18 target-valid callback now use current HP
for death. They read canonical, world-owned resource values through the existing
authenticated Source scope and current transaction; they grant no new mutation
permission. This does not implement death animation, resurrection or broader
non-conscious Source state admission.

Primary exports24..27 verify the predicates and current-resource subtraction
against the protected executable. Six new named controls cover lazy reads,
changing TYPE/flag reads, signed bounds, NULL and invalid asynchronous scalar
results. All275 selected combat, scripting, motion and Source-boundary controls
passed. Genuine Source diagnostic215 reran checkpoint209, request/root18, facing
publication, committed-turn undo and retry, then stopped at the same explicit
`selectAttack` gap. Its observed pose/RNG/Ground/Light/CurrentAid state restored
and teardown released the world. This conscious-actor scene does not establish
an actual dead or unconscious Source-actor witness.

Combat activation4B3F80 remains the next integration dependency. It includes
full current/candidate combat words, AID/Ground publication, local-PC handling,
music/RNG and fidget effects. Primary24..28 refine that boundary: authority4A2BA0
short-circuits on the actual offline flags;45D790 supplies the new action guard;
41C4D0 has no audio-initialization early return. Its list25 call41BAC0 checks
initialization5D1A6C, while MP3/WAV starts41C3D0/41C450 check the distinct
5D1A70 flag. The server's muted-policy label alone does not establish those
individual native globals or justify omitting the parent music state/RNG
changes. These require explicit world/presentation owners before binding
`selectAttack`; PC combat-word ownership and the reached fidget path also
remain unfinished. No playable original-combat claim is made.

## 2026-10-30: measured cost of the genuine Source attack path

A CPU profile of the unchanged close-range Source sequence216 found that Raw
planning checks for the reference population, Ground image and reference
universe dominated callback CPU. These are real runtime costs, separate from
startup, checkpoint restoration and the diagnostic fingerprint observations.

The Native callback now opens a synchronous identity scope after authenticating
its actual World/Input/Native callback. Each genuine opaque Raw recipe has a
separate store containing only targets obtained by native WeakRef dereference.
It preserves every fresh descriptor/value, prototype, key/order, Set, Map and
owner-generation assertion. Identity storage grants no Source role or write
permission and contains no successful validation result. Nested operations use
separate stores. Return, fault, Promise return and recipe disposal retire the
relevant stores; no world objects are retained across an asynchronous boundary.

One paired profile216/217 observed sampled attack-callback CPU fall from6749ms
to5842ms (about13%). The reference helper's callback self time fell from965ms
to110ms. Whole profiled harness wall time fell from42012ms to40950ms; startup,
restoration, garbage collection and diagnostic work remain significant. This
single pair establishes a bounded improvement, not a stable benchmark or
playable frame rate. The two scenes have exactly equal recorded callback rows,
facing publication/undo/retry, next fault and final scheduler/status state.

Three new controls exercise fresh mutation detection, nested/recipe isolation
and actual garbage collection after normal, throwing and asynchronous return.
All301 selected combat, scripting, Source-boundary and Raw/Lookup controls pass.
Combat activation, player combat-word ownership, attack clips and the other
original-combat gaps above remain unfinished. No checkpoint/protocol change is
needed for the transient identity scope.

## 2026-10-30: canonical combat words and the actual activation prefix

Source attack selection now calls the existing42B9C0 and4B3F80 kernels through
genuine Source ports. The first NPC combat flag write is owned by Native and
read back through the canonical World actor-word reader. Player combat words
belong to the same world's common transaction; existing Source player/spell
state reads can consume them independently of immutable neutral source seeds.
The discovery registry binds only the actual World/Native/Server writer pair.
Read-only source capsules do not take ownership of their caller's Resources.

The common animation transaction carries the player-word/music candidate and
its immutable before state. Apply and undo follow the existing common receipt;
faults before commit abandon the candidate. These fields are not yet part of
active-combat saves: checkpoint capture explicitly refuses non-initial combat
state instead of dropping it. Source PC combat-word writes and committed combat
apply/undo still need their own positive gameplay witness.

The authoritative server has an explicit headless native-audio configuration:
no native local-PC handle, uninitialized legacy audio, disabled native music and
two inactive native channels. This is separate from existing client sound-scheme
presentation.41C4D0 still stages both resume positions, combat-active state and
the authoritative original RNG draw; the subordinate41BAC0/41C3D0/41C450 guards
then follow that configuration. It does not claim audible client combat music
or infer the reference game's globals from a policy label.

Actual Source diagnostic222 loaded the genuine centered checkpoint209 and
reached the new activation prefix. It observed NPC CRITTER_FLAGS262144, canonical
readback at the setter, music-active1, resume positions0/0 and disabled-backend
handlesFFFFFFFF. The existing facing publication, committed-turn undo and retry
also passed. At the next unsupported ART lookup, the entire attempted operation
rolled back its observed Native state, RNG, scheduler and world music candidate;
planning handles closed and teardown released the world.

The next required source artwork is the NPC's native weapon1 combat stand:
`art/critter/ghm/ghmv1xba.ART`, resource
`Critter/Gnome/Male/Villager/None/Default/Stand` (direction3 request705697825).
At diagnostic222, the sealed six-role/five-file asset set did not admit this role. That
is an unsupported-content fault, not a fabricated missing-file result. Integrate
the real ART/header/palettes/atlases, then continue shield/item-fragment/fidget
ports, PC entry and actual attack clips. Full original combat remains unfinished.

### Native combat stand and equipment refresh (2026-10-30)

The motion reader now accepts a version2 asset descriptor with six genuine ART
suppliers and seven requested roles, including weapon1 `DefaultStand`. The
previous six roles retain their verified suppliers, including BowRun's native
UnarmedRun alias. DefaultStand cannot alias relaxed UnarmedStand. Every source
header, all four palettes, eight directions, PNG indices and frame geometry
are checked against the original ART. Adding the role changes content identity.

The actual `ghmv1xba.ART` has five frames per direction, 5 FPS and action frame4,
with source flags0. Its converted artwork and original bytes were already in
the private dataset; the missing part was explicit admission by the motion
reader. The successor private dataset reuses all66 byte-verified source/atlas
files and changes only the motion descriptor. The preceding dataset and its
checkpoint209 remain untouched. A fresh world completed native PC Run segments
and real Save/Load to produce centered checkpoint237 beside the same unchanged
NPC; no old checkpoint migration or injected pose was used.

The Source combat adapter also implements the reached equipment projections:
5044F0 extracts weapon bits6..9 only from native Item ART (type6); 504180 changes
only shield bit19 for Critter/Monster/UniqueNpc ART, over the actual0/1 domain
emitted by465020. Both consume genuine equipment fields; the numeric helpers
grant no item, frame or AID mutation authority.

Actual Source diagnostic238 read and installed DefaultStand, then stopped at
the unsupported item-fragment projection. After binding these verified numeric
operations, diagnostic239 reached the guard's refreshed Bow/Stand AID705697832
and then explicitly stopped at435BD0 fidget. The attempted operation retained
its staged combat flag/music effects and rolled back on that fault. Existing
facing publication, committed-turn undo and retry still passed.

Complete435BD0 through actual4348E0 admission,4234F0/44E830 goal2 compatibility
and423300 root-header queries over genuine common allocations. A busy attack
may legitimately suppress a new fidget goal, but that must follow the real
queries. Do not return a constant or allocate an unowned idle frame. PC entry,
attack clips, release/projectiles, committed combat persistence and full combat
remain unfinished. The separately configured client audio backend still needs
combat-music integration.

### Fidget admission and the PC combat word (2026-10-30)

435BD0 constructor control flow now preserves its ordered network/null/type,
4348E0 action-admission,4234F0 fidget,423300 main-goal and Stand checks. The
initialization/insertion ports retain distinct normal failures. The authoritative
Source adapter implements the reached action gate using its actual inactive
4B6D70 owner and current actor resources; no realtime inference supplies that
gate. Empty-world goal2 initialization and insertion still require their genuine
frame/allocation backend and remain explicit unsupported operations if reached.

Fidget compatibility and main-goal queries now join the actual World/common
allocation to the current private Attack payload and Reference handle. Native
flag/depth/slot eligibility, first eligible root compatibility, requested aliases
and root header+8 semantics use the shared numeric query helpers. The query
revalidates its same-draft allocation, payload fields and invocation lifetime.
A child fidget frame is not a root fidget, and a lane number is not ownership.

The protected executable's goal pointer table5B03D0[2] identifies5A5DD0, whose
header is[5,1,0,0,0,-1,-1,-1]. The5A1908 address used by435BD0 is an output
AnimID triple passed to44D520, not the goal header.4234F0 itself calls
44E830(actor,2,null) and converts the result to a boolean.

Actual Source diagnostic241 passes the original fidget admission and both real
slot queries: its busy Attack root suppresses a new idle goal.40DA20 then reads
the actual PC type and continues into target combat entry. Both NPC and PC
combat words reach262144, with canonical readback at the real setters; the
guard retains its refreshed Bow AID705697832. The next explicit failure is
PC-specific combat ART metadata outside the NPC motion reader's sealed body.
The failed operation restores the complete observed World/Native/RNG/scheduler
state and all prior committed facing behavior remains valid.

Next provide PC combat artwork through the proper captured content owner and
PC AID writer, complete remaining equipment/idle and attack-clip operations,
and verify committed combat effects and persistence. This proves staged PC
combat-word use, not committed PC combat, general idle goal creation, completed
attack execution, client combat rendering/audio or a playable-rate scene.

### PC combat artwork through its own content owner (2026-10-30)

The PC motion descriptor now accepts version2 with a separate `combatStand`
clip; version1 retains its Walk/Run shape. The captured PC owns its genuine
Human/Male/Underwear `Default/Stand` artwork, rather than asking the Gnome NPC
motion reader to accept a Human body. The Source adapter joins the actual
World, Native invocation, target PC and its canonical current animation word
before reading that PC content. Metadata lookup grants no animation-word write.

The recovered `art/critter/hmm/hmmuwxba.ART` has four palettes, eight directions,
five frames, raw FPS5 and action frame4. Native flags0 are preserved, including
converted `animated:false`; they are not replaced with Walk/Run flags2. The
private successor dataset adds66 original/converted files and changes only the
PC descriptor. Every other preceding file and the preceding dataset remain
byte-identical. All new paths were checked against loose files and archive
entries. The content identity changes, so a fresh world followed genuine native
Run and Save/Load from the normal spawn to a centered checkpoint beside the
same unchanged NPC; no Source pose or checkpoint identity was patched.

One shared byte validator now checks PC Walk/Run and combat Stand, as well as
the existing NPC motion content. It compares PNG chunk CRCs, exact native RGB
palettes, index0 transparency, original pixel indices, frame rectangles, centers
and signed deltas. Combat Stand verifies all32 palette/direction sheets. Owned
tests independently rehash CRC-correct wrong palettes and pixel data and require
rejection. The PC lookup still rejects other bodies, equipment, palettes,
animations and out-of-range frames. This limited capture does not establish
all PC equipment or fallback behavior.

Actual Source diagnostic271 advances past the previous PC artwork failure to
the explicit unsupported PC current-animation writer. The attempted transition
preserves the positive NPC/PC combat-flag and music prefix, then restores the
checked Script, Ground, Light, Reference, Pool, AID, Native pose, RNG and
scheduler state on the fault. Facing publication, committed-turn undo, retry
and clean teardown also pass. Diagnostic270 reached that same boundary and
passed rollback checks, but its final assertion expected different error text;
271 preserves that failed report and verifies the exact existing diagnostic.

Next implement the PC's actual `AuthorityOriginalCurrentAid` writer and its
same-draft Ground/Light composition, then the genuine PC equipment reader and
remaining attack operations. Do not duplicate the PC word in World state or
reuse NPC content as setter authority. General idle-goal creation, committed
combat/save support, complete attacks, client combat audio/rendering and
playable-rate Source execution remain unfinished.

### PC combat word and native worn-slot reads (2026-10-30)

The selected Source combat invocation can now stage the PC's Default/Stand
animation word through `AuthorityOriginalCurrentAid`. A transient private World
claim authenticates the actual Native callback, target PC, current transaction,
bound PC content and preceding combat flag. A raw AID or content-shaped object
cannot grant the write. The immutable source Visual remains unchanged.

PC kinematics remain owned by PC Motion; its centered idle projection accepts
only the genuine captured combat Stand. Ordinary direction and gait setters
cannot leave combat, and an ordinary motion draft cannot masquerade as a Source
combat read transition. Consumed Source reads recognize the exact owner-authored
before/after word instead of accepting arbitrary target changes. Active combat
save/restore remains unsupported.

The Source producer also carries the PC word receipt and records PC/NPC word
changes in their original relative order for the same Ground/Light transaction.
It keeps one light candidate and the existing Reference generation. This common
commit path is still unverified for successful Source combat: the reached PC
idle backend stops the callback before it can finalize. Staged write and fault
rollback evidence must not be presented as a committed combat transition.

The PC worn-slot reader now uses the complete canonical native inventory
count/list, reciprocal item parents and locations, actual allocation leases and
Reference handles. In the tested world, the PC holds two inventory items and
has no worn weapon or shield; absence is verified rather than assumed. A present
PC equipment item still requires its own original Item metadata, and an authored
equipment ledger requires its own integration. NPC item capsules grant neither.

4348E0's Ghidra output confirms that when the World-owned 4B6D70 action gate is
inactive, a PC that can act is admitted just like an NPC. The adapter now applies
that actual PC resource/flag check and shared inactive gate. It still refuses
the following PC fidget-slot query until that query has its genuine common
allocation/Reference owner; the NPC's busy Attack root cannot answer for the PC.

The current Source probes verify canonical PC word readback, equipment refresh
and the next explicit PC idle boundary, with full observed fault rollback and
unchanged facing publication/undo/retry. General PC/NPC goal2 construction,
committed combat/save support, attack clips/releases/projectiles, client combat
rendering/audio and playable-rate execution remain subsequent work.

### PC fidget queries and initialized goal DATA (2026-10-30)

The selected Source attack callback now asks about the actual selected PC's
common animation slots using that PC's own live Reference handle. In the
verified guard encounter there is no matching PC slot, so both the compatible
fidget-root query (4234F0/44E830) and the main-root query (423300) return false.
A present PC payload still needs its own defining join; it is not treated as
absence. The NPC's busy Attack root is never substituted for the PC.

The callback can then initialize goal2 through the recovered 44D3B0 layout.
`OriginalActorGoalData` retains only the 29 DWORDs that the original initializer
writes in its 376-byte output. Unwritten stack words remain unknown, rather than
being silently zero-filled. The actual actor's two-word handle is copied into
that immutable DATA. A pure numeric record grants no actor or scheduler access.
The Source adapter retains it behind a private same-invocation record and
rechecks the live Reference and common slot state before use.

Initialization precedes interruption arbitration in the original executable.
The adapter uses goal2's verified priority1, header8=0 and forced1 tuple against
the genuinely empty PC slot set. Existing-slot cleanup remains an explicit
unsupported branch until its actual payload/cleanup owner is joined. Scope
closure invalidates access to the initialized record.

The local Ghidra export of 44D3B0, 44D4E0, 44D730 and all five goal2 callbacks
also recovers the next backend requirements. Registration allocates a physical
slot, copies initialized goal DATA, records five notified object identities and
schedules the native event. Goal2's five callback rows include frame timing,
frame advance/sound, combat-state checks and cleanup. These operations require
their actual common allocator, event, object-reference and presentation owners;
a successful initializer does not imply a registered or running idle animation.

Current Source276 gets through both PC queries and actual initialization, then
explicitly stops at 44D520 registration. The PC combat AID and combat/music
changes remain staged: full failed-operation rollback, facing publication,
undo/retry and clean teardown pass. Successful combat publication, fidget
registration/execution, combat save/restore, attack release/projectiles and
client combat rendering/audio are still unverified or unfinished.

### Staged PC fidget registration (2026-10-30)

Original goal2 registration now has its own `fidget` lane and private World
payload. The reached Source callback authenticates the exact initialized goal,
selected actor and live Reference before allocating a separate physical common
slot. Its five object operands are captured through the genuine runtime
Reference owner; the NPC's Attack slot and callback permission are not reused
as a PC idle allocation. The constructor record becomes unavailable for a
second successful registration.

Fresh goal notification DATA retains only the bytes that 443EB0 actually writes.
Null and Destroyed references leave parts of the ObjectID union unknown, and
all captures leave the reserved tail unknown. Nonnull references retain the
current map even for dynamic objects. The existing complete-reference capture
and the new sparse capture agree on every written byte when tested against
different prior byte images. Neither numeric DATA nor these diagnostics grant
registration or object-writer access.

44D730's initial event delay is exactly5 in the current native clock domain;
45A950 constructs that duration without the later frame-delay scaling. The
real common scheduler owns allocation, event ordering and apply/undo, while
the World joins the private fidget payload and its allocation lifetime to the
same transaction. Fresh policy globals are zero in the original executable's
virtual image. The implemented route is the active offline realtime World;
turn-event routing still requires its own owner.

The original-data guard encounter witnesses PC16086 in physical slot1, separate
from the NPC's Attack slot, with five captured notification records and one
queued idle event. It then reaches the explicit503F60 art-size boundary in
attack selection. The entire operation still rolls back: registration and PC
combat state have no successful common publication witness yet. Facing
publication/undo/retry and teardown remain verified.

Goal2 event execution is explicitly refused until its actual callbacks,
frame advance, sound and PC presentation owner are integrated. Active fidget
checkpoints are refused until they have a versioned payload. Registration
alone does not make idle animation or combat playable; attack selection,
release/projectiles, combat persistence and client combat presentation remain
unfinished.

### Attack selection and common combat publication (2026-10-30)

The Source selector now uses the executable's actual503F60 and503E50 rules.
503F60 calls502710 for Critter art, and that leaf returns0 for family2. The
protected executable bytes confirm the branch: all Critter art sizes therefore
return1. The earlier working-note inference that the five adjacent table entries
were indexed by body was incorrect. Monster art separately uses503F20's full
32-species table. This art-size query does not replace gameplay race, reach or
collision dimensions.

Animation composition preserves the original family dispatch, bit mask and
signed shift behavior, and reports whether the original range diagnostic/reset
branch was reached. The authoritative selector uses its original14/20/21
animation choices and retains the actual Source actor's body/equipment/palette.

Private Source content v3 seals13 requested roles and11 native ART suppliers.
Five execution suppliers cover Default/Bow Throw, Attack and AttackLow; both
Throw requests resolve to their original Unarmed supplier. Their native flags0,
frame rates, action frames and signed deltas remain unchanged. Meta.animated
stays false for these non-looping assets; server execution must drive their
frames. All four palettes/eight directions, PNG indices/palette/CRC, native
centers and deltas are checked against the original ART. DATA5 adds265 files,
reuses65 independently verified Bow Attack atlas files and preserves DATA4.

The close-range fixture uses a new DATA5 checkpoint produced by a fresh World
and normal PC Run with genuine save/load continuations. No old save identity
or pose is substituted. It exposed a previously hidden Ground issue: the PC's
Ground art facts still followed immutable initial art after normal movement had
changed the canonical word. Ground now reads the actual committed PC scalar
through its own fenced provider. It never reads a pending draft word. The
ordinary full AID reader remains quarantined during restore; separate tests
verify committed metadata across real restore apply/undo and draft privacy.

Current Source324 positively witnesses the common PC/NPC transaction: PC combat
word671088641, NPC attack20 word705699112, matching PC Ground facts, full
apply/undo fingerprint restoration, successful retry/publication and the
committed separate fidget slot/event. The following unsupported beginAttack
step preserves that committed state and cleans up correctly.

This is a headless common-transaction witness. Public snapshot projection still
explicitly rejects the NPC attack art because its current Source pose contract
supports only idle/walk/run. Actual beginAttack execution, goal2 callbacks,
release/projectiles/damage, active combat saves and client combat presentation
remain unfinished. Successful word/slot publication does not certify playable
combat or a successful public snapshot during attacks.

### Exact native attack body projection (2026-10-30)

The public snapshot now carries the committed Source17208 attack body through
`sourceBody`, using profile `source-npc17208-attack-body-v1`. It retains the
native AID, palette2, signed screen offset and sealed content identity. The
server derives frame count, action frame and raw source FPS from the actual
bound ART supplier. Ordinary unarmed idle/walk/run still uses `sourcePose`;
weapon-dependent body clips use exact server frames. The existing Source17102
healer profile retains its separate actor/word contract.

The client validates the imported Gnome/Male/Villager actor and prepares the
selected original clip using its real Sprite/Scene/AssetLoader. Weapon changes
between Default and Bow select distinct clips even when animation numbers
match. Default/Bow Throw and Bow Run preserve their sealed supplier aliases.
The native word and imported visual are not rewritten to represent those
aliases. Preparation checks all eight directions, frame count, action frame
and source FPS; cached frame changes and prepared switches use no asset
providers. Allocation, epoch, selector and teardown checks close asynchronous
loads. Non-looping native clips keep their original metadata, and the client
never advances these body frames on its own clock, including while paused.

Genuine Source326 verifies a successful public Bow Attack20 snapshot after the
common combat apply/undo/retry/publication sequence. The observed word705699112
resolves to `Critter/Gnome/Male/Villager/None/Bow/Attack`, with8 frames, action
frame6 and10 FPS. The committed PC/fidget state survives the following refused
beginAttack operation. Thirteen focused cases separately exercise both body
profiles with real Sprite/Pixi and owned atlases: all13 supported attack roles,
every frame/direction, palette2, hot weapon switches, aliases, delayed latest
packets, pause, epoch/teardown, malformed metadata and allocation retirement.

This establishes the public projection and bounded renderer behavior. It does
not establish retail pixels/GPU parity or playable combat. Actual beginAttack
execution, PC combat appearance, goal2 execution, projectiles/damage and active
combat checkpoint payloads remain unfinished.

### Original attack-start callback integration (2026-10-30)

The genuine Native goal19 dispatcher now enters the existing432700 kernel.
Its start path reads the actual frame48 animation operand, Source status and
weapon/cost data, the World action-accounting mode, bound original ART metadata,
current effective speed and saved native RNG. It stages the AID, common timing
and flags through the current transaction. Native42EE90 preserves CF8 and writes
CFC; weapon speed adjusts that result afterward. Voice lookup precedes the
original authoritative muted-playback branch. Unsupported turn accounting,
spatial NoBlock clearing and nonempty item spell execution remain explicit.

Fresh protected-PE Ghidra exports identify4CBD40 as equipped-item spell
notification, rather than AI notification or an ordinary SCR event. The port
assigns the shared source pair once, then visits every worn slot1000..1008 with
mask0x400000. Each4CB830 item callee owns its source-pair clearing. With no worn
items, the original pair remains set. The pair belongs to the actual World and
participates in common transaction rollback; its writer is confined to the
actual beginAttack callback. The initial Source backend implements the verified
first-spell10000 return and refuses reached nonempty spell operations.

Source327 reaches4377C0 weapon eye candy after the supported start operations
and item notification. The unsupported effect operation rolls back the attempted
start, including the native candidate, RNG, canonical art/physical state and
shared globals. Prior PC/NPC common combat publication, separate fidget
registration and public Bow Attack snapshot remain valid. This is a reached
operation/rollback witness; beginAttack has no successful complete publication
yet, and combat remains unplayable under this Native path. Eighteen focused
numeric/provider cases cover the animation kernel and exact notification order,
source clearing, fault behavior and asynchronous refusals.

The next owner is the original WeaponEyeCandy catalog and4377C0/4CCF70 path.
Fresh initialization instructions configure start row1, five fields, MES step10
and initial capacity750. The loaded count follows the contiguous first-field
rows1,11,21,..., rather than the name rows0,10,20,... . The requested runtime ID
is `(basicPrototype - 6029) * 5 + component`. Empty present rows initialize ART−1
and flags0 and take the native no-effect return; absent records retain their
separate default initialization. Runtime content must authenticate this catalog
and its loaded prefix before treating a weapon effect as empty. Populated
records require their actual ART/sound/effect owner. Source assets and catalog
content remain private.

### Authenticated weapon effects and completed attack start (2026-10-30)

WeaponEyeCandy now has a separate shared content owner loaded only during the
actual content-capture window. It validates the canonical constructed loader,
matching declaration JSON/bytes and original MES hash. Server/World readers
require the actual Source callback and actor pair before Native execution can
consume that owner. The catalog's identity joins the world content identity;
Source attack declaration version2 explicitly selects it. Version1 declarations
retain the previous path. Teardown revokes the content owner.

The index preserves the native row1/five-fields/step10 loaded prefix, present
empty versus absent fields, and unaddressed records.750 is the initial native
capacity, not a hard table limit. The bounded reader allows512 groups. The
initial4377C0 null-context runtime supports the verified no-ART empty/default
branch, with original source type, actual worn weapon, basic-prototype index,
current AID and rotation order. The authoritative headless World has no active
legacy effect-target filter. Populated effects and secondary impact effects
require their complete presentation owner and remain explicit unsupported
operations; an ordinary weapon is never assumed to have no effect.

The installed oracle's28182-byte table has150 groups/750 entries and differs
from the older unpacked ZIP in five parsed entries. DATA6 uses the installed
arcanum2.dat supplier with directory/packed/raw provenance, preserving that
comparison. It adds the source MES and content declaration and upgrades the
Source actor declaration. All28052 DATA5 files remain unchanged; DATA6 has28054
files. A fresh World and14 normal native-PC Run/save/load scenes produce a new
checkpoint at the guard under the new content identity. No earlier save identity
or pose is adopted.

Genuine Source361 completes432700 through the authenticated empty weapon effect:
serialized weapon prototype6117 becomes basic6097, effect340/MES row681. The
actual Source state yields70ms common frame timing and preserves native flags81.
The complete apply/undo fingerprint restores, retry publishes successfully, and
the public Bow Attack body stays exact. Prior PC/NPC combat words, Ground facts
and fidget registration remain valid. The following unsupported event is the
PC's separate goal2 fidget callback, not a weapon-effect refusal.

This is a completed attack-start witness, not completed combat. Attack updates,
release/projectiles/damage, PC fidget execution/appearance, populated weapon and
item-spell effects, combat saves and retail GPU/audio/playable-rate acceptance
remain unfinished. Focused coverage includes owned catalog prefix/default/hash,
loader/lifetime, and null-context weapon-effect provider ordering tests.

### Live attack-frame updates (2026-10-30)

Source Native432990 now calls the existing verified update kernel through its
actual goal19 row1 callback, private planning capture and sealed attack ART.
Ordinary43F7F0 advancement uses the byte-backed next-frame delta and private raw
current-AID/invalidation producer. It preserves canonical word, Ground, offset,
light and public body ordering in the common transaction. The final-frame
502700 port remains an ART type query, not an animation reset.

Source364 witnesses frames1,2,3 with AIDs705715496,705731880,705748264. The first
update applies, restores the observed World/Script/RNG/Native/Ground/light/
Reference/pool/physical/canonical/common fingerprints on undo, then retries and
publishes. All three public bodies and Ground entries match actual Native state.
The reached motion deltas are genuinely zero; the backend reads each captured
delta and does not substitute zero for other frames or clips.

Prior facing, combat entry, complete attack start and the player's first idle
event still pass. The NPC interval remains70ms; the PC Stand interval remains
200ms. The actual queue then reaches the player's later frame update, whose own
canonical/physical/Ground/presentation owner remains unsupported. It is not
skipped to advance the NPC toward release.

The update kernel's narrowed host includes only its reached update/repeat/timing
operations. Dirty bit80 timing uses the existing Source timing and weapon-speed
providers. The repeat-window ammo/admission operations remain explicit gaps in
the live adapter. Native005040D0 reads the ART weapon selector (low four bits),
not503E20 animation bits6..10. This actor has animation20 and weapon8: its Bow
repeat window is at actionFrame6, which the current scene has not reached. Release, projectiles,
damage, full PC idle/sound/cleanup, combat saves and client GPU/audio/playable-rate
acceptance remain unfinished.

Production 158 exposed a test-project import mistake: the new owner fixture
pulled ScriptApi implementation types into the deliberately looser fixture
compiler project. It now imports the generated engine declarations, matching
the other integration fixtures. Runtime code is unchanged. All nine owner
cases are rerun at test cut 1055; production 159 checks the final TS7 projects.

### Live release context and ammunition bridge (2026-10-30)

Source369 now reaches the real goal19 row8 (`42A630`), authenticates its
current opaque release scope, initializes `4B2210` from the selected Source
actor/weapon/target, applies the caller's hit location and flags `0x50000`, and
enters `4B3170`. The initializer accepts only previously unwritten cells;
uninitialized difficulty/location are not invented as zero.

The native weapon selector `465D80` distinguishes null/unarmed, nonweapon,
throwing, Bow, Melee and technological Firearms branches, preserving field order
and signed NEG overflow. Ammunition type comes from native field `0x7D`.
The live selected Bow resolves skill0 and ranged flags `0x50200` after the
release wrapper. Its actual target LOCATION and all initialized damage cells
match the original constructor.

The private Server planning capsule now retains its actual ammunition owner.
Release calls the existing native ammunition service in the same draft; no
replacement quantity counter or allegiance guess is used. An invocation is
optional only for native paths that never reach mutation hooks; those hooks
still require their actual Script invocation. Source369 witnesses a successful
NPC ammunition call with all quantities unchanged. This is the native exempt
NPC path, not proof of follower/player ammunition debit.

`4F0BF0` release sound selectors2/3 are implemented from the captured item
`SOUND_EFFECT` field, including zero refusal and signed addition. The selected
Bow resolves4060 even though the authoritative server's playback device is
muted. Sound lookup is not skipped. Native `461700` preserves its early return
for non-technological complexity and signed multiply/divide behavior, including
integer zero rather than JavaScript negative zero.

The live scene preserves player Stand frame1, NPC attack frames1–6, facing,
combat entry and common scheduling. The later unsupported `461620` Source
aptitude/interference query rolls back the release's saved RNG and other pending
work; ammunition, canonical words, physical state and scheduler remain intact.
Structured diagnostics retain the local initialized combat context without
turning it into a Source or mutation capability.

Effective Source aptitude, hit/Dodge/Fate resolution, projectile creation and
impact/damage still need their complete operation owners. This witness verifies
the release prefix, not a completed shot or playable ranged combat. Existing
numeric resolution and ammunition tests remain distinct from live coverage.

### Live Source aptitude and interference (2026-10-30)

Source371 advances the release through `461620` and reaches the next genuine
`4C7160` attack-skill operation. Both actual combatants resolve aptitude 0 from
their captured Source arrays, ordered effects and sector metadata; zero is not
supplied as a fallback. The failed later skill operation still rolls back saved
RNG and pending release work, retaining PC Stand frame 1, NPC frames 1–6 and the
previous ammunition/sound/context witnesses.

The Resource owner authenticates each actor, Source profile, allocation,
prototype, current transaction and controlled-PC progression before returning
immutable aptitude terms. Native missing/null sparse-array slots use the verified
zero-fill rule; unavailable or malformed Source data still faults. The selected
background 0/initial effect profiles are supported. Created characters and a
nonzero technology ledger require their Source stat writer and remain explicit
gaps; authored-world `AuthorityMagicTech` is not used to stand in for retail
Source state.

The arithmetic follows effective technology 23, effective magick 22, current
LOCATION/sector adjustment, effect 16 and the final −100..100 bounds. Points 22/23
fold their own effects and clamp to 0..210. Those bounds are checked against
literal protected-PE table cells. Loaded-sector adjustment comes from the same
raw SEC metadata already captured by the terrain loader, without new asset reads
or content-identity changes. Native LOCATION must be converted to runtime
`[high, low]` before the terrain query; the original-data scene caught and
verified the correction of an initially reversed adapter.

Item/target interference preserves native actor/target query order even when
item complexity is zero, along with the signed multiplication/division branches
for technological and magickal items. Missing coverage, forged owners, foreign
actors/drafts, Source drift and absent sector metadata cannot become neutral
aptitude. Focused tests cover nonzero adjustments, nonsymmetric coordinates,
effect/clamp/truncation cases, immutable terms and poisoned-draft RNG rollback.

This remains the release prefix: attack/Dodge/Fate resolution, real projectile
creation/impact and damage still require their operation owners. Full ranged
combat, active combat saves, GPU rendering and audio acceptance remain open.

### Native combat skill path and Source ranks (2026-10-30)

Source372 now enters `4C7160`, reads actual NPC Bow chance/training, repeats
both queries in `4C8430`, and advances through weapon accuracy/minimum Strength
and the target status checks. The actual guard has packed Bow2, effective skill
level8, training0 and base chance65. This is the base chance before armor,
range, lighting and other difficulty modifiers; it is not a witnessed hit.
The next explicit Source gap is `43D880` target armor class. No skill outcome is
substituted to get beyond that operation.

`OriginalSourceCombatSkill` implements the combat rows0..3: packed rank bits,
ordered basic-skill effects, governing-DX limits, the intelligence20 bonus and
the Bow/Dodge/Melee/Throwing chance formulas. Forced Melee uses native effective
level and character-level training thresholds rather than its packed tier.
The read-only Resource API authenticates the actual NPC, current draft,
Source/profile/allocation and independently pinned initial DX/IN projections.
Missing projection cannot acquire the role later. PC ranks and training still
require their genuine progression/campaign owners; a retained PRO does not
stand in for mutable player training.

`OriginalCombatSkill` contains the ordered combat `4C7160/8430/81A0/82E0`
kernels. Ports preserve repeated chance/training reads before both RNG draws;
weapon accuracy and Strength; target unconsciousness, animation and combat
state; aimed/backstab armor terms; range, perception and obstruction; lighting,
vision and injuries; critical success/failure, master-Melee suppression and
late Dodge status checks. It preserves the original double addition of the
initial difficulty, signed32 arithmetic and IDIV faults. An ordinary failed
roll remains a processed result and retains its draws. An unsupported owner
faults the real transaction instead. The initialized Dodge context retains its
unwritten hit-location cell until a reached branch actually requires it.

The Source adapter currently supplies the genuine NPC rank/effect/stat recipe,
training, processing mode, weapon accuracy/minimum-Strength and resource/status
reads. Target armor class, later range/light/critical providers and PC Dodge
remain explicit integration gaps. Their pure control paths are tested but
have no retail gameplay acceptance yet. The live failure still restores RNG,
Ground/Light/AID and scheduler fingerprints, retaining PC Stand1 and NPC attack
frames1..6; no full release, projectile, hit or damage is claimed.

Verification adds twelve meaningful cases (183 total with the prior171),
covering original chance and training boundaries, actual503E20 animation bits,
modifier ordering, independent draws, minimum critical failure, native faults,
missing Source roles and late Source-stat drift after an earlier real RNG
operation. Targeted Ghidra exports cover24 functions and3600 PE-matched
instructions; literal skill tables and the bounded race-maximum window are
retained separately. Native extraction establishes code semantics rather than
playability. Full ranged combat and active combat saves remain subsequent work.

### Authoritative Source PC armor class (2026-10-30)

Source373 now completes native `43D880` for the actual defending PC. It reads
base AC0, current effective Dexterity8 and all nine worn slots, preserving the
actual two-item inventory. Starting clothing is carried, not worn. The outer
base/effect result0 plus the independently derived stat10 adjustment−2 clamps
to armor class0. This zero is computed from genuine owners rather than supplied
as a default. The next explicit combat-skill gap is tile distance.

`OriginalArmorClass` preserves the native worn-slot order1000..1008, ignores
non-Armor contributions, and applies `465BA0` ordinary and adjusted magic AC.
It folds stat10 effects over base-plus-armor before adding the independently
folded/clamped effective stat10. The original can therefore apply a stat10
effect in two distinct folds; these must not be collapsed into one. Item magic
scaling follows `461590/4614A0`, including repeated complexity reads, aptitude
midpoint/clamps, technological subtraction, signed overflow and native IDIV
faults. Even a zero magic scalar queries aptitude for a nonzero-complexity item.

The new Source PC reader joins genuine Resource, progression, inventory,
registry and allocation owners in the same draft. Base AC and raw Dexterity
must have matched Source projections at initial capture; a missing projection
cannot gain the role later. Current canonical Dexterity purchases supply the
live adjustment while the raw prototype remains unchanged. Created characters
still require their native Source stat writer. Inventory indices, reciprocal
ownership, current worn locations and allocation lifetimes are checked against
the defining owner's private ledger. Reached Armor scalars remain inside an
independent DATA fence across later suppliers. Faults poison earlier pending
RNG and preserve the transaction's saved state.

198 focused cases include the prior183 plus armor arithmetic and genuine Source
server coverage: worn versus carried items, magic scaling, canonical Dexterity
purchases, forged/foreign roles, missing initial projections and late Armor
scalar drift. Seven targeted native functions have769 independently PE-matched
instructions; literal stat10/DX limits are retained alongside the extraction.
The live scene preserves PC Stand1, NPC attack1..6, current AID/Ground/Light,
common scheduler and RNG rollback. Range, perception, ray/light integration,
remaining critical providers, PC Dodge and actual projectiles/damage remain
open. This is not full ranged-combat or rendering/audio acceptance.

### Distance, range and Perception in the Source attack release

Runtime969 connects the reached `4C8430` distance/range/Perception/ray sequence
through the existing authoritative Source invocation. `4B96F0` measures unsigned
LOCATION-word Chebyshev distance; the runtime axis transposition does not change
that value. It must not subtract signed32 coordinates or use Manhattan distance.

The small `OriginalWeaponRange` kernel preserves `465E30` field order: weapon
type, magic range, the `461590` item/wielder aptitude adjustment, then base range
with signed32 addition. Native's repeated complexity reads and the real loaded
sector aptitude recipe are retained. Nonweapons return1 without querying item
range fields. The separate `4622A0` arithmetic kernel preserves Strength*50,
the expert/master half-range addition, effective-weight tenths and signed
truncation. Its Source effective-weight provider is still required before the
throwing path can run; arithmetic coverage is not thrown-weapon playability.

The Resource owner exposes a read-only initial Source NPC Perception query.
It captures the actual PE projection at admission, folds original stat5 effects
in order and applies the native1..20 table limits; the racial maximum overrides
in `4B0FD0` do not affect stat5. Missing initial PE cannot be installed later to
widen the owner's role. Private actor/map/Resource identities, the genuine
transaction, Source catalog/allocation and independently captured DATA close
before returning a value. A failed read poisons the transaction even when its
caller catches the error, preserving earlier RNG rollback.

The skill ray uses the existing genuine Native ray owner and its current Ground
image. It returns both the actual blocker identity and numeric cost. It does
not replace a missing geometry query with an unobstructed result. Item hit
adjustment also reuses the verified `461590` arithmetic and Source aptitude.

Retained Source374 (`local-data/test-results/2026-10-30-native-close374.json`)
witnesses the selected guard at distance1, bow range10, effective PE13 and ray
cost0 with no blocker. The previous Bow level8/training0/chance65, PC armor0,
ammo/sound prefix, PC Stand1 and NPC attack1..6 remain intact. Full fingerprint
undo/retry, clean teardown and stable Source inputs pass within the original
memory/time caps. The release now stops explicitly at `4C8430 target light`;
no skill roll, damage or ammunition debit is claimed.

205 focused cases pass, including unsigned coordinates across the signed-word
boundary, ordinary/magic/technology range, throwing arithmetic, all admitted
Source NPC PE profiles, clamping, foreign/proxy roles and late Source drift.
TS7 engine types pass. The native range/stat/lighting extraction contains798
independently PE-matched instructions in8 selected bodies; the original minimum
and racial maximum bodies and literal PE bounds are retained as supporting
primary evidence. Build/product receipts record their own complete input sets.

Next is the actual target-light getter: `4DCE10` conditionally refreshes cached
object lighting through `442520` and decodes current packed field145. The
location-only `4D9240` path queries `4D89E0`. Those values require their actual
lighting/cache owners; presentation colors or assumed daylight are insufficient.
Vision, weapon HP/critical providers, current PC Dodge training, Fate and real
projectile impact/damage remain subsequent integration work.

### Server-owned point illumination

Runtime975 implements the RGB24 direct-point path needed by ordinary critters.
The new server query uses the actual Source Native/World/Input pair, its current
PC pose and offsets, the Editor's captured native geometry, and the actual
Server's source terrain catalog. The whole sampling rectangle must lie in
supplied SEC coverage; an unloaded region is not treated as empty lighting.

`OriginalPointLighting` reproduces `4D89E0`'s tile-center offsets and1536x1024
query, the distinct `4B98B0` signed shift/truncation behavior and `4B9130` clipping.
`4D02E0` prepends its ascending sector iteration, so the sampler visits descending
native y/x, transposing runtime axes once. Each sector's private linked-list
order is preserved. Light placement uses `4DE290` frame hotspots and signed32
screen guards. Off nodes and out-of-frame points are skipped in the native order.

The verified ART content now retains a read-only source-palette pixel sampler.
It does not read GPU pixels or expose mutable palette/index storage. `502E50`
selects the current frame's palette pixel; `5030B0` identifies its RGB color key
from palette entry0. A nonzero index duplicating that color is also transparent.
Tint multiplication truncates each channel before the ordered bright addition
or Dark subtraction, with saturation after every light. Ambient colors, current
node colors, frames and lists come from the genuine world light owner. A stale
ambient-follow palette requires its refresh transaction rather than a substitute
color. Reads leave light state unchanged and enlist a world/epoch read fence.

The retained Source376 scene reads `0xFFFFF6` at the actual PC target. Distance1,
bow range10, Perception13, clear ray, PC armor0 and the original skill/ammo/sound
prefix remain intact, along with PC Stand1 and NPC attack1..6, complete fingerprint
rollback/retry and clean teardown. The previous Source375 attempt stopped during
module loading: new imports exposed a cycle, fixed by extending the established
import groups. Its failure remains recorded. Source376 passes at the existing
512MiB heap and90-second cap without source or data drift.

The point-color result is deliberately not consumed as a completed attack-light
verdict yet. The next explicit boundary is `4DCE10 canonical object-color cache
transaction`. Native `442520` must publish color145 and the matching render147
cache flags through the real authoritative transaction, including save/restore
and invalidation behavior. Wall buffered lighting, original display-format/Wine
pixel parity and grayscale-table rounding are separate work; the managed sampler
uses the engine's canonical RGB24 color representation.

251 focused cases pass, including the prior205, existing source-light content and
lifecycle cases, original palette/key sampling, real Manager-bound point queries,
ordered Dark saturation and failed-query handling. Current TS7 and full-build
receipts retain their own inputs. Sixteen native bodies have3831 independently
PE-matched instructions. The extracted grayscale-table builder also retains its
literal76.5/150.45/28.05 channel weights for the following cache/brightness work.
Attack rolls, PC Dodge, criticals, projectiles and damage remain incomplete.

### Canonical object color and RGB24 brightness (2026-10-30)

`AuthorityRenderState` owns native color145 and render147 together. Unknown
color is `null`, distinct from admitted black. Light and Source transactions
stage the pair in one participant; word-only changes retain the last color.
The direct-point part of `442520` preserves alpha initialization/cache masks,
transparent blend gates, outdoor-ambient comparison and the original blue/green
tint branch order. `4DCE10` checks its valid bit before calling refresh. A valid
bit without an admitted color fails explicitly. Wall/Portal surfaces and the
alpha/fade owner remain unsupported in the selected Source adapter.

The original `52C9B0` table builder and `58AF74` conversion instructions were
copied byte-for-byte from the protected executable into a private numeric PE
probe and executed under Wine. Only heap allocation was replaced with a
controlled Win32 allocation thunk. All 768 red/green/blue entries, at maxima255,
agree at x87 precision53 and64 and with the engine's per-channel
`trunc(channel / 255 * weight)` calculation. Weights are 76.5/150.45/28.05.
White therefore sums to 254; `0xFFFFF6` sums to 253. This verifies the canonical
RGB24 arithmetic, not the original game's startup FPU setting, other display
formats, a running game scene or GPU output. Private evidence is under
`local-data/research/2026-10-30-color-cache/` and
`local-tmp/scratch/color-cache-root-2026-10-30/`.

Headless authority has an explicit cache policy independent of any client's
viewport: emitter/list/ambient changes invalidate all admitted color caches;
physical target relocation or offset change invalidates its own cache. Idle
animated Light frames participate, and pause preserves their phase. This
conservative invalidation is a server design policy, not claimed reproduction
of the original renderer's viewport/rectangle invalidation schedule.

Private object-light checkpoint schema3 stores the internal light-storage
version separately and includes the exact owner/color roster. Canonical render
snapshots use schema2. Restoration rejects omitted/duplicate colors and earlier
schemas. Original fixture checkpoints remain immutable; any test-only metadata
migration must be separately recorded and cannot grant missing color data.

Color reads enlist both the light-world epoch and the canonical render revision,
including cache hits. A changed value, expired allocation or canonical ABA
before commit rejects the transaction. The original-data probe reached
`0xFFFFF6` / brightness253 and rolled its staged pair back at the explicit
inverted-vision boundary. Full attacks, hit rolls, damage and ammunition debit
remain unaccepted. Full-scene verification uses a120-second time ceiling after
profiling normal roster-validation/GC cost; heap512MiB, semispace8MiB and
DATA8GiB stay unchanged. Focused tests retain their60-second / DATA1GiB limits.

### Original vision and critical effect reads (2026-11-02)

`originalCritterHasInvertedVision` follows45FB90 and its4C2690 background
getter. Null/noncritter handles return false. PCs read field101; NPC background
is zero by the original control flow. Background78 short-circuits before the
current CRITTER_FLAGS2.DarkSight800 test. The nested background getter retains
its own TYPE read. Source PC background uses the actual component and Raw
Planning fences; a missing value never becomes a prototype/default substitute.

Source critical success/failure now obtains Special3/5 through the genuine
`AuthorityResources` binding and its captured ordered Source effect/cause
roster. The existing4EA6C0 arithmetic preserves operation-family accumulation,
signed wrap/division and bounds.4EAB00/60 pass literal param6=0, including innate
causes.603AD8 identifies the original Special table; it is not a global filter
boolean. The read exposes immutable data and rejects foreign/recycled/retired
owners and unsupported created-PC effect profiles. It creates no effect or
resource mutation and does not imply a general dynamic-effect writer.

The actual Source80/69 actor supplies a +5 Special3 change. Its base critical
threshold3 becomes8, with real skill RNG draws5 and81: the basic attack skill
returns nativeReturn1/flags1 (hit, no critical). The caller maps skill HIT1 to
combat-context HIT2, producing context50202. The later PC Dodge read explicitly
requires the current campaign/progression rank and training owners. That fault
restores the original full fingerprint, including RNG, scheduler, physical
state and staged PC color. No full attack, ammunition debit, projectile or
damage result is accepted by this witness.

Five existing Ghidra bodies (45FB90,4C2690,4EAB00,4EAB60,4EA6C0) were checked
independently against the protected executable:296 instruction bytestrings
match. Private primary proof is
`local-tmp/scratch/vision-root-2026-11-02/primary999.json`; current scene386
receipts live in `local-data/test-results/2026-11-02-native-close386*.json`.

### Current Source PC Dodge skill integration — 2026-11-02

The primary NPC attack path gained successful Dodge handling on 2026-11-18.
A successful roll clears the hit and critical bits before the usual Fate and
release logic. A critical Dodge reads the actual defender's current training
through the same skill owner used for the Dodge roll. The player receives a
private status message after the release commits.

The opt-in `authority-primary-npc-dodge-runtime.test.cts` replay uses the
original archer and bow. The player buys two Dodge ranks, then dodges a seeded
shot. The test checks the ammunition debit, the missed arrow, unchanged
health and fatigue, zero feedback on rollback, and one message on commit.

The Source release path now reads the controlled Human/effect64 PC's current
Dodge rank, effective level and training. It reuses the private PC skill scope
already owned by `AuthorityOriginalSpellWorld`; the legacy
`AuthorityOriginalSpellHealModifiers` class now also exposes this read-only
skill operation. It does not create a second campaign or progression ledger.

Campaign state supplies the packed word and current training bits. When skill
advancement is enabled, its low six bits must match the genuine progression
ledger. Without that optional ledger, the captured campaign baseline remains
the admitted initial rank; an unrelated point callback cannot manufacture
current purchased ranks. The actual Social/Source provider supplies current
Dexterity and Intelligence, including progression purchases. Native governing
stat caps and the Intelligence>=20 bonus remain in effect. Callback closure,
resource revision, allocation lease, actual engine/draft and exact owner
bindings are checked before returning immutable facts. Staged training is
visible within the same draft and rolls back with its campaign participant.

`4C62E0` applies difficulty only to the actual legacy local-player handle:
easy adds a truncated half, hard subtracts a truncated quarter, then the Dodge
ceiling/floor applies. `40DA50` and `40D9F0` use the same `5D1158/5C` handle.
The current authoritative headless Source World explicitly keeps that handle
null, so owning the controlled PC does not grant local difficulty scaling.
The arithmetic helper retains the local-player branch for a future genuinely
bound caller. This does not establish multiplayer difficulty policy.

Current Source scene389 completes both basic skill calls. The NPC's draws5/81
still produce hit/no critical. The untrained PC has rank0, level0, training0
and chance0; draws69/52 produce nativeReturn1/flags0. Its genuine empty effect64
Special5 fold preserves threshold14. The combat context remains50202 and then
reaches the explicit `Fate` boundary. RNG, scheduler, poses and canonical PC
color restore after the failed release. No complete attack or damage is
claimed; successful Dodge presentation and critical-Dodge followups remain
separate operations.

104 current focused cases cover skill arithmetic, canonical purchases,
Dexterity admission, staged training/undo, callback drift, foreign/retired
owners, existing healing, campaign ranks and Source attack boundaries. The
broader472-case receipt from the previous milestone remains historical.
Private current receipts are
`local-data/test-results/2026-11-02-dodge-focused1012.json` and
`local-data/test-results/2026-11-02-native-close389*.json`.

Six Ghidra bodies were independently matched to the protected executable,
340 instructions in total: `4C5EB0`, `4C60C0`, `4C62E0`, `40DA50`, `40D9F0`
and `4F5270`. Primary proof is
`local-tmp/scratch/dodge-root-2026-11-02/primary1012.json`. The next Fate helper
tests fieldFE against mask table5BC48C, clears a matched bit and calls an
optional notification; its active state/transactional writer is not added
by this Dodge milestone. Existing checkpoint64, rules90 and protocol23 remain
unchanged because this change adds no persistent or wire cells.

### Authoritative Fate reservation and consumption — 2026-11-02

`OriginalFate.ts` implements the post-authority portions of `4F5090`, `4F50C0`,
`4F51B0` and `4F5270`. The literal table at5BC48C has the reviewed entries
`0,1,2,4,8,16,32,64,128,256,512,1024`; choice0 is an immediate operation,
choice2 forces the attacker's critical hit and choice3 opposes an attack on
the defending PC. Unknown indices are rejected before reading beyond this
table. Legacy multiplayer packet routing remains outside these helpers.

Selection reserves one raw Fate point before setting the chosen flag.
Selecting an already selected effect returns0 without charging again.
Cancellation clears the flag and refunds one point, with the existing native
stat20 ceiling of100. Consumption clears only its matching flag and does not
change the bank. Consumption/immediate effects notify the optional603D48
callback after their effect; cancellation does not call that callback. The
headless Source backend explicitly registers no legacy UI callback.

The existing World-owned PC scope now owns the mutable flag word, initialized
from the genuine Source PC_FLAGS_FATE cell. The canonical progression ledger
owns reservation/refund events alongside original FP rewards. Flags, point
changes and permitted effects share the same ScriptDraft; apply/undo,
publication, stale candidates, actual allocation and callback reentry are
checked. Separate worlds cannot obtain each other's flags or bank through a
copied owner or numeric character identity. `AuthorityOriginalSpellWorld`
exposes internal authoritative selection/cancellation and read ports; Native
consumption additionally requires the actual paired release callback and
active planning scope.

This is a backend integration. Client selector commands/UI, noncombat Fate
trigger consumers and the complete choice0 healing/resurrection/poison path
remain subsequent work. Choice0 faults atomically if it reaches the missing
Source operations. Selected flags are not yet a checkpoint field: Source
checkpoint creation/restore refuses selected effects or outstanding Fate
receipts rather than losing a reserved effect. Once no selected flags remain,
the canonical point history can be replayed by the current ledger. New
`original-fate-reserve` and `original-fate-refund` history events distinguish
these operations from earned FP rewards; consumption appends no debit event.
The outer checkpoint64, rules90 and protocol23 remain unchanged; no client
command, new serialized flag field or automatic save migration is added here.

Source scene390 retains the original unselected baseline: choice3 returns0
from flag0, bank0 stays0, and attack resolution reaches `ranged release`.
Scene391 is a separately labeled owned scenario using the real progression
grant and World selection APIs: two earned-event grants reserve choices2/3,
producing flags6 and bank0 before combat. The genuine Native defender consume
returns1, changes staged flags6 to2, preserves bank0 and produces context50204.
It reaches the explicit `critical miss` boundary. This is not a retail-script
award witness. Both scenes restore full pose, scheduler, RNG, canonical color,
progression and Fate state after the later fault; neither accepts a complete
attack or damage result. Existing NPC/PC skill draws remain5/81/69/52.

157 current focused cases cover the native kernel and real Source scope,
same-draft grants/reservations/refunds/consumption, publication/undo, bank100
saturation, private history replay into a fresh ledger, callback reentry and
foreign/retired owners, plus the affected combat/campaign/progression suites.
Private receipts are `local-data/test-results/2026-11-02-fate-focused1020.json`
and `local-data/test-results/2026-11-02-native-close390*.json` / `391*.json`.
Five pinned Ghidra bodies and the mask window were independently matched to
the protected executable:242 instructions. Primary proof is
`local-tmp/scratch/fate-root-2026-11-02/primary1021.json`. No full automatic
analysis, automatic call traversal or relaxed memory limit was used.

Next, connect `processOriginalRangedRelease` (`4B39B0`) to genuine projectile
allocation, references, lifetime, impact/damage and ammunition owners. The
positive Fate branch also needs the original critical-miss owner (`4B6410`).

Current acceptance uses scene394 for the unchanged baseline and scene393 for
the armed owned scenario, both at the final restore-guard code cut. Scene393
also verifies rejected Save and Load before binding the Native attack pair,
preserved flags6/bank0/reservation history and an unchanged checkpoint file,
then the positive consume/critical-miss rollback. Source392 exposed a real
gap: Save rejected armed effects but Load succeeded. The private Source owner
now rejects restore binding while selected flags or Fate receipts remain;
ordinary registry registration remains allowed. Earlier390/391 and the first
production154 build are historical. Current focused receipt is
`local-data/test-results/2026-11-02-fate-focused1022.json`; current production
acceptance is the subsequent build155.

## Projectile lifecycle and Source release preallocation (2026-11-02)

`OriginalProjectileLifecycle.ts` now implements the native call ordering of
`435870` startup and `4B2690` retirement behind explicit owner ports. These
kernels do not mint objects, native references, Source membership or goal
slots. Startup first interrupts the actual projectile at priority 4, initializes
goal 36, selects its trajectory ART, preserves the otherwise unused source AID
rotation read, writes the target/source/location operands, reads the optional
weapon MES value, and submits the actual frame to table `5A1908`. Unwritten
native frame words stay with the real initializer. Failed submission retains
earlier staged writes for the surrounding transaction to undo.

Retirement preserves the distinct dropped-weapon and boomerang paths. A dropped
weapon moves to the projectile location with zero screen offsets and clears
Off before projectile destruction. A boomerang marks its existing projectile
as returning and requests redirection of its existing compatible goal 36.
Failed redirection rereads the live network gate and projectile flags before
cleanup. Return completion clears only the actor's weapon-away bit, destroys
the projectile, and sends the return notification before impact notification.
Impact fields are read after those callbacks, including the later loudness
read. No second projectile or ammunition refund is fabricated.

The actual Source Native release now calls `4B39B0` through the narrower
`OriginalRangedReleaseHost`, with explicit impact dispatch. World owns the
immutable modern-server policy that the original peer packet runtime is
inactive. Its `4A2BA0` net/thread gate is separate from `410060` window processing
mode. Every read still requires the genuine World/Native/current planning
capture/draft tuple. The original default Scenery constructor yields
`0x40000000`; it is not a substitute for an unavailable weapon field.

Current original-data scene395 witnesses these reached operations in order:
Weapon type 5, missile AID `0x40000000`, weapon flags 14, actual actor location,
allowed ranged gate, current actor AID 705797416, rotation 3, Bow training 0,
then allocation of basic prototype 5028 at native location
`{low:90220,high:84131}`. The complete Source path faults explicitly at
`ranged release projectile birth5028`. It returns neither a fake projectile ID
nor a normal allocation refusal. Ammunition, poses, RNG, canonical color and
scheduler state roll back. Foreign World/capture calls fail before a foreign
supplier can execute. Scene396 repeats the armed Fate case on the current
runtime: the critical-miss branch precedes ranged dispatch, selected Save/Load
rejection still holds, and staged Fate consumption rolls back with the attack.

190 current named cases pass in fresh bounded processes, including 16 lifecycle
cases and 17 ranged release/impact/step cases. TS7 engine types205 passes. Ten
explicit Ghidra roots (634 instructions) and the `5B57FC` fanout window were
independently byte-matched to the protected executable; fanout offsets are
exactly 0 and 10. Private proof is
`local-tmp/scratch/projectile-lifecycle-root-2026-11-02/primary1029.json`;
current focused and scene receipts are
`local-data/test-results/2026-11-02-projectile-focused1030.json` and
`local-data/test-results/2026-11-02-native-close395*.json` / `396*.json`.

The Source projectile birth owner, registry/reference/spatial registration,
goal 36 scheduler lane, replicated flight, retirement adapter, impact damage
and active-flight saves remain unfinished. The existing private projectile
asset package remains assets-only. Startup's original x87 trajectory geometry
is an explicit required host port; no floating-point parity is claimed here.
The lifecycle port tests are not evidence of a committed Source projectile or
playable ranged combat. Outer checkpoint 64, rules 90 and protocol 23 remain
unchanged because this tranche adds no serialized projectile state or client
command. The next integration is genuine prototype 5028 allocation (serialized
prototype 5048) through a defining projectile owner and the common transaction.

Production156 exposed the TS7 `.cts` generic-arrow ambiguity in the new test
fixture. Its generic parameter now has the required trailing comma. Runtime
code is unchanged; the 16 lifecycle cases are rerun at test cut 1033 before
production157. The failed build remains a diagnostic receipt.

## Byte-backed projectile definition and real staged births (2026-11-02)

`OriginalProjectileBirthContent.ts` captures an explicit optional
`rules/OriginalProjectileBirths.json` descriptor. It independently parses the
complete PRO, compares its complete facts and runtime projection, resolves the
Scenery MES selectors against actual ART bytes, verifies the selected frame
and palette, and freezes the captured definition. Basic prototype 5028 maps
to serialized prototype 5048. A copied descriptor, template or catalog grants
no allocation role. The older `OriginalRangedAssets` package remains an
assets-only record; its status is not treated as permission to create objects.

The canonical prototype initializer now admits this separately branded
Projectile definition. It normalizes only the source-proved null LOCATION,
preserves loader lineage when present, and rejects incompatible component or
field data. Projectile receives no Item component, Item.parent, ItemRecord or
inventory permission.

`AuthorityProjectileBirths` owns actual pooled Manager allocations and private
lifetime stamps, with its own per-world allocator and declaration records.
Births enter the same allocation coordinator as the other server services.
They remain private during script preparation; metadata and registration
publish together. A late fault revokes proofs before returning components to
their real pools. Source/canonical prototype identity, component links and
prototype/parent identities are rechecked. Only the defining Prototype module's
authenticated component proxies are inspected; replacement proxies are
rejected before their traps run. A retained source member uses weak references
and cannot turn a recycled allocation into its earlier lifetime.

The Source Native adapter now creates this real staged allocation and writes
PROJECTILE_FLAGS_COMBAT_DAMAGE, PROJECTILE_HIT_LOC,
PROJECTILE_PARENT_WEAPON and PROJECTILE_FLAGS_COMBAT through its owner in the
same draft. It then stops at the explicit genuine reference/goal-36 boundary.
No fake native handle, invented null allocation refusal, Item birth, or
initial-modern lineage is used. The optional catalog contributes to content
identity. Save and Load reject active/pending projectile state until versioned
flight serialization exists; the outer checkpoint 64, rules 90 and protocol 23
remain unchanged.

Current original-data scenario 401 verifies actual staged
`authority:projectile:1`, prototype 5048, native source location
`{low:90220,high:84131}`, Dynamic/NoBlock flags, combat flags `0x50202`, hit
location 0, zero damage flags and the real wielded weapon source identity. The
native 24F0 path rereads weapon type and flags after allocation, so the trace
now contains eleven release reads. The later reference/goal fault restores
allocator 1, empty pending/committed projectile sets, the live registry,
ammunition, RNG, poses, canonical color and scheduler. This is evidence of a
real staged birth and field writes, not a committed Source-world projectile.

This scenario is explicitly an owned module: data8 changes the map's declared
startLocation to place a freshly created PC beside the unchanged original NPC.
World.addPlayer performs the spawn; no post-spawn pose/AID is injected. The
fixture selects an explicit original-LCG seed through actual ScriptEngine
restore and creates checkpoint 399 through the current engine's Save command.
That fresh checkpoint is then loaded normally. It is not evidence of the
retail initial spawn or initial RNG. Earlier attempts 397/398 used an older
reference fixture and were rejected for content/reference identity; engine
validation was preserved. Scenario 400 reached the real birth but exposed the
outdated nine-read assertion, corrected in 401. Those failures remain
diagnostics rather than acceptance.

Scenario 402 preserves the unchanged data6/natural-arrival baseline with no
projectile declaration: it still stops explicitly at the missing projectile
content/birth boundary. Scenario 403 checks the armed Fate case in the new
owned module: Save and Load reject selected effects, the actual staged consume
rolls back, and critical-miss dispatch still precedes projectile creation.

242 current named cases pass, including the definition, normalization, real
allocation/registration/publication/rollback, prototype-copy and proxy/lifetime
cases, plus affected combat, container and ownership checks. The isolated
owned registration test proves exact Manager registration and publication;
it does not claim Source sector, Ground, lighting or native-pool admission.
TS7 engine types 211 passes. Primary proof `primary1051.json` under
`local-tmp/scratch/projectile-birth-root-2026-11-02/` byte-matches nine explicit
Ghidra bodies / 696 instructions, including 468860's +14h prototype mapping
and the constructor chain through 442260. No automatic call traversal,
unbounded analysis, relaxed memory ceiling or new floating-point parity claim
is used.

Next is actual Source reference/sector/Ground/light admission and goal 36,
followed by flight, impact/damage, replication and active-flight persistence.
The existing capture-only reference join permits zero new allocations and
cannot be reused as a birth permission. Startup needs a genuine pending-object
reference route that preserves the native creation/start ordering, including
Bow expert fanout. Flight, committed Source ranged attacks and GPU/audio
acceptance remain unfinished.

### Projectile reference lineage (2026-11-03)

`AuthorityReferenceUniverse` now recognizes `projectile-birth` through the
actual `AuthorityProjectileBirths` owner. It verifies the exact Manager and
map collection, the owner's private allocation proof, and the complete
byte-backed template and draft fields. Its lineage key includes the birth
declaration, content identity and source PRO hash. Public lifecycle method
replacements cannot supply this proof. A separately staged object with equal
Projectile data has no birth lineage.

Both the ordinary finalized transaction and the native allocating Reference
operation can now include real projectiles in their candidate registry. The
common coordinator still owns the single physical registration. References
allocate actual pool slots and permanent-cache entries; they become executable
only after registration and reference application. The native candidate uses
the existing fresh supplier scope, then exchanges its transient registration
role for real registered leases at publication. Original Source identities
and existing handles retain their previous meanings. No ItemRecord, inventory
membership or initial-modern declaration is added.

The owned tests cover two allocations in one collecting draft, selected
candidate reads, publication, cancellation, exact-world checks, rejected public
method replacements, unowned same-shaped objects, field tampering, and a fault
after reference application. That fault restores the actual registry, pool
usage, allocator and RNG; retained candidate/member permissions expire before
pooled reuse. These checks use genuine ScriptEngine, Manager, coordinator and
Reference owners, with independently authored content.

This is finalized registration support. Native `435870` still needs a pending
reference route during the release body, before the common finalizer seals the
draft. The original create/start/create/start order must remain intact. The
current Source firing slice still stops at that boundary and rolls back its
staged birth. Source sector/Ground/light admission, goal-36 scheduling, flight,
impact, damage and client replication are not established by these owned
registration tests. Live projectile Save/Load remains explicitly rejected.

### Pending projectile references (2026-11-03)

The Reference owner can now reserve a real pool slot and permanent identity
for an actual collecting-draft Projectile allocation. The birth owner verifies
its exact world, active ScriptEngine draft and common allocation coordinator
before Reference suppliers run. Opaque tokens retain weak lifetime links;
copied tokens, foreign worlds and recycled allocations cannot use this route.
The pending object remains absent from the live registry and cache and cannot
execute through ordinary handle resolution.

Goal notification capture runs the existing `443EB0` sparse-write routine on
that actual reservation. It preserves unknown stack bytes, writes the real
ObjectID and active native map, and uses the verified Dynamic/Destroyed state.
Finalization admits the same reserved handle and ObjectID through the genuine
common registration and Reference candidate, including the native allocating
operation. It does not seal the draft during the firing routine. Owned checks
exercise create/reserve/capture/create/reserve/capture order and exact identity
preservation through publication.

Cancellation discards the private pool overlay and pending capabilities.
Private identity serials advance past issued provisional identities so a later
retry cannot make an earlier notification valid. These serials do not consume
gameplay RNG or mutate the committed pool snapshot. They become part of the
real pool/incarnation state when a candidate commits. A post-reference fault
restores the committed registry, cache, pools, projectile allocator and RNG;
the next successful attempt receives different references.

The actual Source constructor branch reserves the projectile reference before
the release writes its combat fields. Startup now initializes the goal before
trajectory calculation. The notification API remains available for submission;
the early diagnostic capture in scenarios405/406 was removed to preserve this
original ordering. Source constructor sector/Ground/light effects,
flight scheduling and flight/impact/damage remain unfinished. A
pending reference is not permission to execute a Source goal or publish a
partially initialized projectile. Active projectile persistence remains gated.

### Original goal-36 constructor ordering (2026-11-03)

The actual Source release now calls the retained `435870` startup kernel. Its
outer forced interruption uses priority4/secondary0; `44D4E0` delegates to
`44D3B0`, which initializes only its known words and performs a second forced
interruption using the goal header. The genuine current common scheduler is
queried for this exact new projectile and must have no existing subject slot.
An existing slot requires its own interruption/cleanup implementation.

Fresh protected-PE inspection confirms that `5B03D0[36]` points to `5A9DD0`,
whose header has seven states, priority5, header8 zero and three -1 aliases.
`5A1908`, passed as the second argument to submission, is a separate three-DWORD
AnimID output. Earlier kernel comments called that argument a table; its type
and documentation now describe the output correctly.

The private Attack payload owns each initialized goal token for its exact
release callback, World/Native planning capture, actual pending Reference,
captured server birth owner and draft. The initialized data preserves unknown
stack words; it is not a physical/common goal slot or submission grant. Saved
notification capture belongs to the later submission path (`44D540`/`44D730`),
after trajectory, ART and operand preparation. The Source path no longer runs
that capture ahead of goal initialization. Scenario407 stopped explicitly at
the original x87 trajectory provider, without publishing a projectile or goal.

Seven fresh explicit Ghidra bodies and the header/constants were independently
byte-matched to the protected executable (528 instructions). This establishes
constructor/control-flow and output-argument facts; it does not establish x87
numeric parity, flight, world placement or a committed ranged attack.

### Original projectile trajectory numerics (2026-11-03)

`OriginalProjectileTrajectory.ts` implements `4B6A00` with the `4B8680`
projection, native signed64 differences and the original binary64 constants.
Identical input locations return zero before projection. Other locations use
the original isometric projection, or its explicit alternate signed-scale
projection, with signed64 wrap. The direction calculation preserves FPATAN's
64-bit significand, the precision of each subsequent arithmetic instruction,
the original truncating `ftol`, and the final 32-direction rotation.

A host `Math.atan2` implementation gave incorrect boundary results. The port
uses bounded fixed-point integer arithmetic and explicit binary rounding.
A separate minimal Wine executable runs byte-exact original direction,
projection, multiplication and conversion functions at their original virtual
addresses, with their exact constants. An independently generated corpus
contains 116,925 input rows: a local grid, unsigned-coordinate boundaries,
random projection/scaling/origin cases, the current Source scenario and
high-precision boundary approximations. The actual compiled engine module
matches all 350,775 witnessed results across explicit x87 precision24,53,64.
The protected executable, copied bodies, embedded input and numeric constants
are checked independently. This is finite numeric evidence; it does not
establish the FPU control word of a running original desktop session.

The authoritative world owns an immutable headless numeric policy,
`original-isometric-projectile-x87-p53-v1`. It selects precision53 explicitly;
renderer initialization and process FPU settings cannot change server aiming.
Other verified precisions remain available to explicit numeric callers. The
numeric DATA API provides no object, Reference, goal or transaction authority.
The Source firing callback still authenticates its genuine World/Input/Native
and draft owners before using this policy. Its current close-range trajectory
is direction10, from native location `{low:90220,high:84131}` to
`{low:90220,high:84132}`.

Scenario408 stopped at missile ART orientation (`4B6B10`), followed by
the pending Projectile CurrentAid writer and goal operands/MES value. Common
goal36 submission, Source constructor sector/Ground/light effects, flight,
impact/damage, replication and active-flight persistence remain unfinished.
Saved notification capture still belongs to submission; computing a direction
does not publish the initialized projectile or create an executable goal.

### Missile ART orientation (2026-11-03)

`OriginalProjectileArt.ts` now implements `4B6B10` and the numeric helper paths
it reaches. Direction changes the ART number and rotation; animation-frame
bits remain independent. Family6 is unchanged. The number setter maps families
0,1,2,12 to zero before rotation, so the full family1 rotation-table branch is
unreachable from this entry point. Family3 also updates its two low reflection
fields. Families9/14 use their distinct rotation field; family9 bit0 suppresses
rotation after the number operation. Native negative remainder and signed
division semantics are preserved.

Out-of-range number changes report a diagnostic and retain the old number.
Rotation still runs afterwards. The port returns this diagnostic as bounded
DATA alongside the resulting word. A minimal Wine probe executes ten byte-exact
original functions at their original addresses, including the original debug
dispatcher with an owned counting callback. No original function is stubbed.
All 199,808 independent numeric cases match the actual engine module, including
71,448 range diagnostics across all sixteen input families and signed extrema.
These checks establish numeric orientation, not ART-file availability.

The actual Source firing callback now produces `0x40081000` from missile word
`0x40000000` and direction10. It then stops at the pending Projectile CurrentAid
writer, preserving the genuine private birth, pending Reference and goal36
owners. Original `4EDCE0` delegates to `43EB30` on the local branch. That setter
reads the old rectangle, writes CurrentAid, invalidates the rectangle-cache bit,
reads the new rectangle, unions them and calls the redraw callback, then checks
Scenery animation. A raw property assignment cannot stand in for this complete
operation. The pending-object geometry/presentation and final Source placement
join must be implemented before publishing an oriented projectile. Flight,
impact/damage, common goal submission and active-flight persistence remain open.

### Pending projectile ART and frame bounds (2026-11-03)

The optional `rules/OriginalProjectileArt.json` declares a separate byte-backed
Scenery ART closure. It preserves the original MES selectors and validates
every file hash and decoded frame. The prototype birth catalog remains an
exact projection of the original PRO; directional assets are not added as
unused prototype fields. Selected frame, physical rotation, palette fallback,
hotspot, dimensions, motion and source identity come from the actual ART bytes.
The closure contributes to world and projectile content identity.

The real collecting-draft birth owner can now prepare CurrentAid on its exact
pending allocation. It changes that instance's projected Visual, retains the
before/after source frames and records their relative dirty bounds. Other
instances and the shared prototype retain their own data. Missing content or
an unavailable frame faults the shared transaction before mutation. Equal-word
writes still receive distinct preparation records. The common coordinator can
publish this data in an owned generic world; original Source publication keeps
its existing separate admission requirements.

These bounds are relative to the sprite anchor. They are not a fabricated
legacy viewport, `43DFD0` rectangle cache or a canonical Ground/light receipt.
The actual Source firing callback prepares the byte-backed Visual and bounds,
then explicitly faults at the canonical Source presentation join. Rollback must
release the allocation and restore its allocator/RNG/registry state. No goal
operands or submission run past this unfinished setter. A successful original
Source CurrentAid operation, render147 invalidation, constructor placement and
client presentation still require their genuine shared owners. Flight and
impact/damage remain subsequent work.

## Projectile constructor world admission (2026-11-03)

The birth owner now captures an ordered, operation-time constructor plan for a
**separate quiescent registration draft**. It admits the actual staged allocation,
attaches Find, enters the loaded sector with Dynamic set, and refreshes terrain
flags. The common server finalizer authenticates the genuine final allocation
candidate and installs Reference, Ground, light, shared render147 and Source
registration receipts together. Rollback precedes allocation retirement. It does
not derive insertion order from the final entity roster or create an ItemRecord.

The actual wrapper is `4B24F0 -> 4ED8B0 -> 4685A0 -> 43CBA0 -> 442130 ->
4058E0`, followed by `442260`. `4058E0` calls `4E3980` for Find creation.
`442260` marks Dynamic, inserts the loaded node and calls `4D9590(mode1)`;
its `444270(mode2)` tail updates Wading and requests another light sync before
writing the captured `render147 & F9FFFFFF` value. The first light sync sets
bit31; the second sync sees that cache bit and returns. On the original 5048 PRO,
all five light ART slots are FFFFFFFF and the resulting shared render word is
**80000000**, not zero.

The allocator zeroes record DWORDs15 through27. `408A20` maps field147 to
DWORD21, proving zero **before** world entry. This is separate from any later
rectangle cache state. Ten exported function bodies / 1,313 instructions were
independently matched to the protected executable's PE bytes. The exact primary
receipt is `local-tmp/scratch/projectile-world-root-2026-11-03/primary1094.json`.

`AuthorityObjectLightSeeds` now obtains projectile light fields from the actual
private birth owner and its verified complete raw PRO. It retains numeric zero
as zero, FFFFFFFF as inactive, and immutable initial ART as definition evidence.
Matching IDs, copied templates or a foreign birth world grant no seed authority.
The constructor plan exposes a separate opaque nonce; it exposes no mutable
private scope or allocation list. Mixed allocating contributors are rejected.

The original-data owned diagnostic `projectile-world417` verifies real server
prepare/apply/undo/retry/publication at `[84131,90220]`, loaded and Find links,
executable references, the single shared render owner, seed ownership, unchanged
inventory ownership, complete rollback of the previous world fingerprint and
clean teardown. Active-projectile saves remain rejected. This diagnostic uses the
fresh checkpoint413 and owned spawn/LCG scenario already described above; it is
not a retail initialization witness or a visual/client acceptance test.

This closes the **quiescent constructor registration** gap. A collecting Native
Attack still stops at the explicit pending CurrentAid canonical Source
presentation boundary. Prepared ART cannot enter the quiescent path: its changed
CurrentAid first needs the actual Source current-word/rectangle/publication owner
and the native attack/common-registration composition. Relative ART bounds do
not substitute for `43DFD0` viewport rectangles. Goal36 submission/notifications,
flight, impact/damage, complete ammunition accounting, replication and versioned
active-projectile persistence remain separate unaccepted work.

## Pending projectile presentation on the authoritative server (2026-11-03)

The firing adapter now reserves a collecting-draft render147 allocation in the
**existing shared RenderState service**. The real private Projectile owner,
Manager allocation, world maps and ScriptEngine draft authenticate this entry.
It begins at allocator zero; ObjectLights resolves the actual raw PRO's five
slots and runs the original light-state synchronization. The current profile
requires all five to be FFFFFFFF, preserving literal zero as an unsupported
resource constructor rather than silently treating it as inactive. The result
is render147=80000000, including the cached second synchronization and position
refresh mask.

A reached CurrentAid setter changes the actual staged Projectile Visual through
its private owner and masks bit27 in that same pending render allocation. The
Source World requires the actual selected Native planning body and the captured
Server Projectile owner before delegating. Presentation capabilities are opaque,
world/draft/allocation bound and unusable after rollback or publication. Pending
entries never become ordinary executable references, live render bindings or
snapshot rows. A common render candidate must adopt the exact final word before
commit; mismatched adoption fails and releases registry, pools, references and
RNG through the transaction's existing rollback path.

Pixel clipping, viewport rectangles and dirty-region redraw belong to each
client, as they already do for the NPC frame path. The explicit profile is
`authoritative-projectile-client-redraw-v1`; it does not emulate a desktop
43DFD0 cache or use pixel clipping to authorize gameplay. Relative ART bounds
remain source geometry evidence. `sourcePresentationJoined:false` on the older
ART preparation record still means there is no completed legacy/world
presentation admission; it does not imply an unowned duplicate render word.

The real-data firing probe419 now passes the old CurrentAid presentation stop
and reaches `projectile goal operand patch`. Its complete committed fingerprint,
including the pending render allocation count, is restored after that fault.
This is verified pending headless presentation, not a committed projectile goal,
flight, impact/damage or client visual acceptance. The quiescent constructor
registration path remains distinct from the still-required Native/common world
registration and goal36 submission path.

## Projectile goal operands and weapon speed (2026-11-03)

The private Attack Payload now patches its actual initialized goal36 DATA through
its active release scope. It resolves the real source/target Reference handles,
writes target at10h and20h, source at28h, destination LOCATION at30h and the
**original** missile AID at90h. The oriented CurrentAid remains a separate Visual
write. A later weapon-speed write occupies98h. Unknown original stack words stay
unknown; the numeric patch helper requires genuinely initialized local DATA and
grants no scheduler, notification or actor permission. The private scope enforces
operand-then-speed ordering once per initialized token and rejects foreign or
expired tokens.

The old internal host name `weaponDescription` was misleading. Original49B290
reads prototype identity150 and returns its numeric prototype payload minus14h.
The host now calls this `weaponBasicPrototype`, using the genuine Source weapon
facts and canonical ECS prototype. Original435870 computes5*basic-75BFh, which
selects component2 in the existing5DE610 WeaponEyeCandy table. DWORD+14h of that
24-byte entry is projectile speed. The Source content reader permits the actual
release callback to read the same sealed byte-backed catalog used at attack begin.
Missing array indices return null; in-range missing/empty MES rows retain the
native initializer's zero.

The speed-only reader implements `Proj Speed:` ASCII decimal-prefix conversion
with unsigned32 wrapping. Other AnimFX command combinations require their full
cursor/resource parser and remain explicit unsupported content. This covers all
150 projectile components in the installed catalog, including nine nonempty
speed1/2 overrides. A separate Wine numeric probe executed the actual4CE2A0 and
4CDDF0 instructions over those150 rows and2060 boundary/random inputs:2,210
matches, zero differences. Original code/data sections were independently checked
at their original virtual addresses; the original executable was unchanged.
Eight Ghidra roots and the owned-probe section proof are recorded in
`local-tmp/scratch/projectile-operands-root-2026-11-03/primary1107.json`.

Actual original-data firing probe422 now verifies both private operand snapshots,
source/target handles, destination `[90220,84132]`, original AID40000000, and the
current weapon's basic6097/key342/speed0 lookup. It reaches
`projectile submission and Source constructor admission`, then restores the full
committed fingerprint including pending render allocations. No goal36 slot,
submission, saved notifications, flight, impact/damage or active-flight Save is
accepted yet. Submission must join the common scheduler and the outstanding
Native/Reference/Ground/light/render/Source transaction; it cannot reuse an
unrelated quiescent registration.

### Native projectile submission to the common scheduler (2026-11-03)

The actual Source release now passes its fully patched private goal36 DATA to
World's common scheduler. The constructor's pending pooled object and provisional
Reference remain owned by the same collecting Script draft. Neither an object
ID, copied DATA nor a caller-created notification can authorize submission.
World and Payload use captured defining routes and the selected Native release
callback; foreign owners are rejected before draft or object suppliers run.

Original44D520/44D540 select the fresh-slot, offline44D730 branch. Submission
allocates its own `projectile` cell from the same216-slot pool used by Attack,
Fidget, Run, Turn and Spell. It sets flags1, state0 and depth0, captures the five
handle pairs at DATA DWORD2..11, and schedules the first event at the current
native clock plus5. The actual pending pool Reference supplies the first saved
notification. Target, NULL, target and source use the existing live Reference
capture owner; partially written NULL notification bytes remain uninitialized.
Goal36's priority5/header8=0, header flags0 and initialized scratch handle imply
one active-goal contribution. Each collecting submission retains that contribution
with its actual cell; a committed global projectile count still requires Source
admission. Submission inside an Attack callback enters PENDING and preserves the
selected Attack event and normal equal-time ordering. It does not start a separate
timer or seal the release between potential Bow Expert projectiles.

The caller24F0 ignores435870's integer startup result. The Native adapter now
keeps that outer mutation void; returning its scalar was exposed by the first
integration run and correctly rejected by the existing release host guard.

Eight explicit Ghidra roots for submission, allocation, active-goal accounting and
time initialization were re-exported from the protected executable. All550
instructions and all raw bodies were independently byte-matched, along with the
actual goal36 header. Evidence is in the ignored
`local-tmp/scratch/projectile-submit-root-2026-11-03/primary1110.json`.
Actual original-data probe425 stages slot2/generation1/allocationSerial2, five
saved notifications and event12 at clock3144+5 in PENDING. It then reaches the
unsupported attack-effects operation and restores the complete committed
fingerprint, animation queue, pending Reference/render rows, pools, ammunition
and projectile allocator. Clean teardown leaves committed0/pending0/nextSequence1.

This initial gate verified collecting-draft submission. The later Native
projectile world commit below adds actual Source registration and release effects;
its dedicated registration path runs inside the live Native release, separately
from the quiescent constructor. Goal36's seven flight/impact states still require
their live operation owners. Active-flight saves,
impact damage, client projectile images and a complete ranged attack remain
unsupported. Client-owned pixel clipping/redraw remains the intended server
presentation policy.

### Completed Native firing callback and release effects (2026-11-03)

Actual42A630/4B3BB0/4B3170 now finishes its supported ranged firing callback.
After projectile submission, it invokes4377C0 with the actual mutable combat
context, attacker as both source and effect target, and component1. The shared
weapon-effect driver now implements the original40000 override: a PC/NPC uses
the context weapon when that bit is set, checks its type5 before reading ART or
prototype data, and returns0 for NULL/nonweapon overrides. Without the bit it
uses slot1004. A direct Weapon source ignores the context, and NULL/other source
types retain the original lazy reads. Reached context values require own DATA;
Proxy/getter/async values cannot become an execution grant.

The Native adapter resolves the genuine weapon through its selected Source
scope and reads component1 from the same sealed loader-backed WeaponEyeCandy
catalog used by attack begin and projectile speed. Destroyed and actual effect
filter checks precede lookup. NULL/empty definitions return the original0;
populated release effects remain unsupported until their real resource and
EyeCandyPool execution owner is joined. This is not a blanket suppression of
weapon effects. Secondary impact component3 remains a subsequent milestone.

For the owned original-data bow scenario, the actual context has flags50202h,
weapon basic6097 and release component index341. That captured definition is
empty. Original4B3170 returns0 after this call;4B3BB0 ignores that scalar, and
42A630 returns1. Probes427 and428 witness the complete callback and retained
goal36 submission. Finalization then reaches the prepared-CurrentAid/Source
registration guard and restores the full world, queue, ammunition, pools,
Reference/render state and projectile allocator. These earlier admission probes
stopped before registration; the commit gate below extends their scope.

A defining-owner diagnostic reader exposes only a detached completed callback
record inside its genuine Script draft. Its actual Native/World pair is checked,
active callbacks cannot read it as completed, and rollback/discard revokes it.
Probe428 verifies that the real expired draft cannot read it after rollback.
It is neither a saved-state field nor an object, effect or registration capability.

Eight explicit Ghidra roots (4377C0,4CCD20,4CCF70,4CE2A0,4CE300,502880,4B3170,
4B3BB0) cover the override, effect initialization/empty-entry return and original
callback/resolver result handling. All1,556 instructions and raw bodies were
independently byte-matched to the protected executable; evidence is in the
ignored `local-tmp/scratch/projectile-admission-root-2026-11-03/primary1114.json`.

The Native/common generation join described below now connects the actual
projectile allocations, retained planning lifetimes, Source bindings, references,
ground, shared light/render state and pending animation cells. Flight, collision,
impact damage, client projectile images and active-flight persistence remain
unimplemented.

### Native projectile world commit (2026-11-03)

The supported original-data bow release now commits a real projectile through
its original Native callback and common animation Work. The World grants this
join only for the exact completed Native/draft pair and sole projectile
allocation batch. It neither accepts a provider-supplied success record nor
reuses the quiescent constructor while a Native read is open.

The host installs four real receipts in order: common animation state, the
existing allocation coordinator's deferred delivery, Reference/Ground/light/Source
state, and retained actor/projectile bindings. Undo reverses that order. The
coordinator still performs its original registration, ownership and contributor
checks; deferral changes when its actual delivery runs. Its original enlisted
publication runs once, and only then can the host complete publication.

Pending projectile ART preparation contributes an ordered Ground facts update.
The published Source object is type 4, AID `0x40081000`, has an executable Reference,
a maintained loaded/Find row, and the canonical render word `0x80000000`. It has no
ItemRecord. Goal36 retains the same actual common slot, generation, serial,
notifications and deadline, with one active-goal contribution.

A same-epoch Source generation carries the genuine Native World grant into
CurrentAid and PC motion registration. It permits retained reads from this exact
draft and keeps other draft/restoration conflicts rejected. Payload and fidget
planning stamps renew from their original allocation leases after the real
registry installs. The committed projectile retains its own spatial lifetime.

Undo also uses the actual prepared Reference and Ground receipts to renew the
retained scene image's monotonic epochs. Those receipts require the original
state identities, allocation candidate and complete raw/history checks to return.
They do not acquire a fresh replacement image or accept equal-looking Source
DATA. Repeated closing assertions reuse the completed rewind. Read-only geometry
and next-tile images remain outside this projectile registration slice.

Original-data probe 436 verifies allocation, full apply/undo, allocator reset,
clean retry with a fresh Reference incarnation, zero publication errors, no
retained Native/Server planning receipts, and complete teardown. The complete
fingerprint includes Script/RNG, ammunition, pools, references, Ground, lights,
render reservations, Native actor state and PC motion. Its checkpoint and original
executable are unchanged. The scenario uses owned PC/NPC placement and a saved
LCG seed; it does not reproduce retail world initialization or certify a complete
ranged encounter. The NPC's original ammunition policy returns success without
debiting the unrelated captured ammunition stack in this scenario.

The applied transaction still owns one pending render reservation. Publication
retires that reservation after its actual canonical adoption; it is not cleared
prematurely at apply. The preceding combined probe 435 completed the same behavior
but exceeded the 120-second process limit, so its supervisor result is a failed
diagnostic. The focused probe 436 completed with exit 0 in 103 seconds under the
same 512 MiB heap, 8 MiB semi-space, 8 GiB data and 120-second limits. Evidence is
kept privately in `local-data/test-results/2026-11-03-native-commit436.json` and
its `-run.json` supervisor receipt.

This creation gate stops at publication. The subsequent runtime initialization
below now dispatches goal 36; its physical motion writer remains unsupported.
No client projectile packet, impact damage,
active-flight save image or public original ranged action is claimed. Populated
release weapon effects and Bow Expert multi-projectile execution need separate
original-data scenarios before their live integration can be called verified.

#### Regression ownership

The 2026-11-03 change follows the same World/draft through these downstream owners.
The verification ledger distinguishes actual scene behavior from kernel coverage.

| Changed owner                                            | Dependent behavior                                                  | Verification                                                              |
| -------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| ItemTransactions and Server composition                  | Ordinary contributors, rollback and publication                     | Seven isolated coordinator cases; actual Native scene 436                 |
| Native/World projectile and retained allocation bindings | Common pool, pending notifications and lifetime renewal             | Scheduler, attack, fidget, projectile and forged-owner cases; scene 436   |
| CurrentAid, Backend and PC motion registration           | Current words, standing/motion overlays, spell and save projections | Isolated CurrentAid, PC motion, overlay/persistence and spell-world cases |
| NpcPlanningImage rewind                                  | Real Reference/Ground rollback, raw checks and stale capabilities   | Isolated Ground planning cases; exact Native scene 436 undo/retry         |
| ProjectileBirths ART journal                             | Constructor and Source canonical presentation                       | Projectile unit cases, quiescent constructor scene, Native scene 436      |

All 442 selected named cases passed in 26 files (354.5 seconds total).
The runner verified 742 unchanged source inputs. Each case runs in a fresh
process with
512 MiB heap, 8 MiB semi-space, 1 GiB data and a 60-second timeout. It includes the
previous 216-case cohort plus downstream coordinator, CurrentAid, overlays,
spells, PC motion, Ground planning and registration checks. Actual exit codes,
TAP counts, source hashes and logs are retained in the ignored test receipt.
Final regression, TS7 and production results are recorded with the accepted
engine-state receipt; a partial or timed-out run is never a passing gate.

For a focused rerun, use the project's launcher and one exact test name:

```sh
node scripts/with-local-tmp.mts timeout --kill-after=5s 60s \
  prlimit --data=1073741824:1073741824 --core=0:0 -- \
  node --expose-gc --max-old-space-size=512 --max-semi-space-size=8 \
  --test --test-isolation=none --test-name-pattern '^EXACT TEST NAME$' \
  @openarcanum/agate/tests/authority-source-ground-planning-image.test.cts
```

Do not combine the Ground planning, Source/CurrentAid or PC motion fixture cases
into a shared process; see `AGENTS.md`. Production builds remain serial with
scene tests and use the launcher's normal 2 GiB heap / 8 GiB data ceiling.

### Goal 36 runtime initialization (2026-11-03)

The original projectile event now has an actual World-owned payload and runs
through the existing shared scheduler. Its immutable allocation record retains
the real Birth owner, actor, spatial lifetime, common cell, initial goal DATA and
five saved notifications. Mutable goal state belongs to a separate private map
in that World. Every common transaction captures and restores the exact before
and after map, scratch bank and delay state; no process-global projectile state
is introduced.

`OriginalProjectileGoalRun.ts` models the complete seven-state table at
`5A9DD0`, including cleanup row 14, callback/control boundaries, root pop,
interruption and scheduling. Initial callbacks are `42CA90`, `424D90`, `424BC0`,
`425740`, `4269D0` and `42F5C0`. The next movement update is `42F6A0`.
Cleanup and movement ports still require their defining live Source owners.
A numeric goal image or callback interface grants none of those permissions.

`OriginalProjectileMove.ts` implements the original numeric callback behavior:

- `424D90` compares the current object LOCATION with the goal LOCATION.
- `424BC0` chooses target or fallback LOCATION, computes its trajectory and
  oriented ART, and discards that ART result. It calls no current-AID setter.
- `4269D0` writes path owner depth before checking its target, preserves the
  full 200-byte physical buffer, and clears only path flags 0 and 1 after a
  successful straight-path build. The runtime uses the verified original
  isometric path kernel. Its partial-write failure branch remains explicit
  unsupported work, rather than replacing unknown history with zeros.
- `42F5C0` reads the byte-backed ART FPS, stores `1000 / FPS`, clears path
  flag 0, resets the path index and goal word `88h`, records the initial
  LOCATION and sets slot flag `10h`.
- `42F6A0` uses the signed weapon value at `98h`, with zero selecting four
  path pairs per callback. It sets the default delay to 35 ms, advances ART
  before each signed-byte pair, projects through the original signed64
  geometry, and invokes `4B2870` before a tile crossing's physical placement.
  Live slot interruption and object Destroyed/Off checks follow that callback.
  Offset correction preserves signed32 wrapping. Path exhaustion retains
  the original first-byte direction lookup, including out-of-switch behavior.

The ART interval and default movement delay are distinct. In the original-data
scenario, ART FPS 8 produces interval 125 ms; the initial begin transition uses
its literal zero-delay rule, giving eight native clock units. A successful
movement update would schedule with the original default 35 ms, not 125 ms.
The default delay remains transactional; an unsupported Source write cannot
leave a committed timing change behind.

Projectiles use a dedicated `stageProjectileScratch` route for their genuine
common allocation. The existing generic movement writer still rejects them,
and the fidget-only interval writer remains separate. This keeps the original
lane-denial regression intact. Every path byte beyond the actual produced
prefix retains its prior physical-slot history.

A defining-owner ART reader accepts only the Birth owner's real registered
projectile and validates its constructor provenance before returning immutable
frame metadata. It rejects pending allocations, forged owners, foreign entities
and disposed lifetimes. Its return value is content DATA, not a movement grant.
Installed flight observation reads the actual sealed common receipt while it is
held; it cannot acquire a fresh scheduler view across that reservation.

Original-data scene 440 passed in 109.743 seconds with clean teardown. It
checks the real path's ten produced bytes, owner depth
0, index 0, initialized start LOCATION, slot flags `11h`, frame interval 125 and
initial deadline 3192. It exercises begin apply/undo, full fingerprint restore,
clean retry and publication. The fingerprint includes the new World-owned
projectile state and all physical scratch bytes as well as the prior Script/RNG,
Reference/Ground/light/render/pool/ammunition checks.

The first update reaches an explicit `43EB30 current-AID/motion transaction`
boundary and rolls back fully. The constructor currently validates the complete
projectile body against its owned expected state. Physical movement must gain
an actual committed motion owner that advances that provenance together with
current ART, Base LOCATION/offset, Ground loaded/Find rows and light/render
state. Relaxing the constructor check, inventing a phase DTO or accepting a
no-op writer would break that ownership contract.

Two bounded Ghidra batches contain sixteen explicitly selected roots: the goal
callbacks/pop behavior and the path/projection/frame dependencies. All 1,493
instructions and complete raw bodies were independently matched to the protected
executable. No callees were automatically followed and no full autoanalysis ran.
The private receipt is `projectile-flight-root-2026-11-03/primary1137.json` under
`local-tmp/scratch/`. This corroborates native semantics; it does not prove live
Source movement or a playable ranged attack.

All 457 selected named cases passed in 27 files (358.454 seconds total);
the runner verified 745 unchanged source inputs. The selection retains
all 442 previous cases and adds fifteen cases
for goal control, movement arithmetic/order, lazy reads, asynchronous rejection,
committed ART, dedicated scratch ownership and flight observation. Every case
runs alone in a fresh bounded process. Final scene, type, production and test
receipts are linked by the accepted engine-state receipt. Failed intermediate
runs remain diagnostic evidence.

No projectile physical movement, collision/impact damage, client projectile
replication or active-flight checkpoint is accepted yet. Public original ranged
combat remains disabled. The next work is the genuine committed motion writer,
then the reached crossing and impact owners; the numeric kernels do not replace
those integrations.

### Committed projectile motion (2026-11-03)

The first `42F6A0` update now moves a genuine projectile created by the actual
Source archer's firing callback. Source scene 445 passed in 89.493 seconds,
including clean teardown. It uses the same owned close-range checkpoint as
the preceding firing scenes; its selected positions and saved RNG are fixture
choices, not a claim about retail new-game initialization.

The callback consumes four path pairs, moving from `[84131, 90220]` to
`[84132, 90220]` with offset `[-1, 0]` and path index 8 of 10 bytes. It writes
the original default delay of 35 ms. A subsequent scheduling boundary uses
280 native clock units; the earlier begin transition still uses its separate
literal-zero rule of eight units. ART FPS 8 and frame interval 125 ms remain
separate values.

The World mints a private motion grant for its actual running common cell,
projectile, draft and paired Source world. Births authenticates that retained
identity before reading operands. Numeric callback reads see an owned candidate
pose and ART between pairs; live ECS components remain unchanged during
collection. Finalization uses the retained World grant, rather than trying to
reuse callback-only draft access.

The Birth owner prepares callback-free writes to trusted component DATA targets
and advances its expected live body with them. Undo restores the exact previous
own descriptors and object values as well as that body identity. The immutable
birth declaration, source/prototype links and original content remain separate;
the declaration continues to name the creation tile. Whole-body tamper checks
remain active after motion. A copied grant, fabricated World or copied numeric
pose grants no repair or movement permission.

The same commit joins common goal/scratch/delay state, physical placement,
ordered Ground facts and loaded/Find moves, and one canonical light/render
candidate. Each reached ART setter remains a distinct operation even when its
AID is unchanged. `43EB30` clears render147 bit 27; position refresh clears
bits 25 and 26. The reached `43F710` color path has no further work for object
type 4. Pixel redraw remains client presentation policy. The Source finalizer
recognizes the genuine projectile frame so its invalidation prefix cannot be
consumed early by a different light candidate.

Scene 445 checks apply, full fingerprint restoration, exact LOCATION/offset/ART
object restoration, clean retry and publication. The published physical pose,
Ground pose, screen offset and current AID agree. It then reaches the next
`4B2870 setProjectileFlags` boundary and verifies complete rollback, with no
world fault or retained planning service. Collision runs before placement:
`4B2870` reads the current old tile and receives the newly projected tile as its
rotation operand. The legacy numeric port name `previousLocation` currently
receives that new tile explicitly; it does not reverse the trajectory.

This is a bounded authoritative flight slice. The live adapter currently admits
one projectile motion frame with the retained Source NPC/PC roles and its real
weapon range read. Projectile flag mutation at impact, retirement/return,
damage and script hooks, bystander/obstacle queries, mixed presentation frames,
terrain-driven Wading changes, client projectile packets and active-flight
checkpoint serialization remain unsupported. A reached unsupported operation
faults the entire draft, including prior candidate ART/pose/path changes. The
runtime does not turn these operations into successful no-ops.

Private evidence: `2026-11-03-native-motion445.json` and its `-run.json` under
`local-data/test-results/`; the frozen literal API and its input hashes are
`current1144-projectile-motion` under
`local-tmp/scratch/ranged-root-2026-10-27/`.

### Projectile destruction (2026-11-03)

Original-data scene 449 verifies actual projectile destruction, including
apply/undo, exact flags-object and full fingerprint restoration, retry,
publication, idempotence and clean teardown. It passed in 93.585 seconds.
The same owned Source scenario first fires and moves the real projectile, then
exercises hit-side rollback and a genuine World-bound destruction request.

`43CCA0` marks the object Destroyed after its cleanup. It does not immediately
delete the Manager allocation, Reference handle, loaded Ground node or Find
link. The new path preserves those identities and the creation declaration.
The retained Ground facts gain Destroyed; collision/render users must honor
that state. The common animation slot and active goal contribution are released,
and canonical light nodes/timers are removed while their owner row remains.

`OriginalProjectileDestruction.ts` preserves the type4 control flow: already
Destroyed and Destroy2-veto returns precede processing; cancellation's scalar
return does not suppress cleanup; the final flags write reads the current word
after callbacks. An external interruption can run goal36 cleanup, which calls
retirement/destruction recursively before the outer call marks Destroyed.
`44D2F0`/`44D340` skip slots already marked bit2, preventing another interruption
of that root. `44E160` sets `8002h`. The implementation retains that marker and
handles an interruption of the actual retained common event.

Goal36 cleanup now uses the real `4B2650`/`4B2690` path. Cancellation, reverse
cleanup, slot release and the non-critter `4B4320` return are joined to the same
transaction. Freeing an interrupted movement frame does not invent a reset of
its old state index. It sets the physical path flags to1 while retaining path
bytes/index/count and other slot history. In this scene, index8/count10 and
owner depth0 survive release.

The Birth owner stages combat-field and Destroyed writes against its genuine
motion grant and advances its expected live body with the physical receipt.
Ground receives the ordered Destroy marking, without an invented unlink.
`443770` presentation cleanup preserves `4D9A90`'s bit31 gate and five-slot node
removal, then applies render147 mask `89ffffffh`. It does not capture `9990`
fields or delete the light owner. The witnessed render word becomes0. Native
pixel caches are not allocated on this headless server; a populated canonical
object color still requires its separate cleanup owner.

The empty projectile spell body is checked against its captured byte-backed
profile. The actual casting parent/goal and effect-target owners additionally
exclude it, rather than using an unrelated pool as permission. Populated spell
cleanup remains unsupported. The modern World also offers an optional
synchronous `objectDestroyed` game-module callback with the candidate pose and
the same draft. These headless scenes install no original game DLL callback
table. No retail UI-callback parity is claimed.

The hit path now initializes the actual `2210` combat context through genuine
Source equipment/actor reads, stages the target-tile projectile flags and calls
real retirement/destruction. It then reaches the explicit `4A9650` combat and
nearby-AI notification boundary. That transaction rolls back completely,
including earlier pose/path/ART, flags, interruption and light cleanup. This
notification is gameplay behavior, not a sound or diagnostic no-op; it must be
implemented before allowing hit damage to commit.

The scene separately commits the World destruction request after that rollback,
proving that lifecycle behavior works independently of the unfinished impact
chain. It verifies no projectile common cell remains, while the same Entity,
Reference, Ground pose, offset and declaration remain valid. The published
object is Destroyed, has render word0 and contributes zero active goals.
Repeated destruction is a no-op through the original early return.

Full original ranged play still needs `4A9650` relationships/alarms, original
impact script hooks and damage, missed/intercepted collision queries,
throw/return behavior, more complex presentation sequences, client projectile images
and persistence. Retained destroyed projectiles also require serialization;
checkpointing still rejects this unsupported projectile partition. Public
original ranged combat remains disabled.

Private evidence: `2026-11-03-native-destruction449.json` and `-run.json` under
`local-data/test-results/`; frozen API `current1157-projectile-destruction` under
`local-tmp/scratch/ranged-root-2026-10-27/`. Four bounded independent Ghidra
batches exported31 explicit roots; all2464 instructions and complete raw bodies
were independently matched to the protected executable. The comparison receipt
is `projectile-impact-root-2026-11-03/primary1156.json` under `local-tmp/scratch/`.
These byte checks corroborate static semantics, not full gameplay parity.

### Movement and destruction in one transaction (2026-11-03)

Original-data scene 452 verifies a real goal36 movement followed by external
destruction in the **same** authoritative draft. The test passes in 94.350
seconds with the existing 512 MiB heap, 8 MiB semi-space and 120-second timeout.
The earlier scene449 verifies destruction after a separately committed move;
scene452 adds the ordered combination needed by a normal impact update.

Repeated operations on that projectile now share its actual Birth motion tape
within the draft. Destruction therefore sees the staged location and offset,
rather than restarting from the committed pose. Repeated destruction of that
same candidate is also an early no-op. Collection changes no live components.

The World builds a frozen presentation frame from the Birth owner's sealed
tape: ART writes require `f7ffffffh`, position writes require `f9ffffffh`, and
each destruction requires five-slot removal followed by `89ffffffh`. The light
owner recovers the exact retained frame through the defining World route and
checks the actual ordered operation identities, actor and masks through
preflight, apply, rollback and publication. Public method shadows and copied
providers cannot mint this join. The ordinary mask-only commuting API retains
its existing contract.

This frame permits poses before the first removal. Pure invalidation masks
commute with those poses; node removal does not. A pose after removal, another
actor, or an unmatched light operation is refused. Offset operations use the
preceding move's candidate location. The finalizer installs physical changes,
Ground changes and one canonical light/render candidate together.

Scene452 first verifies ordinary movement apply/undo, then deliberately adds
an extra light invalidation to a combined frame. Preparation rejects it and
restores the complete fingerprint. A clean combined apply/undo restores the
exact location, offset, ART and flags objects; retry publishes successfully.
The same Entity, Reference, creation declaration and loaded Ground identity
remain valid at the final pose, while Destroyed is set, the render word is0,
light nodes are empty and the projectile common slot is released. Teardown
releases the scene. No hit damage or public ranged-action acceptance is claimed.

Private evidence: `2026-11-03-mixed-frame452.json` and `-run.json` under
`local-data/test-results/`, and frozen API `current1164-projectile-frame` under
`local-tmp/scratch/ranged-root-2026-10-27/`. Scene450 could not bind localhost in
the filesystem sandbox; scene451 stopped before launch on an invalid request
path. Neither is a gameplay regression result. Scene452 used the corrected
request with local-server access.

The next gameplay boundary remains `4A9650`: party relationship changes, PC
combat entry and nearby NPC alarms, followed by the original impact hooks and
`4B4390` damage application. Six additional explicit Ghidra roots were exported
on an independent clone: `4A9C00`, `4A9F10`, `4411C0`, `441AE0`, `4AE4E0` and
`4B4390`. All2010 instructions and complete raw bodies independently match the
protected executable (`impact-notification-root-2026-11-03/primary1162.json`).
These routines are research evidence; their full state writers are not yet
implemented. In particular, the peaceful NPC generator profile is not a combat
AI owner, and the NULL-attacker Script damage service cannot stand in for a
real weapon hit. Projectile persistence and client replication also remain open.

One useful boundary from this inspection: `4411C0` copies the object's actual
`obj_f_critter_follower_idx` (`0xF1`) list in stored order. It does not insert
the owner into that list. The two `4A9B80` propagation passes must preserve those
followers and their order; the modern party roster cannot replace this Source
field implicitly. Nearby alarm processing likewise preserves its two native
queries and can visit a witness twice.

### Impact notifications and converted-script hooks (2026-11-03)

Original-data scene458 verifies the next part of the actual NPC-to-PC bow hit
in 96.063 seconds. `4A9650` notification dispatch completes for this scene, then
the hit executes converted TS through weapon Hit7 and attacker Attacked26
bindings. It stops at the explicit weapon damage-range boundary and restores
the complete world fingerprint. This is **not full hit-damage acceptance**.

`OriginalImpactNotification.ts` preserves the native early returns, unconscious
wake ordering, legacy-client gate, flag4 leader-only path, flag2 suppression,
quiet-bit handling, both copied follower passes, PC combat response and nearby
alarm-query order. `Destroyed` alone is not in `4A9650`'s `400102h` rejection
mask; Off is. Effectful NPC-target and follower/witness responses are separate
host operations and remain unsupported by this live Source slice.

Follower reads now join the actual Source Social/Party owner, whose lists and
direct links were initialized from `CRITTER_FOLLOWER_IDX` and `NPC_LEADER`.
The new retained views distinguish direct leader from ultimate PC ancestor,
admit a PC's follower list and preserve its stored order. They do not prepend
the owner or filter waiting members through the UI's active-follower view.
Existing NPC-only planning reads keep their original contract. Views carry
read-only data and must be released; they confer no Script, motion or AI write
permission. Owner, draft, pending Party state and current flag-ledger identities
are checked through the defining routes.

Flag reads capture the current ledger and selected WeakMap candidate. Restoring
a checkpoint legitimately replaces the initial ledger; that is not an authority
failure. Replacing the captured ledger or changing its selected candidate after
the read requires recapture. The fixed initial ledger is not used as the current
state. Public method shadows cannot supply these views or flag values.

The silent original bow selects loudness0. The protected `5B50C0` radii are
2/8/15 tiles; the original source-centered query runs below distance30, followed
by the target-centered query only above distance1. The numeric kernel preserves
duplicate witnesses across those passes. The live adapter uses genuine loaded
Ground chains, NPC mask10000, actual Reference membership and generation fences.
Scene458 reaches the attacker's self-exclusion after its current NPC flags and
direct leader are read. Additional NPC witnesses require their own Source/AI
effects and are explicitly refused, as are queries outside captured coverage.

This scene's PC is already in combat from the actual attack-selection path.
Its response reads the real common goal2/fidget and CurrentAid owners. First
combat entry from a projectile is not accepted yet. The authoritative server
uses an explicit client-commanded PC policy: there is no legacy GUI damage
callback, local turn actor or autonomous retail-PC auto-attack configuration.
That policy does not claim to read the reference game's client preferences.

The impact Script bridge resolves current Engine attachment bindings and calls
them with the same authoritative draft and native triggerer/attachee/extra roles.
Pending removal or replacement is respected; import metadata never resurrects
a missing binding. Hit7, CriticalHit34 and Attacked26 are routed, with the miss
hook roles also recognized. Critical and miss paths still need live witnesses.
The native impact kernel does not use a hook's RunDefault/SkipDefault scalar to
cancel damage; faults still roll back the transaction.

For a deliberate owned override, scene458 attaches the unmodified compiled
`arcanum:1920` conversion at weapon7 and attacker26. This is not an assertion
about their retail campaign attachments. A separate genuine Script transaction
sets shared flag2717, applies it, then restores the exact Script snapshot on
undo. The subsequent real projectile hit invokes those bindings and reaches
the damage-range boundary; rollback restores their shared state and all earlier
pose/path/ART, combat, attachment and destruction effects. Ordinary firing,
movement apply/undo/retry and independent destruction remain verified.

Nested host Script calls also restore the caller's diagnostic source on return.
A later native range fault is now attributed to `engine:host-draft`, while a
fault inside a script preserves its actual script, row, operation and opcode.

Private evidence: `2026-11-03-impact-scripts458.json` and `-run.json` under
`local-data/test-results/`, API `current1183-impact-scripts` under
`local-tmp/scratch/ranged-root-2026-10-27/`. Scene456 verifies the unmodified
attachment case through notification dispatch; scene457 verifies the converted
hooks before the diagnostic-source fix. Eight explicit additional Ghidra roots
cover direct/PC leader and resting helpers, PC animation tests and auto-attack/
turn queries. All280 instructions and raw bodies match the protected PE.
`impact-combat-root-2026-11-03/primary1169.json` and `constants1185.json` under
`local-tmp/scratch/` record that evidence and the independently mapped radii.

Next are the actual weapon damage-range/aptitude/strength folds, native RNG
rolls, `4B4390` hooks/resistance/resource/death writes and sound. NPC-target
hostility/reaction changes, effectful followers and nearby witnesses, broader
collision, throw/return behavior, client projectile images and persistence also
remain incomplete. Public original ranged combat remains disabled.

## Weapon damage and impact effects (2026-11-03)

`OriginalWeaponDamage` implements native `465F70` and `462330` as readable
numeric kernels. Stored damage channels, melee percentage and derived bonus,
unarmed gloves/natural attacks, thrown-item effective weight and magical damage
adjustments remain separate providers. The upper cap is computed before bonuses;
all signed additions/multiplications wrap in the original order. A negative
wrapped cap remains negative after the native clamp. Builds never regenerate
these edited TypeScript sources.

The current projectile adapter authenticates the actual World/Native/draft,
reads the retained weapon through Source Inputs, and rolls all five channels in
order. Degenerate ranges still call the native RNG adapter; equal bounds leave
the saved seed unchanged. Poison immunity skips only its roll. The same draft
contains the earlier converted TS hook effects and projectile retirement.

`AuthoritySourcePcScriptDamage.projectileDamage` adds a separate combat entry.
It requires the exact currently initialized impact context on the World-owned
projectile operation and its actual Server-owned PC coordinator before reading
that context. The mutable combat packet, a copied phase/ID, a forged World, an
expired invocation or a caller-supplied provider cannot authorize Resource
writes. TakingDamage23 receives the actual attacker. The ordinary no-wear,
nonfatal, zero-Fatigue branch prepares canonical HP/zero FT/zero Poison setters;
critical effects, positive Poison/Fatigue and death remain explicit faults.
This combat HP branch is not yet witnessed by the original bow scene.

The bow scene exposed a real integration requirement: its original ranges
produce both positive physical and positive Fatigue damage. Removing that
channel would change the game. The current writer rejects it before either
HP/FT setter. Runtime diagnostics include a detached bounded channel/Resource
projection, so a failed native operation can be checked without exposing its
live context as a writer capability. Full scene verification checks that RNG,
Resource state, script effects, animation cells, pose, Ground and lights rewind.

`OriginalImpactSound` preserves native `4F0BF0` events4/5/6, body armor material,
heavy-item threshold and lookup/RNG ordering. The actual Server sound factory
owns the muted policy. Native `41A940` returns16 with no playback device; a
named hit sound therefore still consumes its selection roll and the material
fallback roll. `41B930` playback remains disabled on the headless server.
`OriginalHitEffects` preserves `4B6930`: the largest of the first four damage
channels selects an effect, earliest ties win, and Fatigue is excluded. All-zero
ordinary damage selects1 and reaches its zero-damage spell query.

Later adapter branches check equipped/location item-spell sentinels and the
byte-backed weapon impact-effect row. Populated item/weapon effects and
`433020` damage-FX allocation require their real effect owners. These branches
have numeric regression coverage; the bow currently stops earlier at positive
Fatigue. No successful original hit, damage-FX playback, active-flight save or
public ranged action is accepted by this increment.

Primary evidence is private under
`local-data/research/2026-11-03-weapon-damage/attempt1` through `attempt7`.
Independent PE section mapping compares every exported body and instruction
against the protected executable. In particular, `45D5A0` reaches native
Fatigue event8, delay80000, deduplicated by actor and subtype; `45E8D0` is its
queue predicate, **not** its dispatch callback. The next integration must bind
that timer/recovery and conscious/unconscious transitions to canonical Resources
and saved game time. It must not reuse the owned-combat recovery interval.

## Source fatigue and the next hit boundary (2026-11-03)

The earlier positive-Fatigue restriction above has been replaced by the genuine
conscious Source PC setter and saved native type8 recovery. Ordinary HP and
Fatigue damage now stage in the same authoritative draft; TakingDamage23 keeps
the real attacker, and the original Fatigue channel is preserved. SCRIPT60 uses
the same setter through its own authenticated entry. Saved recovery uses80,000
game milliseconds and the current Source Constitution-derived HealRate, with
native effects and executable1..6 bounds. See [resource semantics](../HEALTH_RECOVERY.md#original-source-fatigue-integration-2026-11-03).

Source scene464 repeats the original bow encounter with the same independently
pinned checkpoint and owned pose/seed. Unchanged compiled `arcanum:1920` runs
through owned overrides at weapon7, attacker26 and PC23. Native damage rolls
remain `[2,0,0,0,3]`; canonical HP stages30 → 28 and FT30 → 27. The context marks
native damage flag`0x200000` and HP total2. Equipped/location item-spell absence,
muted sound selection and the byte-backed empty weapon impact definition now
reach their real adapter paths.

The next honest fault is **`433020` native damage-FX allocation**. The full hit
transaction still rolls back Resource values, saved timers/RNG, script effects,
common animation cells, physical pose, Ground and lights. Existing firing,
projectile motion apply/undo/retry and independent destruction continue to pass.
The scene closes its server, map allocations and archives cleanly; its29,113
watched input hashes remain unchanged. Its private raw report includes an
incorrect static FT60 baseline sentence; the preserved scalar diagnostic and
separate annotation establish FT30 → 27.

The next implementation must bind actual`433020/4CCD20/4CCF70` effect content,
allocation, lifecycle and presentation, then witness a complete hit through
apply/undo/retry/publication. The existing spell150/2 effect profile is not an
alias for arbitrary damage effects. Unconsciousness/GetUp, positive Poison,
death, broader equipment damage, client hit playback, active-flight persistence
and the public original ranged action remain incomplete.

## Native damage-effect selection and resources (2026-11-03)

`OriginalDamageEffects` now implements the reached`433020` selection and native
request. The actual World adapter authenticates its retained impact and Source
Inputs before calling it. The controlled PC's fieldFD reads its actual current
`PC_FLAGS` container through the captured raw-data reader; fieldFE Fate flags
are a different owner. The headless World's explicit violence-filter default0
matches the original configuration default. No saved flag or request DTO grants
animation allocation authority.

Source scene465 witnesses the original bow's `[2,0,0,0,3]` channels and staged
HP30 → 28 / FT30 → 27. The real damage path now requests AnimEyeCandy index0,
cause-1, animate1, duplicate parameter3, flags0 and default scale4. The next
explicit fault is `4CCF70` native **goal45 allocation**. All prior Resource,
saved timer/RNG, Script, common animation, pose, Ground and light state rewinds.
Firing, motion apply/undo/retry and independent destruction still pass, and the
original-data server stops cleanly. This verifies selection, not a full hit.

The original archive's eleven-row AnimEyeCandy table and ten distinct foreground
ART suppliers now import through a separately branded content loader. Normal
blood is normal-blended rather than additive; other rows retain their actual
blend and sound metadata. Every raw palette, frame, atlas geometry and indexed
PNG pixel is independently checked. Re-importing identical input is a no-op.
Existing Script/Spell import identities and their silent-sound restriction are
preserved. Native damage IDs remain inadmissible as Script/Spell selectors.

Private artifacts: `2026-11-03-damagefx465.json` and its run receipt under
`local-data/test-results/`; `local-data/research/2026-11-03-damagefx/resources1`
contains the verified visual intake. The original native functions are exported
on independent Ghidra clones, with14 roots/1,156 instructions and raw bodies
matched against the protected PE. `constants1253.json` under
`local-tmp/scratch/damagefx-root-2026-11-03` independently maps the goal pointers
and violence default. One earlier export configuration failed its required
raw-range name prefix and is retained as rejected evidence.

This also corrects the previous preparatory note: the request writes descriptor
words7/8, not11/12. The list's initial11 is recomputed from its present-row
prefix. See [effect format details](../formats/EFFECTS.md#native-damage-effects-animeyecandy).

Next is a genuine goal45 owner in the shared216-cell scheduler, with reversible
PC foreground allocation, source-derived animation/frame/cleanup behavior and
client presentation. It must share actual overlay storage with other effects
without borrowing the salve-only grant. The separate`459A30` status-effect tail
follows allocation. Complete hit publication/undo/retry, native damage pixels,
public ranged actions and active-flight persistence remain unaccepted.

The wider effect-consumer checks also exposed a pre-existing module-load cycle:
CurrentAid → ActorAnimation → World → item-spell backend → effect facade. The
literal pre-edit snapshot reproduces the undefined superclass failure. CurrentAid
now resolves the two defining ActorAnimation reader/assertion functions lazily,
matching its existing Native/World routes. Their genuine private-owner guards
remain in the defining module. Explicit Script-first and Spell-first entry
regressions accompany the existing SDK120 transaction test.

The Run success fixture now authors its NPC outside the tested diagonal before
MOB projection and admission. Its former placement occupied a required corner.
A separate case preserves that placement and verifies collision refusal without
advancing the accepted pose, native frame, or source offset. Engine collision
rules are unchanged.

`authority-native-attack-ray.test.cts` runs the four ordered attack-ray cases
through the Native scheduler in a redistributable authored world. The server
mints the planning image in the actual attack callback. The cases verify the
controlled PC target, a closed Portal, stale Ground rejection, late faults and
the committed Script Off override. The perception suite retains its separate
check that unauthenticated input leaves Ground and world state intact.

A read-only ray can hold Payload and scheduler receipts without staging an
actor write. Rollback checks these receipts to identify whether the World
candidate was still sealed or had already been undone. The regression injects
faults before and after World installation and verifies that the same ray can
run again with the original RNG, resources, poses and scheduler state.

The owned HP-capability publication fixture now runs the real Server
constructor and genuine empty-AI/terrain services. It observes actual audience
snapshots instead of a replacement snapshot method. Previously public ground
items retain only the approved lifecycle roster fields after pickup; spell
eligibility and held-item identities remain private outside that roster.

## Native damage animation (2026-11-03)

The declared Source profile can opt into the verified `AnimEyeCandy` catalog
with version 3 of `rules/OriginalSourceAttacks.json` and
`damageEffects: "rules/OriginalAnimEyeCandy.json"`. Earlier declarations keep
their previous behavior. The catalog stays separate from spell and SCR IDs.

`OriginalDamageAnimationGoal` implements the complete protected Goal 45 table,
including its distinct row-14 cleanup callback `431B20`. The World allocates a
real cell in the existing 216-cell scheduler, retains actual PC/Reference and
notification owners, and writes the existing seven foreground words. Allocation
and animation begin perform their separate empty-slot searches; no pending
reservation or eviction is invented. Updates read metadata for the current word,
preserve the begin interval, and retain native action-frame and double-clear
behavior. The PC effect uses its verified native scale and rotation zero.

The source word projection has a self-versioned version-2 representation with
an explicit damage catalog and a namespace/definition ID for each lane. Clients
render committed frames with normal or additive blending. They do not infer
frames or expiry from an event's age. The enclosing protocol remains unchanged.

The private Source10 workshop witnesses a bow hit with channels `[2,0,0,0,3]`,
HP 30 to 28 and Fatigue 30 to 27. Hit allocation, the first visible frame, and
actual native attacker cancellation each restore their full before-state on
undo and succeed on retry. The owned scene requests cancellation at an idle
scheduler boundary after its first hit, then observes frames 0 through 4,
foreground cleanup, cell retirement, a real paused server tick, and the actual
public overlay packet. Teardown releases the world and assets. This is an owned
one-shot scenario, not an unrestricted continuous-fire or retail-spawn claim.

External cleanup uses a separate private proof created by the actual Payload
cancellation operation. Selected-event mutation checks remain unchanged; a public
phase record or copied callback cannot authorize cleanup. The PC fidget loop
also uses the original headless no-local-PC voice branch and its existing
continuation kernel. Audio remains muted by the declared server policy.

The ordinary `459A30` status tail uses genuine PC spell flags and basic prototype
identity. Reached spell/magic branches still require their own owners. The archer's
repeat check now uses the admitted original inventory and ammunition cache
described below. Active damage/native
checkpoints, NPC-target reactions, death/critical/miss coverage, projectile client
images and an original-game pixel comparison remain subsequent work.

Private evidence: `local-data/test-results/2026-11-03-native-damage482.json` and
its run receipt; `local-data/research/2026-11-03-native-damage-animation/attempt2`.
The complete 512-byte Goal 45 table and every exported instruction are matched
against the protected executable. Failed diagnostic runs remain preserved.

## Declared archer ammunition and repeated release (2026-11-04)

The declared Source attack actors and their original Ammo inventory entries now
join the existing authoritative quantity/cache owner at startup. Enrollment uses
the actual captured NPC equipment content, Manager allocation and Ownership
record. A matching path, prototype, or copied metadata object does not grant
membership. Existing merchant, generator-copy and normal-birth ancestry keep
their separate checks.

The ammunition cache resolves each admitted actor's runtime ID to its stable
Source identity. Carrying-weight and native quantity reads use the actual Ammo
owner's same-transaction projection. Physical component validation compares
against the committed quantity while the proposed debit remains staged. Initial
unmanaged piles retain their immutable-only role. Saved carrying-weight reads
use the existing authenticated restore context.

Publishing a new projectile replaces the entity registry. Both retained fidget
and damage-animation allocations now renew their planning stamps from the real
allocation leases into that exact registry. Rollback restores the previous
registrations; publication retires the old stamps; effect release or world
teardown disposes the retained registration. This fixes the second release
invalidating an already-active damage effect.

The original NPC ammunition exemption remains in force for an NPC without a PC
leader. The declared archer's original 25-arrow stack supplies the repeat check
without an invented debit. This does not imply unlimited ammunition for PCs or
followers. Authored tests separately verify actual quantity debits and rollback,
including lookups through both actor identities.

The current one-shot scene revalidates complete Goal 45 playback, frames 0 to 4,
all seven foreground words cleared, idle cancellation undo/retry, an actual
paused server tick, the public overlay projection and clean teardown. Private
receipt: `local-data/test-results/2026-11-04-source-complete491.json` and its
matching run receipt. All four new managed-quantity/cache regression cases pass
in separate fresh processes.

The separate two-hit scene witnesses two real releases, with the first damage
cell still active when the second projectile registers. Both impacts undo their
full resource, Script/RNG, native, spatial, reference and overlay before-state
and succeed on retry. HP changes 30 to 28 to 23; Fatigue changes 30 to 27 to 26.
Two native damage cells coexist. The attacker is cancelled at an idle boundary,
then world teardown releases the still-active effects. Natural completion is
witnessed by the separate one-shot scene above. Private receipt:
`local-data/test-results/2026-11-04-source-repeat494.json` and its run receipt.

A third bounded scene applies and rolls back the second projectile registry
while the first damage cell is active, verifies the complete before-state, then
retries and publishes the same release. Private receipt:
`local-data/test-results/2026-11-04-source-repeat496.json` and its run receipt.

Full-map authority validation dominates these bounded scenes. Their passing
correctness checks do not establish real-time combat performance.

Active native combat saves, unrestricted public combat requests, NPC-target
reactions, death/critical/miss branches, original projectile client images and
Wine pixel comparison remain incomplete. The private Source10 workshop retains
its owned adjacent actor placement and explicit RNG seed; it is not a retail
spawn or full campaign acceptance claim.

Measured flag-validation costs, replay scope and remaining runtime bottlenecks
are recorded in [Native combat performance](ORIGINAL_COMBAT_PERFORMANCE.md).

The next persistence step now has a versioned native combat image and live
capture from genuine Source owners. An original-data bow scene round-trips
active Attack, fidget, projectile flight and visible Goal 45 damage state,
including a retired projectile without a live scheduler cell. Capture preserves
the installed world. The public save guards remain until the real restore
transaction can install and roll back these owners together. See
[Native combat checkpoint data](ORIGINAL_NATIVE_COMBAT_CHECKPOINTS.md).

## Failed shots and continuing projectiles (2026-11-04)

An autonomous original-data scene exposed two reached operations missing from
the live adapter. Failed Bow rolls call `4C82E0`, which reads current and maximum
weapon hit points when computing critical-failure chance. The new weapon helper
implements the noncritter branch: signed 32-bit `HP_PTS + HP_ADJ` for maximum,
then subtraction of `HP_DAMAGE` for current. It preserves the original repeated
type queries and field order, integer wrap and negative values. It does not
apply the critter HP formula or clamp damaged items to zero. The Source adapter
supplies the genuine currently held weapon's authenticated fields within the
current Script transaction; the helper grants no equipment authority.

When an arrow misses its original target, `4B2870` can query critters in its
current tile. The live adapter now supplies that temporary list through the
actual loaded Ground bucket, in its native order, with mask `0x18000` and the
ordinary `Destroyed | Off` exclusion. The original kernel reads death before
excluding the attacker and original target, and only then draws interception
RNG for eligible actors. Same-transaction Resources supply current HP. Opaque
list/node identities, Ground and allocation generations, actual live actors,
transaction lifetime and commit preflight remain checked. Both success and
fault paths release the temporary lists.

This enables a missed arrow to continue beyond the target in the selected
Source scene. It does not enable general NPC interception damage: a reached
unregistered critter or an impact outside the admitted attacker/player pair
still fails explicitly. Critical-failure effects, further projectile branches,
general NPC-target reactions and death/cleanup remain subsequent work.

Seven existing Ghidra function byte ranges for weapon HP and the failed-roll
caller match the protected executable. The projectile branch also uses the
existing byte-backed `4B2870` export and loaded-object ordering implementation.
No new Wine behavior or desktop pixel comparison is claimed.

The final focused selection has 46 passing cases, including exact HP read order,
overflow/negative values, invalid fields, lazy failed-roll providers, ordered
interception RNG, rollback, native AI and private desktop options. Two complete
12-frame original-data replays reach clock 24000, consume 23 native events and
tear down cleanly. Their chosen seed makes the first shot miss, leaving player
HP at 30; this result is separate from the previous witnessed hit scenes.
Private receipts: `2026-11-04-authority-focused1493.json`,
`2026-11-04-authority-baseline575.json` and
`2026-11-04-authority-baseline577.json` in `local-data/test-results/`.

Critical-miss context resolution and ordered critical-effect rolls are now
connected to the actual Source release, Special4/6 folds and Constitution reads.
The projectile retains its real recipient independently of the original Attack
target. Both selected bow-fumble branches complete original zero-length
retirement and public Save/Load; a fresh server also restores the saved state.
Fate consumption joins the same projectile transaction, including exact undo
before publication. The original Goal36 at-goal branch bypasses crossing damage;
no synthetic self-hit is added. General NPC damage and physical special effects
remain unfinished. See
[original critical effects](ORIGINAL_CRITICAL_EFFECTS.md) for the verified
control flow, machine-code evidence and remaining integration work.

## Declared NPC attack targets (2026-11-04)

Native input reviews can now select the already World-owned Source17190 NPC
as an explicit target. The module's private `OriginalSourceAttacks.json`
declaration uses version4: the version3 fields plus `targetIds`, currently
restricted to that one recovered NPC. The loader captures its actual actor and
held-item metadata before startup registrations. This declaration contributes
to content identity; it grants no damage, AI or animation writer.

The input review retains the target's actual initial-source Reference,
allocation, canonical resources, CurrentAid and inventory. Native target
validity, continuation, range, near-target and approach callbacks use this
selected target. The immutable ray image binds its destination handle to the
same active input invocation. The controlled PC remains the default target
for existing callers and keeps its separate sound, Fate and presentation roles.

The original-data scene verifies request apply/undo/retry, retained NPC target
identity through public save/load at registration and during an active
goals18/79/6 pursuit, expired input rejection and rejection of
foreign Proxy targets before supplier access. The target's canonical initial
HP is55 of58, with the original raw damage seed3 left untouched. The resource
profile name `original-npc82-68` is not its computed maximum HP.

On accepted production-clock frames, the scene enters native goals18/79/6
with that NPC's actual destination. The longer run retires the request without
moving the attacker or dealing damage. The NPC is33 tiles away on one axis;
the original greedy and weighted search entry gates allow32 and31 respectively.
Four cached Ghidra function bodies were rechecked byte-for-byte against the
local executable before attributing this no-path result to the distance gates.
The scene cannot witness close-range attack execution. This is
target/pursuit-input acceptance; successful NPC pursuit and weapon impacts
remain unverified. NPC projectile
recipient notification, AI threat/damage reactions and hit-animation ownership
still need their genuine runtime owners. Null-attacker SCRIPT60 damage is not
used to substitute for a weapon hit.

The existing twelve-frame player-target AI/native scene also reproduces its
accepted script, RNG, resource, scheduler and gameplay state. Four notification
records contain different UUID payload bytes for the player and projectile;
the Reference owner creates these modern identities from a fresh world
namespace. Their stable IDs, handles and all other saved DATA match. The raw
native-image checksum therefore differs between these world instances.

Private evidence: `2026-11-04-npc-target-source642.json` and
`2026-11-04-npc-target-pc641.json`, plus their run receipts in
`local-data/test-results/`. Earlier successful target/request checks remain in
the Source636/638/639 receipts.

### NPC selection and animation execution

Attack selection, facing, begin-animation and repeat-animation adapters now
retain the actual selected target instead of replacing it with the player.
Weapon-effect content reads use the same active target input scope. The
attacking NPC retains its existing exclusive Native pose/animation writer.

Selection's original `45DDA0` PC-leader query now reads the actual Social/Party
candidate. Its retained proof participates in preflight and is released on
publication or rollback. The original-data Source643 scene witnesses this
read, commit/undo/retry, unchanged world state, and the existing pursuit
checkpoint lifecycle. A non-null NPC target leader still requires its separate
execution role and faults explicitly; it is not treated as leaderless.

The NPC branches of attack selection/facing/begin/update are compiled and
covered by their numeric-kernel regressions, but remain unwitnessed in the
original-data scene because of its distance. They are not NPC-hit acceptance.
Release, projectile recipient notification, target damage/threat and target
hit-animation owners remain unfinished. Long journeys need an owned navigation
layer that supplies reachable local legs; increasing the original search gates
would change the recovered engine behavior.

The player-target Source644 replay exercises the existing selection, facing,
begin/update and weapon-effect path and matches Source641's script, resource,
RNG, scheduler and remaining native DATA. Only the same two world-specific
ObjectID UUID payloads differ. This is a player-path regression check, not an
NPC hit witness. The production build and91 isolated regressions pass.

Private evidence: `2026-11-04-npc-execution-source643.json`,
`2026-11-04-npc-execution-pc644.json` and their run receipts;
`npc-attack-execution-root-2026-11-04/primary1627.json` under `local-tmp/scratch/`
records fresh executable-byte checks for `42B9C0`, `4280D0`, `41F840`, `41F9F0`.

### Read-only NPC effect HP during pursuit

Continuing the genuine saved NPC pursuit exposed a new original ray candidate:
human guard prototype17098, MOB `G_AF727474_2434_11D4_8F1D_00E02920220C.mob`,
at `[84159,90219]`. Its original ordered effects are80/cause2 and64/cause0.
Effect80 adds ST2, among other modifiers;64 is empty. The earlier no-modifier
life reader correctly refused this candidate instead of assuming it alive.
Ray failures now include the captured stable source key and original handle.

The Resource planning reader can now calculate read-only HP from supported
immutable Source effect rows. It preserves repeated effects, cause identities
and category separation, using the existing original effect parser and resource
arithmetic. ST/WP/level are folded and bounded before the derived HP maximum;
the separate `maxhps` fold follows. Percentages precede additive adjustments,
and current HP keeps signed32 subtraction and the below-one death rule.
Both native wrappers include innate causes. These reads create no persistent
resource/effect owner, fatigue state, damage permission or `combatLife` field.

The admission retains the actual initial allocation, immutable loader documents
and current raw HP/stat/prototype checks. Canonical actors continue to use their
candidate resource state. Unsupported grammar, unsafe reached division, sparse
effect holes, mismatched cause slots, nonzero poison and poison modifiers stay
unavailable. A malformed unrelated row does not prevent other actors' life
capture. Empty definitions retain the previous no-effects reading profile.
No checkpoint or protocol format changes are needed for these transient reads.

Original-data Source676 reads the guard as HP54/54 without enrolling it, rolls
that read back with an unchanged world, and resumes Source672's unedited public
checkpoint. The former failing ray now succeeds. Actual movement reaches
`[84140,90218]`, offset `[-18,-5]`, native clock216000, retaining goals18/79/80,
the same William Radcliffe target and target HP55. It saves through the public checkpoint
API and tears down cleanly. This is a collision/pursuit witness; NPC weapon
release and impact remain unfinished.

Source677 then starts a fresh server, restores that checkpoint unchanged, and
continues to `[84141,90218]`, offset `[0,0]`, native clock236000. The original
approach child completes and the next child is scheduled through the real
scheduler; the saved stack remains18/79/80. The same guard54/54 read and target
HP55 are preserved. Both source scenes pass, as do62 isolated resource/effect
regressions and TS7 checking.

Private evidence: `2026-11-04-npc-native-progress676.json`,
`2026-11-04-npc-native-progress677.json` and their run receipts,
`2026-11-04-npc-life1672-focused.json`, and
`npc-native-release-root-2026-11-04/primary1670.json` under `local-tmp/scratch/`.
The primary receipt matches fifteen cached Ghidra function bodies against the
protected executable, including HP/death, stat caps, effect parsing and folds.
No new Wine behavior or client-pixel acceptance is claimed.

### Native movement invokes original tile scripts

The saved pursuit reached the real tile `[84154,90218]` and initially refused
its nonempty script hook. SEC `88181048705.sec`, original sector `[1409,1314]`,
contains script1654 (`DocNewStandTile`) at node9/location3754, with flags and
counters0. The script checks NAME6560 (Doc Roberts). The actual attacking NPC
has NAME6569, so this original invocation returns through its unmatched branch.
The engine now executes that compiled original module at the crossing.

The Native check phase captures the actual tile/header, actor allocation and
world bindings. Its refresh phase invokes the copied header after the genuine
LOCATION/OFFSET write has been staged, before position-cache invalidation.
ScriptEngine receives the same parent draft. A private, scoped ScriptObject
view exposes the crossing's actual pending position; it does not move or clone
an Entity. Both the view and tile invocation independently authenticate the
real Native crossing owner. Preflight/undo assertions never execute scripts.

Tile globals, copied-header dirty markers and movement commit or roll back in
one transaction. Multiple tile calls in the same draft share a marker candidate
while receiving fresh copied headers and invocation locals. Native `4C0980`'s
original-header writeback behavior is preserved: a changed copy dirties the
tile, and its original header remains the next invocation's source.
RunDefault/SkipDefault do not veto the already-permitted movement. Unsupported
script effects still fault; this does not implement every original script opcode.
Copied-header calls also restore the caller's diagnostic scope, while errors
inside the callee retain their original script/row attribution.

Equipment notifications now retain the selected NPC target through the actual
active Source input scope. PC combat-mode/music writes retain their PC role.
The first item-spell sentinel10000 and genuine held-item partition checks remain
required. NPC target worn lookups return the first authenticated matching item;
the real William Radcliffe target currently has no inventory, and all nine worn slots are
verified absent. A populated NPC target armor lookup has no new scene witness.
NPC begin/release execution is still unverified at this cut.

Source683 replays Source681's unedited checkpoint through the former tile fault,
crosses the tile and saves at `[84154,90218]`, offset `[8,7]`, clock396000.
Source684 starts a fresh server, restores that checkpoint and continues to
`[84157,90218]`, offset `[0,0]`, clock432000, retaining goals18/79/80 and the same
William Radcliffe target at HP55. Both scenes tear down cleanly. The114 isolated tile,
attack-animation and Source-boundary checks and TS7 checking pass.

Private evidence: `2026-11-04-npc-native-progress683.json`,
`2026-11-04-npc-native-progress684.json`, `2026-11-04-npc-tile1688-focused.json`
and their run receipts. `npc-native-equipment-root-2026-11-04/primary1687.json`
records eight whole cached Ghidra bodies freshly matched to the protected PE,
including `43E770`, `444270`, `4C0980`, `4CBD40` and `4649C0`.
Checkpoint schema65, native image3 and protocol23 are unchanged. Weapon release,
NPC damage recipients, client pixels and responsive performance remain unfinished.

Source686 repeats the original tile crossing on final API1689 after the complete
production rebuild, using Source681's unchanged checkpoint and the reference
dataset's frozen script manifest. It crosses to `[84154,90218]`, offset `[-16,-5]`,
clock388000, saves and tears down cleanly. Source684 remains the deepest accepted
pursuit checkpoint; Source686 is an independent tile replay.

The copied-header diagnostic fix also changes the bundled SDK. Production228
therefore refreshes all2411 compiled script hashes, while editable TS, symbols
and original SCR provenance remain unchanged. The real NodeScriptLoader validates
old/new products, executes the newly compiled1654 module in an owned smoke test
and verifies that different compiled content rejects an incompatible script save.
The reference dataset and its frozen modules are unchanged; save identity checks
are not bypassed. Private product evidence is `products1692.json` in the same
scratch root, with `2026-11-04-npc-tile-build228.json` in `local-data/test-results/`.

## NPC pursuit across sectors and attack initialization

Source688 continues the unchanged Source684 checkpoint across runtime sector
`[1314,1409]` into `[1315,1409]`. The original `43E770` selects position-refresh
mode2 at this boundary. Its actual NPC family16 skips the PC-only jump and
`4F2330` sector notification. After the real tile Use, `4D9590` reads the same
draft's canonical render147 prefix: bit31 is set, so the original body returns
before reading or synchronizing light slots. The engine now binds this branch.
An unset bit still requires an ordered slot/node synchronization producer and
fails explicitly; empty Source light slots never grant a substitute no-op.

The existing physical placement, Source Ground and light movement participants
handle the sector change in the same transaction. Source689 freshly restores
the crossing checkpoint and verifies destination tile and sector membership,
absence from the old sector, Source Ground pose/art/offset, and canonical light
state. Pursuit reaches `[84163,90219]`, centers, and transitions from goals
`18/79/80` into attack goal19 against the same William Radcliffe instance.

Combat initialization also supports this selected NPC target. The actual active
Source invocation authenticates world music writes; `pcCritterFlags` remains
restricted to the real PC target. Original `41C4D0` starts music for the NPC
attacker independently of its target family. The headless audio policy still
uses the original disabled-audio guards and preserves the original RNG draw.
The established PC pair retains its existing read set; only the additional NPC
music role borrows the active target view. Adding that read to PC music too
made the twelve-frame replay exceed its existing CPU ceiling (Source695).
Source697 completes under the unchanged cap and matches the accepted PC641
gameplay/RNG/native data outside the same four modern UUID payloads.
Source692 executes six normal animation ticks from Source689, verifies NPC
combat mode, reset equipment-trigger handle, unchanged PC flags and target HP55,
then saves at clock522000 and tears down cleanly.

Source694 restores that attack save and reaches the explicit unsupported NPC
weapon-release boundary at `42A630`. Exact before/after images distinguish the
already committed common clock, selected event, next animation frame and VM
cursor from the refused release. Resources, Script data/RNG, references, Ground
storage and position remain unchanged. This is a negative boundary diagnostic,
not a successful attack or a claim that an entire server tick rolls back.
Source693 preserves the earlier overly broad whole-tick comparison failure.

Four new focused cases exercise populated synchronized lights, common-frame
commit/undo and late failure, unsynchronized/caught faults, forged inputs and
canonical ABA rejection. The wider selection includes173 isolated light,
position-refresh, combat-mode, tile-script, attack-animation and Source-boundary
cases. Private run receipts are `2026-11-04-npc-native-progress688/689/692`,
with final-code checks `2026-11-04-npc-sector1710-focused.json`,
`npc-sector-types355` and `npc-sector-build230` under `local-data/test-results/`.
Source698 repeats the six-tick attack initialization on final API1709. After
the production build, Source699 saves at the existing time-slice bound just
before the sector boundary; Source700 resumes that exact checkpoint and verifies
the crossing and physical/Ground/light coherence without increasing any limit.
The scratch root
`npc-native-release2-root-2026-11-04/primary1702.json` freshly byte-matches eleven
cached Ghidra bodies to the protected executable, including the sector, light,
NPC combat-mode and disabled-audio branches.

Checkpoint schema65, native image3 and protocol23 remain unchanged. NPC release
still needs target-specific skill, armor, lighting, projectile, damage and hit
animation owners. No NPC weapon hit, general combat, Wine pixel parity or
responsive-performance acceptance is claimed.

### Selected NPC weapon release, perception and projectile recipient

The next increment binds the selected NPC defender's release inputs. Its armor
uses admitted raw AC, racial effective Dexterity, separately folded stat10 and
outer armor effects, and the first native item in each of slots1000..1008.
The PC keeps its existing progression and armor reader. Missing initial NPC
AC/Dexterity projection cannot acquire this role later. Source item identity,
allocation and reciprocal ownership still close independently. Inventory reads
are invocation-scoped: native allocation finalization legitimately replaces its
candidate owner table, which is not an immutable Source field.

`OriginalCritterPerception` translates4AF260/4AF470,4AF240 and45EFF0: lazy
incapacity/invisibility/facing gates, signed concealment arithmetic, bounded
range, signed64 distance and actual sight/sound paths. The Native adapter joins
the actual defending NPC and attacking NPC with the existing Editor geometry
owner. It requires the attacker's committed physical pose prefix. Concealed
Prowling skill evaluation and minimum-PE invisibility handling still require
their own adapters; they are not replaced by invented values. Hearing index0
uses the exact same-table-cell subtraction, not a guessed hearing radius.

The projectile retains its original recipient independently of Attack19.
Registration, continuation and installed roster checks now allow the exact
world-bound Source NPC target alongside the existing PC and provenance-checked
critical self-recipient. The checkpoint DATA codec checks saved handle and
notification coherence; it grants no live actor role. World restore rejects an
unrelated recipient before body reconstruction and rechecks genuine installed
Reference allocations afterward. Checkpoint schema65/native image3/protocol23
are unchanged.

Source705 witnesses three normal250ms ticks from the unchanged Source698 save:
the bow releases `authority:projectile:1`, which advances from84163,90219 to
84164,90219 with offset−1,0, preserving William Radcliffe's genuine recipient handle,
weapon identity and animation state. The live projectile saves at clock528000
and teardown is clean. No pose, RNG seed, reference assets or execution limits
are changed. Source707 restores that save and reaches the next explicit
`4A9650 NPC target flag writer` boundary during impact notification. NPC damage,
hostility/reaction, hit animation and projectile retirement are not accepted by
this evidence. William Radcliffe remains at55/58HP and50/50FT. The entire Server tick is
not an atomic transaction; this boundary does not claim that earlier clock or
animation microsteps roll back.

Focused coverage includes NPC armor admission/descriptor rejection, racial DX
bounds, independent armor folds, perception gate order and arithmetic, and
checkpoint recipient/notification coherence. Private receipts use
`2026-11-04-npc-native-release70*` in `local-data/test-results/`. The private root
`npc-native-target-release-root-2026-11-04/primary1733.json` freshly byte-matches
thirteen cached Ghidra function bodies against the protected executable.
This increment adds no Wine pixel comparison or desktop gameplay acceptance.

Final API1757 repeats the release in Source718 and restores its exact Native
image in Source719. Redirecting that saved projectile's coherent handles and
notifications to another genuine NPC is rejected before body reconstruction;
resources, Script state/RNG, references, Ground and Native state stay unchanged.
Source720 repeats the impact boundary. Its twelve exact before/after differences
are the accepted clocks, event selection and committed projectile VM cursor.
The failed reaction operation rolls back pending projectile destruction and
motion; resources, RNG, actor words, combat state and projectile body are equal.

PC715 reached the existing CPU ceiling after eleven healthy frames. Frozen
prior API1709 completes twelve frames in control716 and matches the accepted
baseline. Returning the recipient identity already resolved by the mandatory
context check avoids extra full Source reviews in the new adapter; all existing
operation and Reference validation remains. PC717 completes twelve frames under
the same caps and matches PC641 outside exactly64 modern ObjectID UUID bytes.
This is deterministic behavior evidence, with no real-time performance claim.

Final259 isolated checks, TS7 types363 and production build234 pass. All2411
script modules compile strictly; the five manifests, two SDK bundles and2400
retail editable source/symbol files retain their prior hashes. The private
`engine-current1768-state321` receipt records this increment and its next genuine
checkpoint. NPC impact reactions, weapon damage and hit animation remain open.

## Source projectile traversal and current NPC credit

Original `4B2870` calls rotation `4B8D50`, then the `43FDC0` wrapper with
literal flags13 (hexD). That wrapper preserves the original direction during
`43FE00` diagonal recursion. The existing spell-ray implementation supported
flagsC/1C; flagsD adds immediate blocking by a closed, undamaged Portal before
its projectile-cover flags. Bit8 already bypasses mover-specific Portal
permission, so this selected path does not query or impersonate a critter mover.
Actual Portal state, damage-frame laziness, window rules, live-critter cover,
direction order and query cleanup retain their original behavior.

The live projectile adapter now uses the existing native rotation helper and
the extended traversal kernel. Its temporary queries come from the actual
Source Ground loaded links with masks 3/3801F and Destroyed/Off exclusion 3.
It does not use Editor occupancy sorting or borrow an active Attack planning
capture for a projectile callback. Every row retains its Reference/incarnation,
Ground generation and consumed scalar facts. Reached Wall Spell flags and
Portal state use captured methods of the genuine Editor Source owner; reached
critter life uses Resources. Immediate and commit-preflight checks reject stale
rows or providers. Temporary query capabilities are released on success/fault.
A source-only or unregistered obstacle does not acquire an impact writer from
these read-only queries; unsupported impact owners still fail explicitly.

The unchanged genuine Native6 flight previously stopped at clock 758000, first
projectile event383. Current code commits that same crossing and continues its
original schedule. Without editing the checkpoint or cancelling a projectile,
projectile2 reaches NPC impact at clock 762000: HP 55 -> 51, fatigue 50 -> 49 and
XP pool 160 -> 151 (credit 9). Its same-draft getter reads the candidate pool.
The next unfinished immediate NPC AI/item/spell tail faults; that operation
rewinds exactly, while 84 earlier committed host operations remain intact.
A complete NPC weapon hit is still unverified.

The final selection has 388 passing named cases, including the three new flagsD
door/window/cover/cleanup regressions and existing geometry/ranged kernels.
Strict TS7, production 250, current nondefault-pool save/load/late restore rollback
and the existing original-NPC scripted damage/healing fixture pass. Native6,
outer checkpoint 65 and protocol 23 remain unchanged. Four full cached Ghidra
exports match 1,568 instructions in the protected executable. Private receipts
are `2026-11-05-projectile-traversal-*` under `local-data/test-results/`;
the state331 archive retains the exact current inputs. No new Wine, desktop
visual or real-time combat claim is made.

## Later Native7 miss continuation

The committed defender melee miss now resumes the public server clock. Its
later projectile traversal can read verified HP for genuine unbound initial
Source NPCs through Resources, without granting them mutable combat ownership.
The readonly pin is independent of another actor's canonical HP changes in the
same transaction. Projectile miss/range-expiry item-spell notifications now use
the actual final projectile tile; hit notifications retain the actual impact
target tile. The first fourteen public 16 ms frames pass. Standing now commits
with original timing and the NPC repeat check runs; the next explicit
boundary is the defender's `42B090` root cleanup, so a full combat lifecycle
is still unverified. See [Native melee AI](ORIGINAL_NATIVE_MELEE_AI.md).
