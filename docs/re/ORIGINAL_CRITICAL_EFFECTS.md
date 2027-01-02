# Original critical hits and misses

The selected Source bow now completes critical-miss release, projectile
retirement and Save/Load using real object references. The original critical
context transformations have typed kernels and Source-backed readers.
The separately declared counterattacking NPC now applies ordinary nonfatal
unarmed self-hit damage through its own actual coordinator. The player also
has a separate nonfatal unarmed self-hit route, including its selected flag80
knockdown/GetUp lifecycle. General actors, other physical effects, active status
effects and lethal self hits remain unfinished. A damage flag describes work for damage, item and animation owners;
setting it does not apply that effect.

The secondary melee route runs original `4B6410` with real Source fields,
Special6/4 folds, equipment queries, Constitution saves and saved RNG. Its
private release context retains the original PC victim while retargeting the
current recipient to the NPC. Attacked26 and TakingDamage23 use the actual self
recipient; preparation, resistance, canonical setters, XP-pool debit, AI and
hit effects commit together. The PC receives no experience from NPC self damage.
Neither a PC strike permission nor the primary Native NPC's callback grants this
secondary writer.

The earlier Native16 witness uses actual movement and ordinary attacks, followed
by one owned earned Fate point and real choice3 selection. It performs no saved
RNG or position edits. Self damage changes NPC HP53 to50 and fatigue49 to45;
its XP pool156 to148. Player resources and XP remain unchanged. Full applied
undo, late failure and retry pass. Cold pre-impact and post-impact continuations
also pass, including retirement and save/load without repeating the release.
The monotonic light-cache revision is compared separately; numerical samples and
all gameplay fields remain equal.

The same test exposed and fixed a pending-Fate persistence defect: Native16
stores `pcFateFlags`, and the genuine World/Source modifier restore applies and
undoes that field alongside the bank and native state. A failed rewind after
real Reference/Fate application preserves the committed spent choice; retrying
restores its pending selection and reproduces one self hit. Source owners reject
changed unknown Fate bits. Old Native15 images are rejected. Private receipts:
`local-data/test-results/2026-11-10-npc-self-melee-fate5770.json`,
`...-replay5775.json` and `...-replay5776.json`.

Fresh byte joins match six existing Ghidra exports to the preserved executable:
`4B6410`, `4B5F40`, `4B3770`, `4B4390`, `4A84F0`, `4A8570` (7,539 bytes).
Evidence: `local-data/test-results/2026-11-10-npc-self-melee-primary5729.json`.
This does not establish Wine audiovisual, GPU or performance parity.

Player critical misses use the actual selected PC release, canonical player
HP/fatigue setters and player difficulty policy. They retain the original NPC
victim in the attack frames and grant no experience. A single-use private World
claim carries actual roles and revokes its read closures when release ends;
neither the secondary NPC nor primary Native grants authorize it. The admitted
PC must have ordinary current spell/status words. The material, chart and PC
flags reads remain separate (`0x1e`, `0xe3`, `0xfd`).

The Source resource owner now implements original `4EA4A0`: count matching IDs
in the admitted original `CRITTER_EFFECTS_IDX` array, regardless of cause or
whether the effect rule has any stat changes. Empty rule64 still counts as one;
effect50 counts as zero for the actual ordinary PC. This is a Source read, not
a general dynamic effect writer or a stat-fold approximation. Tests cover IDs,
foreign/disposed roles, DATA replacement, caught-fault RNG rollback and a real
Resource checkpoint rejoin. New byte joins match `4EA4A0` and `45F060` exports to
the preserved executable alongside the six prior functions:
`local-data/test-results/2026-11-10-pc-self-melee-primary5802.json`.

A genuine original-data world reaches the NPC through native movement. After
six ordinary attacks did not produce a player critical miss, an owned SDK seed
transaction provides a reproducible branch witness (seed2277). No checkpoint
positions or RNG values are edited. The self-hit changes player HP28 to24 and
fatigue27 to25; NPC resources/XP pool and player XP stay unchanged. Applied
undo, late participant failure and exact retry pass. Cold and warm saves before
and after release, including failed real Reference restore and valid rewind,
reproduce one self-hit and retire without duplicate damage. Rules-v117 rejects
older rule identities; World73/Native16/protocol33 layouts remain unchanged.

The earlier owned nested-critical witness (seed4072) reached unsupported physical
effect flags and proved full rollback. It is a refusal witness, not implemented
physical injury. Private reports: `2026-11-10-pc-self-melee-seeded5823.json`,
`...-replay5820.json`, `...-replay5826.json`, `...-nested5827.json` under
`local-data/test-results/`. These checks do not establish Wine audiovisual,
desktop rendering or performance parity.

The selected player flag `0x80` now executes original knockdown62/GetUp63 with
its actual self-damage invocation, deferred current-attack interruption, separate
CurrentAid/presentation ownership and Native17 saved allocation joins. Seed4072
changes player HP30 to28 and fatigue30 to27, preserves the original NPC frame
victim and grants no XP. Applied undo, late failure and retry pass. Cold/warm
replays from post-impact, active FallDown and GetUp retire once;100 subsequent
idle boundaries and a new attack/cancellation pass without diagnostics. Raw
weapon1 is preserved in CurrentAid while the asset resolver selects unarmed
FallDown/GetUp. Protocol34/rules118 identify that self-hit delivery. Details
and bounded acceptance: [Original knockdown and GetUp](ORIGINAL_KNOCKDOWN.md).

