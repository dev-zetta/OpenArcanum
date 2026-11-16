# Original defending-NPC rotation

A Native combat defender can opt into original standing rotation independently
of an NPC movement profile. William Radcliffe is the first verified actor. It uses the
existing queued-turn kernel, actor-animation registry and shared Common
scheduler. This grants no pathfinding, inventory, combat AI or damage writer.

## Content and ownership

An optional `rules/OriginalNpcRotation.json` file is captured at startup only
for the actual Native Source target declared by `OriginalSourceAttack` version4.
An absent file leaves the prior profile unchanged; an invalid present file fails
startup. The declaration has format `openarcanum-original-npc-rotation`, version1
and unique `actors` entries. Each entry records:

- `actorId`, `sourceSha256` and `prototypeSha256` for the genuine MOB and PRO;
- `missingArt` and `names` original-file references;
- `standing.source`, `standing.meta`, and eight ordered `standing.stages`, each
  containing `rotation`, `stage` and `texture` references.

Every file reference contains `path`, `bytes` and `sha256`; original files also
contain `sourceEntry`. Paths remain relative to the dataset. The loader resolves
the original AID through `missing.dat` and the UniqueNpc name table, decodes the
original ART, and compares all eight selected-palette atlas stages and PNGs,
including pixels, palette, geometry and centers. The initial supported artwork
is static Stand with eight rotations and one frame. It permits only rotation
bits `0x3800` to change. Movement and standing artwork retain separate private
admissions; copying a profile or symbol cannot grant access.

The captured content joins the exact Manager, map, actor, Source metadata and
immutable loader Visual graph. UniqueNpc objects can inherit irrelevant Critter
selectors from their PRO; those fields are pinned, while only fields projected
by the actual original ART family are compared. Retail ART, converted atlases,
declarations and research evidence remain private ignored data.

## Execution and persistence

`433440` schedules goal53 in the existing Common pool. `42C440` advances one
octant at a time; reaching the requested direction does not finish the cell
until the next equal-at-entry callback. The same registry supplies CurrentAid,
Ground and public direction/offset presentation. No loader Visual, location or
offset is rewritten to simulate the turn.

The Native World enrolls only its separately declared target. It reads actual
Source flags, resources and the inactive `5FC22C` action-accounting gate.
CurrentAid attack planning captures the registry's private word through an
expiring proof and uses that word instead of the immutable initial AID. It
revalidates the exact World/Native/CurrentAid/actor tuple, allocation and state;
ordinary motion planning cannot consume that supplement.

William Radcliffe is also a genuine spell-effect target. Standing rotation currently
requires its actual foreground, background and underlay state to be empty,
including pending plays and reservations. Checkpoint loading rejects active
effects for this role. It does not pretend the target is absent from the effect
catalog. Supporting simultaneous body rotation and active effects remains work.

The existing outer actor-animation checkpoint joins the Native shared pool.
Active turn cells and completed words restore through the same Source generation
and allocation checks. Schema65, protocol23 and Native image3 remain unchanged;
captured artwork changes the content identity and incompatible saves reject.

## Verified scope

Private live scene1822 witnesses direction4 →5 →6 →7 at the original tile,
with matching Ground AID and unchanged offset. It verifies exact canonical DATA
after unpublished turn rewind, active-turn save/load and completed-turn save/load.
A real Native attack request against the rotated defender also passes undo/retry
and save/load. The far-away attack ends without a hit; it is not damage evidence.

Scene1823 then restores that genuine checkpoint, requests movement through the
Native movement API and advances19 normal frames within the existing ceilings.
The attacker moves from tile84131,90220 to84132,90220 with offset4,3, while physical
tile/sector membership, Ground and light ownership agree. It saves the active
goal7/5 continuation at clock86000 and shuts down cleanly. No pose, RNG, frame
count or checkpoint identity is patched.

Fresh-world scene1842 restores that entire Native image and the defender's word
exactly, verifies direction7 in the public snapshot, advances four more normal
frames and saves again. This exposed and fixed a checkpoint occupancy mismatch:
native `440700` forces critter bypass with flags OR5, allowing the Source mover
to share the controlled PC's tile. Restore now retains that genuine Native pose;
ordinary AI placement, terrain and other blocking objects keep their checks.
The cached original function's81 bytes and33 instructions were independently
matched against the protected executable. No new Wine comparison was performed.

The new content now has a genuine saved-flight replay. The attacker reaches the
defender through actual Native movement, launches an arrow through the engine's
attack request and saves the live projectile without changing pose or save
identity. At impact, `433440` queues William Radcliffe's turn from direction7 toward0.
Its synchronous Source reads reuse the enclosing verified impact scope; the
global input-query nonreentrancy guard remains enforced. The lease checks the
exact World work, projectile, animation owner, actor and transaction, and clears
in `finally` when the turn request returns.

The later unsupported last-attacker write rolls back the pending turn. The
defender's word and Common turn registry remain unchanged, as do resources,
Social state, RNG, Ground, References, pose and projectile body. Accepted clocks
and the selected projectile callback cursor advance before that failure. This
is an impact-operation rollback check, without whole-frame rollback or damage
acceptance.

Native image4 now includes last-attacker and hostility memory; the outer
schema65 and protocol23 layouts remain unchanged. Fresh-world checks preserve
turning across memory restore. A real new arrow also stages memory and facing,
then rolls both back at the missing threat handler. Committed hit-memory effects,
focus, fight/flee transitions, defending-NPC weapon damage and hit animation
require further gameplay verification and integration.
These checks do not establish client pixels, Wine parity or responsive gameplay.
