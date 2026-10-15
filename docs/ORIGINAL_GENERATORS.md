# Original NPC generators

The generator policy, real ECS copy transaction and client presentation
foundation are implemented and tested separately. **Live authority admission is
not wired yet.** Current world checkpoints and protocol remain schema 22 /
rules v28 / protocol 6. The new generator's version 1 state is not part of those
world saves, and no generated merchant appears through the normal client yet.

## Source behavior

`OriginalGenerator` decodes the packed NPC generator field separately from the
shared group's alive counter. Original flags select day/night, off-screen
activation, Spawn All and Ignore Total. Ignore Total bypasses the lifetime limit
and leaves the source total unchanged. The original eight-entry DateTime table
ranges from one game second to 360 game days. Initial NPC scheduling uses the
native nearest-player distance, clamped to 30, with a 250–5,000 game-ms delay.

The current class admits one isolated reviewed group 14 with maximum concurrent
one. It preserves the exact seed tile, without randomized placement. Every due
check reschedules from the current saved game clock, including gated checks and
ordinary duplication failure. The host must supply time of day, disabled state,
the actual source-art rectangle and visibility bounds. A single viewport follows
the original gate; `approved-interest-regions-v1` is an explicit server policy
extending it to all approved observer regions for the multiplayer architecture.
It does not treat a client-supplied rectangle as authoritative.

State belongs to the world instance. Birth identities derive from source/content
identity and sequence; saved state preserves declarations, counters and deadlines.
Checkpoint validation checks those facts, while the host must additionally
verify actual living copies and retained identities. Killed-copy notifications,
multiple seeds sharing a group and randomized placement remain unfinished.

## Copy transaction

`OriginalNpcCopyEcs` stages a real NPC and all seven immediate children using the
actual pooled Manager. It checks complete resolved source documents, exact
component sets, prototype coverage, source identity and loaded tile/sector
geometry before registration. The caller must separately verify the original
catalog, input hashes and supported initialization branch through `reviewSource`.

The copy preserves these native distinctions:

- Dense inventory list order and native equipped/grid locations are separate.
- Children keep their source world coordinates and signed screen offsets.
- Children receive Dynamic; the NPC receives Dynamic and Generated while losing
  Generator, Off and Invulnerable. Day/night standpoints become the birth tile.
- Inventory entries point to copied children and each copied parent points to
  the new NPC. Cached Arrow identity still points to the seed's original Ammo.
- Substitute stock remains shared. Effects, source art and arrays are copied
  without reapplying effects, selecting guessed equipment art or invoking normal
  insertion/equipment hooks. Attachment slots retain code IDs, flags and counters.
- Wading comes from explicit source tile metadata, rather than an assumed flag.

Registration, reciprocal fields, tile buckets and sector registries form one
reversible participant. Publication follows the enclosing transaction; an
observer error after publication cannot make it reversible. Failed attempts
release their object/component pools and reserved IDs. The caller composes AI
scheduling, attachment installation, ownership and generator state before
publishing. `assertApplied` checks this birth transaction; normal later gameplay
needs separate stable-lineage and mutable-state validation.

The converter now retains four Ammo-cache aliases and the NPC's substitute-stock
reference, preserving omitted versus explicit null fields. Census closure checks
resolve their real paths and target types. An Ammo cache can legitimately target
an object outside the copied inventory; conversion does not repair that target.

## Client presentation foundation

`ClientGeneratedNpcs` validates a complete retained birth roster containing
`id`, `sourceId`, `templateHash`, `mapId`, `location` and `off`. A rewind retains
the identity with `off: true`; later activation reuses it. The template hash is
checked against a deterministic local Base/Visual whitelist. Inventory, caches,
stock, reactions, scripts and server AI state never enter that presentation copy.
The original source visual is retained literally, including reviewed artwork
fallbacks; gameplay race does not imply a replacement sprite.

`Manager.stageNpcPresentation` allocates only Base/Visual on a standalone
render-only host, without inheriting private components from the source NPC
prototype. Static managed NPCs and generated NPCs share candidate tile buckets
and sector maps, preventing one projection from overwriting the other's moves.
The caller commits static placement, generated placement and item placement as
one accepted snapshot, then publishes. Rejected births dispose their allocations.

ClientEngine still needs protocol integration, candidate identity validation,
sprite reconciliation, travel and published-session teardown. Unit tests of this
foundation do not establish rendered acceptance or a live network birth.

## Evidence and next integration

The private original-source witness creates the actual eight-object graph using
the real Manager and checked original templates/sector surfaces. It verifies
source preservation, exact coordinates/offsets/worn slots, the external Arrow
cache, shared stock, independent arrays, complete publication, rollback/pool
cleanup and deterministic fresh-manager identities. Original MOB/PRO/SEC and
ART facts also establish the same-tile branch, absence of a tile Use binding,
empty lights and the Wading result. Read-only executable exports establish the
corresponding copy, scheduling and initialization branches. These checks do not
establish Wine gameplay parity or a live original merchant.

Next, bind the source opt-in and expanded catalog to the authoritative scheduler,
prepare ownership/attachment/AI services against candidate births, save the
retained graph and timers together, and connect the public projection to
ClientEngine. Then witness native visibility, pause/idle activation, same/fresh
host restoration and observer privacy. Merchant dialogue and guarded purchases
remain a subsequent gameplay acceptance step; see [barter](BARTER.md).

## World admission boundary

Birth must expand one candidate object universe across all authoritative services.
The current ownership ledger captures its owners and non-Gold items at world
construction; ScriptEngine fixes attachment identities; original script bindings
and heartbeat rosters, AI brains and social/conversation speakers also use
construction-time catalogs. Registering the copied ECS objects alone cannot make
that graph usable or restorable.

Introduce retained birth records separately from active placement. Prepare the
new NPC, its seven items, reciprocal ownership, attachment state, initial AI
schedule and generator counters against the same candidate registry before any
participant publishes. Snapshot validation must use that registry throughout,
including item/cache targets and timer targets. Restore before a birth must
retain its canonical identities as inactive, while replay reactivates those
identities without allocating duplicates. A stable-lineage check must tolerate
permitted later changes to inventory, health and location; the copy adapter's
birth-time equality check is not that ongoing contract.

The copy participant must expose its exact prepared registry to those services;
the existing AI capability for additive Gold objects is insufficient for an NPC
and seven non-Gold items. Checkpoint preparation also needs the combined candidate
owner/item universe before currency validation. Register copied script slots
without inventing a heartbeat or running creation hooks. Generic NPC initial
scheduling must remain distinct from Sogg's follower controller.

Playable merchant admission then needs prepared social/speaker registration and
runtime-to-source name resolution. Reconstructing the social/conversation services
after a birth would reset existing party and reaction state. Original dialogue,
stock/Gold/grid handling and the trade continuation require their own acceptance.

Only after those services accept and restore the same graph should world saves
and the network protocol include it. Client acceptance must merge candidate
static/generated NPC placements before validating combat/script identities,
then reconcile sprites, travel and teardown. Do not bootstrap an eager visible
Gaylin or reinterpret the hidden seed as a live speaker to bypass the original
initial delay and off-screen gate.
