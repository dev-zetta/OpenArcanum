# Authoritative corpse inspection and loot

The selected original NPC defender exposes a corpse inventory after its real
death result and completed corpse presentation. A player can approach it and
take native Gold plus reviewed, unworn Food, Generic and Written goods. The
same goods can be retrieved after corpse expiry spills them. Other NPC
inventory cohorts and equipment remain unfinished.

## Server and client flow

`CorpseInteractions` receives its actual Server constructor token and retains
the real corpse, World/Input/Native, Resources, Gold, Ownership, Ground and
References services. Every later access authenticates that same factory tuple.
A type name, negative HP, Flat flag or public lifecycle packet cannot create
loot authority. Living, falling, hidden, off, destroyed or expired targets do
not supply a usable corpse action. A bound Use hook is explicitly unsupported
rather than silently ignored.

The modern Use intention plans a walk to a cardinal neighbor. Its pending
action retains the actual target allocation, world context, pose and private
inventory signature. Arrival rechecks these facts and range. Inspect and Take
also recheck range; an approach is not permanent permission to loot remotely.
Put and corpse Take All are refused. This is a modern authoritative UI
policy, not verified original inventory-window timing or range parity.

The public inventory-target channel contains only a `kind: 'corpse'` summary,
label, location and usability. The underlying entity remains an NPC. Contents
and quantities appear only in the requesting owner's inspection/transfer ACK.
Observer commands and stale transfer revisions are refused. Take runs the
existing native Gold removal, merge, script hooks, cache and lifecycle writers
inside their shared transaction; it never directly edits an item parent or
inventory list. The source actor and original MOB/PRO metadata remain intact.

The client validates a corpse target against the corresponding completed,
undestroyed NPC lifecycle and location before projection. Its actual retained
Manager lease also has to remain current. Dead NPCs remain unavailable to
living-actor actions. The inventory pane identifies the corpse separately and
offers Take without Put, including after inventory refresh. Expiration and
restoration remove stale inspection state. Private replies from an earlier
script epoch, world or session cannot reopen old corpse contents after Load.

Protocol version 31 distinguishes the new interaction contract. World 73,
Native 13 and rules 106 retain their existing saved data meanings; no persistent
field was added or reinterpreted. Current rules 106 checkpoints are loaded unchanged,
without relabeling data or moving the player to satisfy a test.

## Verification

The actual 3,420-entity replay begins at the saved corpse produced by the
original bow/death/fall sequence. The explicitly owned one-HP setup for that
earlier encounter is documented in [NPC gold](ORIGINAL_NPC_GOLD.md); this does
not establish a natural full-health player kill or player XP.

`player-loot-walk5185`, `walk5192`, `walk5193` and `walk5194` move the PC through
real owner movement commands, from `[84132,90220]` to `[84164,90218]`. The final
corpse Use approach completes normally. Intermediate fresh-process checkpoints
are taken only at genuine native idle boundaries. Out-of-range and observer
inspection return no private contents. No source coordinates or saved fields
are edited to reach the corpse.

`player-loot-fault5219` runs an owned incoming-Gold Destroy2 fault after native
merge staging. Both balances, reciprocal ownership, the NPC cached handle,
shared data, RNG and exact private death result roll back; the command world
remains healthy. The injected failure is an expected private RPC rejection,
with no scheduler shutdown or unexpected log diagnostic.

`player-loot-take5206` uses current Source. The real Take command merges 125 Gold
with the PC's existing 400, leaving 525 and an empty visible corpse. Warm
Save/Load preserves that state. An earlier-state restore then performs actual
one-day corpse expiry; the same neighboring player picks up the spilled 125
through the production Pickup command and native merge. That state also
survives warm Save/Load. `player-loot-cold5201` independently cold-loads looted
and expired/picked checkpoints, then a genuinely living checkpoint. The living
NPC keeps 125 Gold but exposes no corpse target or inspection.

Private receipts reside in `local-data/test-results/2026-11-09-*.json`, each
paired with its `-run.json` source-hash/process cleanup receipt. Normal passing
scene runs have zero diagnostics and clean teardown. Client tests exercise
the actual Manager/lifecycle and ClientEngine methods with controlled replies,
including an old-epoch reply that previously reopened the pane. This evidence
does not establish GPU pixel parity, interactive desktop acceptance, original
inventory GUI parity, multiplayer corpse permissions or measured performance.

