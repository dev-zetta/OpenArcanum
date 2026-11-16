# Original pickup counter

The numeric module ports native `00468180` (increment), `00468190`
(decrement) and `004681A0` (read) of the signed interpretation of DWORD
`005E8800`. Successful native `00460E70` initialization sets that word to1.
The operations wrap at 32 bits. There is no saturation, token balance rule or
underflow clamp. Pickup callers test `word != 0`; the reached native Container
removal follow-up tests `word > 0`. These predicates are deliberately distinct.

An actual `AuthorityOriginalSpellWorld` creates and privately retains one
reader/controller pair. The raw reader returns the current scalar. The NPC
reader additionally checks the actual World/Queue/options and an active Engine
draft and the Queue’s actual same-draft pending Work, then reads again after
those checks. The constructor's native-Npc gate
and the effect's unconditional gate must each call this seam at their own
execution point. A constructor result cannot be carried into the effect as a
permission. This scalar operand seam does not replace the private Queue
registration/restore/callback guards. The raw word alone grants no target,
inventory transfer, goal slot,
movement, priority, insertion, or effect authority. The positive pickup pipeline
is still a separate incomplete integration.

The modern server owns this service per World. Opening a client inventory or
container does not suspend every server NPC. No UI, ScriptGame, RPC, checkpoint
field or public World setter receives the controller. Generic numeric-owner
instances are useful for numeric tests but cannot replace a real World's
private pair.

Native GUI `005727B0` and `00573440` decrement/increment this word for reached
Container modes2/4. That legacy adapter is unimplemented and unbound. In the
current modern UI the real word stays at its initial1 because there is no
writer, rather than a hardcoded predicate that returns true. Tests of zero and
negative live numeric words exercise the numeric owner only; they do not claim
a genuine legacy GUI window changed the World word.

Retained Load uses the same Source World and preserves this transient service.
Successful restore, rollback and retained checkpoint payloads neither import
nor reset the word. A fresh Source World initializes its own1. This is an
explicit modern lifetime policy; native GUI Load balancing has not been proved.
No persistent state, schema or wire DTO is added. The new operand seam is not
yet consumed by the refused positive pickup path, so this prerequisite alone
does not change the existing rules/content identity.

`AuthorityServer.stop()` retires the counter synchronously after its stopped
flag, before any asynchronous teardown. World disposal also retires it.
Retirement is idempotent; old reader/controller identities cannot revive or
mutate a replacement World. Retained restore cannot resurrect a retired owner.
Inventory rollback never replays an old counter word over a newer UI state.

Primary evidence is preserved privately in the existing research tree:

- `health-recovery-2026-10-18/original-potion-use-material-primary-attempt1/00468180` and `00468190`: exact INC/DEC DWORD instructions.
- `original-key-gifts-2026-10-17/primary-attempt8/004681a0` and `00460e70`: getter and initialization.
- `generated-merchant-dialogue-2026-10-16/runtime-primary/005727B0` and `00573440`: legacy GUI mode/type writer branches.
- `2026-10-24-source-npc-positive-pickup/attempt1/batch1/exports/004356C0`: constructor branch.
- `2026-10-24-source-npc-positive-pickup/attempt1/batch5/exports/0042AA70`: independent effect read.

These paths identify local C/ASM artifacts, not redistributable retail content.
Focused numeric and genuine owner tests, strict typing and the existing Source
lifecycle checks must pass before runtime acceptance is claimed. A real legacy
zero path and the complete15→8→61→16 pickup flow remain future work.