Rules119 additionally resolves the secondary NPC's critical-hit effects against
the actual PC and runs nonfatal knockdown80 through a distinct incoming-damage
claim. It cleans the PC's real idle or pending attack allocation while retaining
the NPC release, then completes FallDown/GetUp. Original-data damage, rollback,
retry and cold/warm checkpoint checks pass. This does not establish general
critical status or primary/projectile critical coverage; see
[Original player knockdown](ORIGINAL_PC_KNOCKDOWN.md).

The separately declared Native NPC defender now receives the original `4B5F40`
critical-hit transformation through its actual Source fields, equipment,
Resource stat folds, Constitution saves and saved RNG. Severity bits `0x08`,
`0x10` and `0x20` affect the prepared damage total. Reached physical status,
equipment and magical-aptitude branches still require their defining owners.
The headless critical sound lookup uses the genuine current-PC policy before
muted playback. The unchanged encounter that previously faulted now completes
its lethal projectile, original Dying script and death animation in
`local-data/test-results/2026-11-09-npc-corpse-death5110.json`.

Fresh byte comparisons match the existing Ghidra exports for `4B5F40`, `45F060`
and `4F0ED0` to the protected executable (1,556 bytes total):
`local-data/test-results/2026-11-09-npc-critical-evidence5128.json`. This is local
function evidence, without a new Ghidra run or Wine audiovisual comparison.

```mermaid
flowchart LR
  A[Attack resolution and Fate] --> B[Critical-miss context transformation]
  B --> C[Conditional critical-effect rolls and saves]
  C --> D[Actual projectile recipient references]
  D --> E[Selected bow: destination equals origin]
  E --> F[Original Goal36 cleanup without crossing damage]
  F --> G[Retired projectile checkpoint]
  C --> H[Secondary NPC melee: actual self-hit coordinator]
  H --> I[HP and fatigue, XP pool, AI and Native16 saves]
  C --> J[General actors and physical effects: pending]
```

The active Source profile still admits one declared NPC attacker and the current
PC as the ordinary damage recipient. A completed critical-miss resolver can now
retarget its actual projectile to that NPC. The Attack18/19 frames retain the
original PC target; projectile DATA carries its own target, original-recipient
and firing-source handles. A detached startup packet cannot select a recipient.
The exact active Native callback and request authorize the binding.

The verified bow path does not cause self-hit damage: its projectile is already
at its destination, so the original Goal36 table pops the root and calls cleanup.
The cleanup retires the projectile with a null impact context. It never reaches
movement42F6A0 or crossing4B2870. Applying damage here would invent behavior.
Non-missile attacks and reached NPC damage/status operations still require their
actual damage, equipment and animation owners.

## Kernels and original boundaries

Paths below are relative to `@openarcanum/agate/src`.

| Code                                                                      | Original behavior                                                                                                                     |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `server/combat/OriginalCriticalEffects.ts`: `resolveOriginalCriticalMiss` | `4B6410`: weapon miss chart and adjusted magic effect, Special6 fold, retargeting, ordered effect rolls and conditional `4B5F40` call |
| `resolveOriginalCriticalHitEffects`                                       | `4B5F40`: network/type gates, weapon/target charts, Special4 fold, severity, stat saves and current equipment queries                 |
| `originalConstitutionSavingThrow`                                         | Stat2 branch of `45F060`: current stat, maximum, minimum, random draw and signed comparison                                           |
| `server/authority/AuthorityOriginalAttackNative.ts`                       | Actual release context, saved ScriptDraft RNG, current Source fields, canonical equipment and Resource readers                        |
| `AuthorityOriginalAttackPayload.ts` / `AuthorityOriginalSpellWorld.ts`    | Exact Native-issued recipient, retained References, projectile recovery and retired-body restoration                                  |
| `server/authority/OriginalResourceSources.ts` / `AuthorityResources.ts`   | Source-owned Special4/6 folds and initial-NPC Constitution with independent allocation, DATA, Source and transaction checks           |

`4B6410` clears context bits1 and4, sets bits2 and8, replaces the current target
with the attacker, and reads that attacker's location. It preserves the original
target, `field30Id` and hit location. These writes precede the first 1–100 draw.
A draw above50 returns with that retargeted context. Otherwise it sets bit4 and
continues the chart-dependent rolls before calling `4B5F40`.

The `0x40000` damage-flag branch skips the later `0x20000` draw. Threshold
additions wrap as signed32 integers; they are not unbounded JavaScript sums.
Null weapons, non-Weapon objects and flag `0x20000` have distinct lazy field
reads. The kernel retains those differences.

The helper `465CA0` reads **`WEAPON_VISUAL_EFFECT_AID`, field `0x7D`** for a
Weapon and returns10000 for null/non-Weapon input. It does not read a prototype
number. Keeping this identity separate matters for the critical-miss branch.

