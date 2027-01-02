# Independent Source NPC resources

Conscious NPCs admitted through the initial Source metadata roster now own
resource coordinators independently of Native combat, movement and recurring
AI agendas. Existing Native and movement/agenda coordinators retain their own
actors. Each new coordinator authenticates its actual World, Source metadata,
allocation, canonical Resources, Calendar and Social owners. Another instance
cannot replace it. Dead, unconscious or negative-injury imports do not acquire
this new role.

Original SCR75 HP healing and SCR76 fatigue healing use the ordinary script SDK:

```ts
ctx.game.healHp(ctx.triggerer, 1)
ctx.game.healFatigue(ctx.triggerer, 2)
```

HP healing shares the original signed arithmetic and setter plan. Fatigue healing
uses the existing canonical resource path and its separate scheduling proof.
Nonpositive amounts do not change injuries or timers. A newly imported injury
alone creates no recovery event: an actual setter activates native Resting7 or
Fatigue8, with original coalescing, timestamp and deadline validation. Recovery
runs through genuine ScriptEngine dispatch and Calendar time while the actor
and player are idle. The original numeric recovery models and canonical absolute
setters are shared with the existing Native path.

A combat regression also reached a critical hit while its defender owned a
queued goal53 turn. Critical arbitration now delegates that noncurrent turn to
the existing actor animation interpreter, preserving its word lease and event
cancellation/free accounting while the PC release remains selected. It does not
promote the independent resource coordinator into a physical reaction owner.

Resources and queued events remain in their existing checkpoint sections. Cold
startup recreates the coordinators; validation requires every saved recovery
holder to have its genuine per-actor owner. Warm and fresh-process restoration
preserve the same state and timers. No raw MOB health/fatigue field is rewritten;
those fields remain import provenance. Rules213 invalidates earlier content
identities; World91, Resources2, standalone combat2, Native25 and protocol49 are
unchanged.

The opt-in `authority-source-npc-resources-runtime.test.cts` uses two NPCs' actual
retail injuries: three HP damage and four fatigue damage. An independently
written, strictly TS7-checked module heals one HP and two fatigue points. The
real host advances80 seconds and then the remaining3520 seconds, dispatching
Fatigue8 and Resting7 without movement or saved-state edits. It verifies partial
healing, no-op amounts, rollback, timer removal, restoration and unchanged raw
import fields. An unsupported damage action after a staged heal rolls back all
55 checkpoint sections. The SDK's first successful invocation materializes its
normal module-data namespace; the test warms that namespace before comparing
whole-save no-ops. The existing canonical-resource suite remains intact.

The private fixture changes only its explicit initial NPC declaration, an owned
TS module, its compiled output and manifest. Original NPCs, prototypes, sectors,
poses and wounds are unchanged. It inherits the focused fixture's empty original
heartbeat schedule. This is resource/recovery coverage, not campaign NPC AI,
rendered gameplay, performance or independent strike damage acceptance.

Damage, taking-damage physical reactions, critical effects, unconsciousness,
GetUp, death, dynamic NPC enrollment and PC-led party resting still require their
separate gameplay owners. This coordinator grants none of those roles. General
selected-target release continues to refuse missing damage/reaction services;
[the approach slice](ORIGINAL_PLAYER_COMBAT.md#selected-target-approach-and-strike-initiation-2026-11-18)
remains a prerequisite for that work.
