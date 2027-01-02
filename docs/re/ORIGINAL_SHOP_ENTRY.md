# Original shop entrance

The selected Gaylin shop entrance is an original Portal2028 at tile
`[84111,90218]` in `Arcanum1-024-fixed`. Run15 accepted the bounded Electron
entry path: one original authority world, an authenticated local TCP client and
observer, ordinary door Use and movement from a labelled outdoor setup point
into the actual converted interior, then original Talk/B, private wine
Buy/Sell and ordinary UI Save/Load. This does not establish a walk from the
original spawn, OS-input automation, original-game Wine parity, arbitrary doors
or full campaign behavior.

## Native fields and the selected source

The supplied [original Obj.h](../../original_source/Obj.h) identifies portal key
and notification fields as integer fields. `PORTAL_KEY_ID` is field48 (`0x30`),
and `PORTAL_NOTIFY_NPC` is field49 (`0x31`). The latter selects an internal NPC
NAME. It is not an object handle, prototype ID or dialogue message number.
The production Portal component declares both fields as numbers.

The selected original SEC object and its separately manifest-backed Portal2028
PRO resolve to key0, notify6623 and `PORTAL_FLAGS=9` (`0x09`). Its native script
array is empty, and its converted attachment partition is `{}`. Gaylin's source
has NAME6623 and prototype17139. The NAME selector can match a retained copy as
well as its source; it does not identify a unique allocation by itself.

The flag mapping used by the original projection and local CE reference is:

| Flag          | Native mask |
| ------------- | ----------: |
| Locked        |      `0x01` |
| Jammed        |      `0x02` |
| MagicallyHeld |      `0x04` |
| NeverLocked   |      `0x08` |
| AlwaysLocked  |      `0x10` |
| LockedDay     |      `0x20` |
| LockedNight   |      `0x40` |
| Busted        |      `0x80` |
| Sticky        |     `0x100` |

Primary `0043F630`, also called by native script condition42, proves that
Portal/Container Busted uses `0x80`. Primary `00441D40` returns unlocked for
both `0x80` and `0x08` before considering timed locks and the Locked bit.
Thus the selected `0x09` is Locked plus NeverLocked. `0x81` would mean Locked
plus Busted and is not this entrance's source value. No converter flag
permutation is needed. The object reader preserves the raw signed integer;
flag-name projection is a separate step. Container flags share these masks,
with inventory SpawnOnce `0x200` and SpawnIndependent `0x400` following them.

## Attempt permission, Use and animation

The reviewed EXE SHA256 is
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
The privately retained primary exports are
[door-primary-attempt1](../local-data/research/original-shop-entry-2026-10-17/door-primary-attempt1/),
[attempt2](../local-data/research/original-shop-entry-2026-10-17/door-primary-attempt2/),
[attempt3](../local-data/research/original-shop-entry-2026-10-17/door-primary-attempt3/)
and [attempt5](../local-data/research/original-shop-entry-2026-10-17/door-primary-attempt5/).
These are read-only analysis exports; reference assets and completed receipts
remain separate and unchanged.

Primary `004AEB70` performs the opening permission check in this order:

1. Test Busted with `0043F630`. A busted target returns permission code0 before
   actor-type validation or Unlock.
2. Otherwise require a PC or NPC actor; a different type returns code5.
3. Invoke Unlock3 on the portal, with the actor as TRIGGERER and no EXTRA.
   Script result0 returns permission code4. Any nonzero result continues; this
   is not BuyObject17's exact1 acceptance rule.
4. Read the current portal flags after that hook. Jammed returns code2;
   MagicallyHeld returns code3. AlwaysLocked and indoor-to-outdoor direction
   affect the later bypass. Otherwise check current lock state and key access;
   failure to supply a required key returns code1. Successful permission is0.

The primary animation callbacks `00428690` and `00428550` call that permission
helper and require its code0. Primary `00428A10` invokes Portal Use1 with the
actor as both TRIGGERER and EXTRA, and the portal as ATTACHEE. Result0 vetoes;
any nonzero result allows continuation. These calls do not undo preceding
script effects when a normal veto is returned.

