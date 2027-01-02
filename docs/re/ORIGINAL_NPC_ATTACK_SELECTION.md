# Original defending-NPC attack selection

The defender's goal 19 `42B9C0` adapter uses the original attack-selection and
combat-mode kernels. Its selection prefix is verified on the original map;
full retaliation remains incomplete. The reference is the protected original
executable's `42B9C0` export, with `4B3F50`/`4B3F80` combat entry, `465020`
equipment refresh, and `435BD0` idle-request control flow.

The adapter enters combat mode before selecting attack artwork. Entry stages
DA bit `0x40000` in the defender's saved World reaction state. Existing
flee/surrender writers retain their `0x4010` restriction. Restore admits the new
combat bit only for a target with a genuine captured NPC combat-art catalog.
Source field reads use the candidate reaction state, so subsequent operations
in the same transaction see the staged combat mode.

Combat entry obtains actual worn slots, installs the combat stance twice as in
the original, and submits an idle request. The idle request examines native
physical slot order, flags, root headers, and payloads for the defender's real
attack/damage cells. A retained main goal suppresses idle allocation through
the original kernel. Reaching an unsupported goal owner or a new idle
allocation remains an explicit fault. The headless server's disabled native
audio policy and per-World music state retain the existing original control
flow; local-PC UI, legacy multiplayer packets, and combat-exit effects are not
substituted with successful no-ops.

Selection reads the actual target's posture and size, the defender's actual
weapon, and the target's Social/Party leader view. The current slice supports
entry for the enrolled defender. Activating another actor, including a target
PC or its PC leader, requires that actor's own writer and remains unsupported.
Each selected AID must resolve through the captured combat-art catalog. The
adapter installs that word and stores it independently in frame `+48`.

Only the selected callback can mint the transient word claim consumed by
`AuthorityOriginalActorAnimation`. The claim binds the exact World, actor,
animation owner, selected interpreter context, and draft. Equal-word installs
still request redraw. The actor animation receipt, reaction state, frame state,
Light invalidations, RNG and music all join the existing transaction.

Input scopes ordinarily reject animation-word changes during consumed reads.
The selection writer marks its genuine pending actor work before writing. A
read exception accepts only that work's actual before/after words for the
enrolled target and the same Input/World/draft pair. Sealing or discarding work
expires the exception. It grants no numeric word setter and does not relax
ordinary movement, unrelated target, or PC read guards.

The private original-map witness starts in a fresh world with combat art in its
initial content identity. Actual movement, checkpointed approach, bow attack and
arrow impact lead to the defending NPC's retained event; no saved coordinates,
clocks, RNG or content identities are rewritten. William Radcliffe's committed DA is
`0x40000`, current AID and frame `+48` are `0xD0300501`, and the original archer's
word state stays unchanged. The stance/attack sequence changes the word twice;
the equal second stance install still redraws.

The witness verifies full apply/undo, exact retry and public save/load. It also
verifies rollback of an injected participant failure before finalized-world
application, and exact rollback across thirteen observed ledgers at the next
unsupported `432700` operation. This does not claim an injected failure after
all finalized-world effects applied.

The replay exposed a repeated-install bug: animation work reuse reviewed the
actor without its active Input draft. Work reuse now supplies that exact draft;
finalization and receipt reviews retain their committed-view path after the
synchronous callback claim closes.

The subsequent [attack-body slice](ORIGINAL_NPC_ATTACK_BODY.md) verifies
`432700` and `432990` through the original strike frame. Outgoing defender
weapon damage, ordinary full-frame gameplay, client pixels, Wine comparison,
and real-time performance remain unaccepted.
