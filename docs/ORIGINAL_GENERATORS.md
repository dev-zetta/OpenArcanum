# Original NPC generators

The authority now composes generator state, real eight-object copies, ownership,
script attachments and a public client roster. Current checkpoints use schema
23 / rules v29; protocol 7 requires `generatedNpcs` on every snapshot. Worlds
without a reviewed source opt-in send empty template and object arrays.

**Retail activation remains disabled.** The expanded source map currently stops
at ART key 9194 when using the older unpacked MES layer. Read-only inspection
confirms the installed `arcanum1.dat` supplies that key and both actual ART files.
Seven relevant metadata files differ between the supplied layers; rebuilding the
private map with explicitly bound installed VFS metadata remains pending. Generic native first-AI processing is
also unfinished: the coordinator preserves its deadline and reports
`UNSUPPORTED_ORIGINAL_AI` when reached, causing an orderly authority shutdown.
It does not silently replace this behavior with idle or follower AI. No rendered
retail generator birth, complete merchant dialogue or playable purchase is claimed.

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

ClientEngine now integrates the mandatory roster, validates identities against
the complete candidate registry before acceptance, reconciles sprites through
travel and waits for pending atlas work before returning pooled components.
Unit tests do not establish rendered retail acceptance or Wine parity.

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

The optional `rules/OriginalGenerators.json` descriptor requires hashed original
MOB/PRO/SEC/MES/ART inputs plus complete independently checked runtime aliases.
The authority reparses those bytes with the same native readers as the converter.
It verifies actual loaded source entities and hashes only the public Base/Visual
template. A hash alone does not authorize a source or expand capabilities.

The current server's approved interest policy is one fixed 1280×900 screen region
following the controlled actor; observers share it. Its source rectangle uses the
verified original ART frame and hotspot. This explicit multiplayer policy is not
a claim that arbitrary client camera viewports match the original game. Idle ticks
consume the saved, pause-aware script clock. Source day and night gates are both
enabled in this reviewed profile.

Next, resolve the missing source ART through original lookup behavior, implement
native generic first-AI processing and witness retail visibility, pause/idle
activation, same/fresh-host restore and observer privacy. Merchant dialogue and
guarded purchases remain subsequent acceptance steps; see [barter](BARTER.md).

## World admission boundary

Birth must expand one candidate object universe across all authoritative services.
The current ownership ledger captures its owners and non-Gold items at world
construction; ScriptEngine fixes attachment identities; original script bindings
and heartbeat rosters, AI brains and social/conversation speakers also use
construction-time catalogs. Registering the copied ECS objects alone cannot make
that graph usable or restorable.

`AuthorityNpcBirths` keeps retained birth records separately from active placement.
It prepares the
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

World saves include `originalGenerators: null` without the opt-in, or the kernel
and retained declarations with it. NPC and Gold restores share one Manager
registration candidate, ownership universe and sector draft. The reviewed AI
registry capability validates the graph without granting it a speculative brain.
Client acceptance merges candidate
static/generated NPC placements before validating combat/script identities,
then reconcile sprites, travel and teardown. Do not bootstrap an eager visible
Gaylin or reinterpret the hidden seed as a live speaker to bypass the original
initial delay and off-screen gate.