Primary `0042D080` and `0042D160` perform opening animation through `004F0950`.
The latter advances CURRENT_AID frames and sets the applicable NoBlock,
ShootThrough and SeeThrough flags. It does not read notifyNPC or invoke Unlock
or Use. Door rotations0/6 use opening frames4–6; rotations2/4 use frames1–3,
after normalizing odd rotations to the preceding cardinal rotation. These
animation callbacks are not an opening permission service.

The local CE animation tables provide additional navigation evidence: its
attempt-open goal can call permission before Use and again afterward. That
means a general implementation must not assume a universal single Unlock
invocation, or ignore permission fields changed by Use. The full goal-table
control flow is separate from the primary function bodies above. The current
bounded entrance has no Unlock3 or Use1 attachment, so this hook-count issue
has no observable script effect for that source profile.

## Notification is a separate operation

Primary `004AEE50` reads Portal notify field`0x31` or Container field`0x3E`.
It requires a PC actor or an NPC with a recursive PC leader and a nonzero
notification selector. It calls enumeration helper`004AE4E0` with target,
argument10 and the NPC mask. The enumeration geometry and ordering belong to
that helper; the argument alone is not proof of a radial-distance formula.

A candidate must have matching NAME or social class5 (guard), be alive, lack
MindControlled (`SPELL_FLAGS & 0x08000000`), and pass seeing or hearing. The
candidate receives CatchingThiefPc11 with the acting object as TRIGGERER and
the portal/container as EXTRA. This routine requires the script result to be
exactly1 before its reaction/attack behavior. Depending on the caller's mode
and the candidate's sleeping state, it can attack directly or apply reaction
minus20, check its AI reaction threshold and issue a warning or attack.
Other guards may respond even when their NAME differs from6623.

Neither primary `004AEB70` nor `004F0950` calls this notification routine.
Local CE callers locate it in Pick Locks (`004C7160`), object damage
(`004B4390`) and magical lock removal (`00454A10`). Those caller bodies are
secondary navigation evidence unless independently exported. A nonzero
notify6623 field alone does not justify inventing a notification on ordinary
Use. Lock-picking, damage and magical unlocking remain separate behavior.

## Historical v41 implementation and verification boundaries

The implementation and verification statements below describe the completed
v41/run15 delivery. Subsequent
[portal action research and script-slot work](ORIGINAL_PORTAL_ACTIONS.md)
closes the source goal-table, closing-hook and attachment-header questions;
the newer bounded PC/NPC route now uses the shared source action adapter.
Its current scope is documented there. The run15 receipt and its verification
claims remain unchanged.

The v41 PC door pipeline admitted this empty-script source: NeverLocked
made its lock policy unlocked, key0 required no key permission, and a current
same-map door had to be reached from a cardinal neighbor. The default action
updated the authority's own door-open state without modifying shared prototype
flags. This was a bounded authoritative door state, not a reproduction of every
native animation frame or sound.

At v41, broader scripted-door gaps remained under review. That PC path invoked
Use1 but did not perform native Unlock3 before opening. Its Use invocation
also omitted the actor EXTRA supplied by `00428A10`. Consequently that delivery
did not establish faithful behavior for a nonempty Unlock veto or a Use script
that reads EXTRA. The exact entrance admission relied on both slots remaining empty; run15
checked their live emptiness as well as the captured source array.

