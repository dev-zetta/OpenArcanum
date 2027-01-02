# Original lock field bindings

The server now captures initial lock fields for every loaded original Portal
and Container. Original Portal permission reads use this verified content and
enlist a passive source/allocation check before commit. This supplies the real
field owners needed by the [lock state and timer implementation](re/ORIGINAL_OBJECT_LOCKS.md).

The selected Source Native world now also installs a separate current lock/jam
owner, joined to live References, ScriptEngine transactions, planning, permission
and checkpoints. Door Lock21 closes through the existing canonical World frame
writer. This metadata alone grants none of those writes. Container artwork and
player lockpicking still need their remaining defining owners.

## Native fields and inheritance

| Content field | Portal source          | Container source          |
| ------------- | ---------------------- | ------------------------- |
| flags         | PORTAL_FLAGS           | CONTAINER_FLAGS           |
| difficulty    | PORTAL_LOCK_DIFFICULTY | CONTAINER_LOCK_DIFFICULTY |
| keyId         | PORTAL_KEY_ID          | CONTAINER_KEY_ID          |
| notifyNpc     | PORTAL_NOTIFY_NPC      | CONTAINER_NOTIFY_NPC      |
| currentAid    | CURRENT_AID            | CURRENT_AID               |

Each value retains its signed serialized DWORD, instance/prototype origin,
record entry and hash, and exact original byte span. The whole field-presence
bit selects an override. An explicit zero replaces its prototype value; it is
never treated as absence. `currentAid` is initial evidence, not a substitute for
the live canonical artwork owner.

The content also retains map/path, native type, canonical prototype identity and
the unmodified original ObjectID bytes. MOB and SEC objects use the same binding
rules. Converted JSON is joined to both independently parsed native records and
the actual loader's private document identity.

## The prototype bias and junk piles

The supplied executable's `0049B290` reads PROTOTYPE_HANDLE, obtains that
prototype's ObjectID, and returns its low payload DWORD minus 20. The returned
number is not NAME/nameIndex and is not the unadjusted prototype ID.

`00441CF0` excludes result `0xBCF` before its Portal/Container type check.
Consequently prototype **3043** (`0xBCF + 20`), the junk pile, is excluded.
The source content records this derived `basicPrototype` and `lockable` result.
The authored lock service's `basicPrototype` declaration uses that same biased
native value, not the raw prototype ID.

## Defining allocation and lifetime

`OriginalObjectLockContent.ts` accepts genuine Ground content and its actual
Manager. It binds each metadata row to the admitted allocation, canonical PRO,
loader documents and initial component aliases. Numeric IDs, copied JSON or an
equal catalog in a second world cannot reproduce that membership.

Capture runs immediately after the server's fixed-allocation protection and
before startup gameplay. Protection makes identity/component descriptors
read-only; a receipt captured before this defining transition must expire.
The implementation preserves exact descriptor checks and captures at the
correct phase rather than tolerating later descriptor changes.

Selected reads review the allocation lease and field dependencies afresh. A
passive participant carries those checks past script-draft revocation and into
commit. Retirement, pool reuse, component replacement, canonical PRO replacement,
changed fields and teardown revoke the receipt. Metadata alone does not attest
current visibility, a live native Reference, a flag write or a timer.

## Container closing is an artwork operation

New Ghidra inspection recovered `0043F8F0`, reached by Lock21 when a non-Portal
target has frame 1. It first checks Destroyed, captures object bounds, decrements
CURRENT_AID through the artwork helper, applies the new frame's motion to object
offsets when available, clears render bit `0x08000000`, recomputes bounds and
requests redraw of their union. A direct integer decrement would omit effects.

`00502B50` also confirms that frame extraction varies by artwork family. A
Source Container implementation must use its actual artwork/current-word and
offset/render owners. This delivery does not install a guessed Container writer.

## Verification

The actual 3,420-entity scene captures all **111** loaded lock objects: 80 Portals
and 31 Containers. Flag origins are 56 instance overrides and 55 inherited PRO
fields. Every row joins its actual allocation and is rereviewed after public
checkpoint restore, including a genuine fresh host.

Eight native-byte fixture cases cover SEC/MOB inheritance, explicit zero,
signed values and spans, prototype3043, world isolation, changed fields, replaced
components/PROs, retired/reused allocations, teardown and fixed-protection timing.
Strict TS7 checks, declaration emission, the production engine build and
261 selected regression cases pass with zero skips.

The current original-scene holdout passes **29 checks** and **seven exact public
checkpoint roundtrips across twenty bounded views**, including current lock flags.
Source Door changes compose with planning in the same draft; late faults restore
flags, timers and artwork together. Source Container contents remain valid for
save/restore while a newly jammed lock denies access. Lock21 relocks and unjams
both the Door and a verified unchanged frame0 Container. A fresh server restores
all twenty views and both objects' current flags without leaking state between
worlds. Initial source/prototype flags remain unchanged. Diagnostics are empty
and teardown is clean.

The expiry witness uses an explicitly controlled overdue-save fixture, preserving
the actual event IDs and payloads; it does not claim a full simulated game hour.
A reached frame1 Container close, Window/off-map artwork, Source item-use40 and
skill14 remain unsupported. No Wine, rendered parity or performance improvement
is claimed.

Private primary exports are under
`local-data/research/2026-11-07-source-object-locks/attempt1` and
`local-data/research/2026-11-07-source-lock-state/attempt1`.
Guarded current receipts are `2026-11-07-source-lock-state3317-native*` and
`2026-11-07-source-lock-state3315-qa.json` under `local-data/test-results/`.
Earlier failed3289/3290 captures and3305 jammed-inventory checkpoint rejection
remain diagnostic evidence; corrected3293 and3307 pass respectively.