The final regression receipt `player-loot-regression5216` records 352 passing
tests across 19 files in 21 fresh processes, with no skips. All local socket
cases passed outside the sandbox in three sequential groups under the same
focused memory/time limits. Strict TS7 engine and new client-test checks pass.
Production engine, desktop and UI builds also pass; the UI retains its existing
vendor-script and bundle-size warnings. This is component build acceptance;
the aggregate repository type gate and legacy script compiler remain unresolved.

## Ordinary NPC goods

The selected recipient retains its original byte-backed empty MOB/PRO
inventory. Newly acquired ordinary goods use the actual same-world item Source
host, allocation, inventory ART geometry and effective weight. Gold keeps its
independent cache and zero-weight path. Native insertion checks the current
counted list, capacity and grid, then authenticates the actual link, Social
CheckWield and common inventory completion in their original order. Reached
encumbrance-tier transitions still require their own speed/effect owner and
are refused by the insertion path. No worn-item or weapon fields are granted.

Native target worn/encumbrance readers can retain these acquired allocations
and consume their genuine weight. They do not treat the goods as initial NPC
equipment. Corpse Take uses the existing native whole-item transfer, including
permission hooks, removal constraints and reversible ownership changes.

NPC expiry can now register a newly created junk pile while retaining its
genuine completed death. A due type26 focus callback may finish earlier in the
same frame. The World records only the exact private before/after chain from
authenticated focus dispatch/discard operations; registration preserves its
death result, goal, killer and corpse presentation, plus the existing native
payload/common-allocation checks. A public lifecycle packet cannot create this
permission. This fixes the reproduced NPC spill registration failure.

The client keeps Put disabled during later snapshot availability refreshes;
that refresh previously re-enabled it. A failing client regression reproduces
the issue before the fix. The inventory pane also excludes corpse Take All,
including after Gold has been removed from an ordinary-only inventory.

`npc-corpse-items-mixed5242` transfers genuine Written, Generic and Food Source
objects through native services as explicit owned setup. Gold Take moves 125
into the existing 400-Gold PC pile while preserving all three goods. Actual
individual corpse Take then moves those same allocations to the PC. Warm
Save/Load preserves both the held and looted states.

`npc-corpse-items-expiry5241` reads all nine Native target worn slots and actual
encumbrance with the goods held. A late production Take fault restores item
ownership, Gold, scripts/RNG, Social, References, Ground, Resources and the
exact private death result. Real one-day expiry spills all three goods and
Gold; owner Take/Pickup retrieves the goods through the native pile/ground
paths. Both states survive warm restoration. Four independent
`npc-corpse-items-cold5245-*` processes load the held, looted, spilled and picked
checkpoints. Each passing scene records zero diagnostics, clean teardown,
unchanged inputs and no remaining process group.

The retail NPC's original inventory is empty. These checks do not claim natural
retail loot, campaign acquisition, an alive populated NPC kill or NPC equipment
coverage. No original source inventory or saved coordinates were edited.
World 73/Native 13/rules 106 and protocol 31 retain their existing field meanings;
the additional item types use existing ordinary-item capabilities and saved
ownership fields, without relabeling checkpoints.

The final ordinary-goods regression receipt `npc-corpse-items-regression5253`
records 559 passing tests across 28 files in 30 fresh processes, with no skips.
The refreshed client file includes both ordinary goods and the reproduced Put
refresh bug. Strict TS7 engine/test checks and production engine, desktop and
UI builds pass. Earlier expiry diagnostics are retained as failed evidence;
they are excluded from the passing replay results above. The aggregate type
gate and legacy compiler remain unresolved.

## Subsequent work

General NPC inventory sources and worn/protected equipment, additional death
profiles and party relationships, scripted corpse Use, bulk native Gold,
player kill credit and full native player combat remain incomplete. Aggregate
repository typecheck and protected legacy script-compiler blockers remain
separate from the component builds and bounded runtime checks.