`4B5F40` preserves its asymmetric chart rules and conditional draw order:

- An NPC attacking a PC skips the three severity draws.
- Target chart2 skips the body/limb branches but retains weapon and wear checks.
- Chart4 skips arm and leg branches; chart5 skips only the arm branch.
- The captured critter flag word remains in use after stat-save providers.
- Effect50 is counted only for the reached PC/flag8 condition.
- Helmet, held weapon and hit-location wear queries remain separate fresh reads.
- Existing damage flags are retained. A zero result receives the original final
  fallback8.

These kernels transform an invocation-local context. They grant no object,
inventory, damage, animation or Source permissions. Unsupported live operations
still poison the authoritative draft rather than becoming default success.

## Constitution and Source effects

Special3/5 remain the critical chance folds. The Source reader now also admits
Special4/6, the critical effect folds. It uses the actual ordered effect/cause
rows and explicit innate-effect policy; it does not manufacture an identity fold.

Constitution is already a mandatory input to Source resource maxima. The new
read additionally captures its initial DATA inheritance recipe and refuses a
later accessor or incompatible projection before the semantic getter runs.
Foreign, recycled and disposed owners remain rejected. A caught late read fault
rolls back earlier staged RNG.

The saving throw keeps original current-stat, maximum, minimum and RNG order.
The minimum is1. The verified maximum is21 for race IDs1/6,22 for race ID10,
and20 otherwise. The current value includes ordered effects and the original
clamp. The final comparison uses signed32 `current + modifier`; critical saves
here use modifiers-5 or0.

## Evidence and current limits

Fresh verification against the protected executable also matches six existing
Ghidra function exports and the complete512-byte Goal36 table. The at-goal true
edge is control `0x30000000`; cleanup row14 calls `42CAC0`, which reaches
`4B2650`/`4B2690` with a null context. `4B39B0` selects this projectile path for
the actual bow missile AID. This resolves the zero-length behavior without
adding a synthetic impact. Evidence:
`local-tmp/scratch/projectile-recipient-root-2026-11-04/primary1526.json`.

Fate consumption and projectile registration now share the same authoritative
transaction. The modifier owner admits only its exact pending Fate writer and
the actual World's same-draft, same-epoch projectile registration. Unrelated
modifier reads, another draft and restore-mode joins remain rejected. Existing
entry reads stay reserved during the join; this does not grant a new writer.

Source596 witnesses the above50 branch, commits the genuine release and then
undoes it before publication. The entire canonical fingerprint, RNG and Fate
reservation return to their prior values. Retrying completes the original bow
retirement and public Save/Load with identical native, Script and Resource
state. Source595 independently cold-loads the earlier actual public checkpoint
in a fresh server and verifies those same state domains. These checkpoints
contain the **retired** self-recipient projectile; they do not establish active
self-hit damage or active-projectile presentation acceptance.

Source597 repeats the complete release, original retirement and public Save/Load
with owned seed268. It reaches the nested critical-effect resolver and failed
Constitution save, retains damage flags `0x48` in the destroyed projectile body,
and preserves Script/RNG/Resource/native state through restoration. The PC and
NPC remain at30/52 HP, consistent with this zero-length original bow path.

Eleven full Ghidra function bodies and two Constitution table anchors match the
protected executable. The computed-switch maximum-stat function has a
noncontiguous existing body, so it is documented using an independently matched
208-byte window with no full-function boundary claim. No broad automatic
analysis or automatic call following was used. Private primary evidence:
`local-tmp/scratch/critical-miss-root-2026-11-04/primary1516.json` and
`local-data/research/2026-11-04-critical-miss/attempt1` / `attempt3`.

The failed second extraction is preserved: its whole-body compatibility check
refused that noncontiguous function. It is not counted as a successful export.

Historical state307 Source scenes584/586 use actual earned-point grants and Fate choice3
reservation to force critical misses. They witness both the above50 return and
the nested critical-effect branch. Scene587 uses owned startup seed268 and the
final Source DATA guard, reaches a failed real Constitution save and produces
damage flags `0x48`. Those older scenarios stopped at the then-unsupported
self-recipient startup boundary and verified full rollback. The current
recipient and registration implementation supersedes that boundary. The Fate
grants are owned test setup, not retail quest award witnesses.

The ordinary complete-frame replay588 remains healthy through game clock24000,
23 native events and the same saved RNG, Script/resource hashes and gameplay
trace as the prior accepted implementation. Its first shot misses and PC HP
stays30. The final focused selection has 134 passing cases. The portable tests
cover lazy branches, chart asymmetry, ordered rolls, signed overflow, saving
throws, invalid results and real Source read lifetimes, alongside the affected
existing native AI, projectile, ownership, Fate, modifier-lifetime and admission regressions. Strict
engine/formats TS7 checks also pass at the existing focused limits.

The next damage integration must bind NPC damage, resistance, status, item and
animation effects to their real owners when the original path reaches them.
The existing PC damage coordinator cannot be relabeled as an NPC coordinator.
General critical hits, broader NPC targets, death/cleanup and desktop/Wine visual
acceptance remain subsequent work.