The v41 seam audit identified early lock rejection in DoorInteractions prepare
and NPC canPlan, live-only held-key reads, missing draft projections of portal
flags and key access, and Use attachment capture before Unlock. A shared opening
action was still required to reread attachments and permissions after Unlock
within one draft, commit ordinary veto effects and roll back on faults, while
keeping speculative NPC path planning free of side effects. Exact repeated hook
counts still awaited the full native goal-table proof at that delivery. The
[newer live route](ORIGINAL_PORTAL_ACTIONS.md#live-runtime-binding) documents the
subsequent implementation and its remaining boundaries.

Closing was considered separately. Local CE's attempt-close table uses
portal/state and MagicallyHeld checks, then close animation, without the
opening Unlock/Use calls. Primary closing functions and table control flow
had not yet been closed for the v41 delivery. Its opening exports alone did not
establish exact closing-script parity.

The private [native-current companion](../local-data/research/original-shop-entry-2026-10-17/native-current/)
uses a fully validated CURRENT checkpoint to change only actor.location to an
explicit outdoor point, `[84111,90219]`. It leaves the clock unchanged and waits
for the natural generated Gaylin birth. Checkpoint validation and application
are synchronous; the normal 50 ms authority timer cannot interleave with that
call. The subsequent entry, near AI, dialogue and commerce use ordinary bound
services and client intentions.

The witness must fail on `AuthorityScripts.fault`, a faulted
`AuthorityAi.diagnostics()` row on any retained map, a stopped server or captured
application/authority errors. Public snapshots omit those private fault
surfaces. Original generated-AI callback failures throw and stop the authority;
its saved callback/deadline counters are not an error log. Renderer readiness
alone therefore cannot certify successful near AI or merchant entry.

## Client projection fixes

Map presentation retirement clears the displayed speaker roster. The client
now also resets the ConversationSession target signature, so the next accepted
public roster is published even when its contents are identical. This includes
a same-map checkpoint activation with a new map epoch. Later unchanged
snapshots remain deduplicated; the reset does not restore private dialogue or
merchant leases.

A second fix keeps a pending Talk command alive when a simulation mutation
arrives while the preceding, strictly older command is still the public
lastCommand. That older command cannot supersede the pending Talk. Acceptance
still requires a fresh private acknowledgement and unchanged world, player and
session identity; the exception does not admit a stale acknowledgement or a
newer competing command. Both failures were reproduced before their fixes and
covered by focused regressions.

## Bounded run15 acceptance

The [completed verification receipt](../local-data/test-results/2026-10-17-shop-entry/run15/verification.json)
has SHA256
`ae5ba32c1661d52290f108e861c1016b95e3cd53944342ece1d12eef847aeab1`.
It records protocol 11, checkpoint 31 and rules suffix `merchant-items-v41`.

The actual Electron renderer used authenticated owner/observer TCP connections.
From the labelled outdoor point, real client Use/movement intentions opened
the selected door, crossed into the converted indoor Facade and triggered the
automatic roof transition. Ordinary Ember controls drove Talk, the offered B
reply, buying, selling, Close, Save and Load. Original Talk and B opened
the private merchant page. Buying the existing wine cost 24; selling that same
allocation paid 5. The final PC Gold was 381, merchant Gold 1,162 and stock count 27.
Ordinary UI Save/Load retained the wine and generated NPC identities, door and
inventory state, and the final balances; the restored merchant lease was null.

Before and after Load, the original Gaylin ART's complete decoded RGBA hash
matched the source oracle, and three actual Pixi stage colors matched source
pixels in each phase. The outside, inside and restored PNGs were also visually
inspected. These checks cover the retained source-backed NPC presentation and
automatic roof transition rather than substituting a synthetic sprite.

The authority ran its normal 50 ms timer. A real near callback advanced after
the outdoor setup, and the generated AI had 49 callbacks at final readback.
`AuthorityScripts.fault` stayed null; all retained-map AI diagnostic rows were
healthy, and the generator remained running until ordinary shutdown. Both
observer Buy/Sell attempts returned FORBIDDEN. The run recorded zero privacy
errors, application errors and failed requests. Teardown stopped the client,
authority world and local host, destroyed and detached the captured NPC sprite,
removed its registration, cleared the merchant page and left no pending loads.

All 65,486 pinned inputs were verified before world load and after process exit.
The materialized source closure contained 18,764 physical files totaling
346,309,335 bytes; original data remained preserved. The delivery passed 69
focused Node cases and the strict TypeScript 7.0.2/build pipeline, covering 819
authored source/declaration files and compiling 2,399 original scripts plus 8
workshop scripts. The prior full baseline of 2,897 Node tests and 130 rendered
cases with 1,149 assertions remains preserved in the
[previous acceptance receipt](../local-data/test-results/2026-10-17-merchant-sale/verification.json);
those full suites were not rerun for this delivery.

The run15 receipt itself does not close the historical Unlock3, Use EXTRA,
closing or complete native goal-table gaps described above; the later primary
closures and live adapter are documented in [portal actions](ORIGINAL_PORTAL_ACTIONS.md).
It also does not establish full native animation or
sound, arbitrary trade, a walk from the original spawn, OS-input behavior,
original-game Wine comparison or full campaign parity.
