# Editable TypeScript game scripts

The original SCR import produces **editable TypeScript source**, not an opaque
bytecode bundle. Source imports remain private under `local-data/scripts/arcanum/src`.
Normal builds strictly check those files with TypeScript 7 and compile CJS modules;
they never regenerate the editable source.

The first supported original gameplay witness is the Bates guards' heartbeat
(script 02894). The owned Inventory workshop supplies a separate scripted door,
a private message handled by a client script, and a delayed idle callback.
Structural conversion of all scripts does not mean the original campaign runs.

| Coverage | Current evidence |
| --- | --- |
| Conversion | All 2,399 SCR modules strictly compile with TS7; 709 DLG files are indexed. |
| Runtime operations | 22 named action APIs, three generated control-flow operations and ten condition APIs, including opt-in host dialogue/party/currency capabilities. The complete catalog describes 142 actions and 53 conditions. |
| Static operation subset | 712 scripts contain only those operation names. Required host services, operand selectors, dependencies and original semantic fidelity still require validation. |
| Witnessed behavior | Original 02894 guard heartbeats in the native Bates client, original 01162 through its recovered Caladon door attachment headlessly, actual 01267/01266 Bates stair attachments in a headless two-map world, and the owned scripted-door/client-message scenario. |

Run `npm run verify:scripts` for the private operation coverage and original 01162
reports. It also executes converted SCR1644 through Sogg's actual recovered MOB
Dialog attachment with controlled first/following/waiting/dismissed/jilted state
and verifies DLG entry selection and rollback. This does not exercise the DLG
conversation itself. These reports separate conversion, implemented operations
and witnessed behavior; the static subset is not a playability count.

## Import, edit and build

On this development installation:

```sh
npm run import:scripts
npm run build:engine
npm run build:scripts
```

The importer defaults to `local-data/unpacked_data.zip`. Original developer
symbol descriptions come from the local C++ project's
`Data/data_wip/mes/Arcanum/semes` directory. Supply another extracted description
folder with `npm run import:scripts -- --descriptions PATH`.
The source archive and description files are local inputs, never downloaded or
published by this workflow.

Edit `local-data/scripts/arcanum/src/scripts/*.ts` and
`src/symbols/SharedSymbolCatalog.ts`, then run `npm run build:scripts` and restart
the world. A changed source or helper changes the compiled content identity;
checkpoints from a different build are rejected. Development saves are disposable.

The initial archive contains 2,399 SCR files (2,396 campaign scripts and three
module-template scripts), 23,858 instruction rows and 709 indexed DLG files.
`import-report.json`, `script-index.json`, `dialogue-index.json` and
`import-state.json` record the source identities and conversion diagnostics.
The DLG index does not implement dialogue expressions.
Eight explicit indexing diagnostics remain, including an original multiline
dialogue record. The 709 count is a file inventory, not complete dialogue-record
recovery.

Reimporting the same input is a no-op and reports files edited since import.
A changed archive, symbol input or generator version writes a separate candidate and a
comparison report. It never overwrites the editable source. Merge a candidate
explicitly after reviewing its differences. Only compiled output is disposable.
Converter changes that alter output must bump `GENERATOR_VERSION`.

## Readable code and stable identities

Each original row has a named TypeScript function. Conditions use ordinary `if`
statements; operations call named game APIs. `flow.jump(otherFunction)` returns a
continuation to the engine's bounded trampoline. It does not recurse through
JavaScript calls. All original numeric entry lines remain addressable.

```ts
import { defineScript, flow, defineDataKeys, schemaFromDataKeys, bindDataStore } from '@openarcanum/agate/script-api'

const sharedKeys = defineDataKeys({
  lastDoorUser: {
    default: null,
    validate: (value: unknown): value is string | null => value === null || typeof value === 'string'
  }
})

export default defineScript({
  id: 'my-module:door',
  name: 'Welcoming door',
  realm: 'server',
  sharedSchema: schemaFromDataKeys(sharedKeys),
  entryPoints: {
    0(ctx) {
      const timesUsed = ctx.attachment.counter(0)
      timesUsed.value += 1
      const shared = bindDataStore(ctx.shared.data, sharedKeys)
      shared.set('lastDoorUser', ctx.playerObject?.id ?? null)
      ctx.ui.message('Welcome back.', ctx.attachee?.id)
      return flow.runDefault()
    }
  }
})
```

The build tool supplies the SDK alias and emits its runtime bindings. The SDK
is also exposed through `@openarcanum/agate/script-api` with declarations.
See the owned [door](../examples/inventory-workshop/scripts/door.ts) and
[presentation handler](../examples/inventory-workshop/scripts/presentation.ts).

Original developer descriptions provide named global aliases. The imported
symbol catalog maps every alias to the original numeric identity. For example,
`symbols.flags.pcBoughtBatesHouse` refers to flag 2676, and
`symbols.variables.batesDoorGuardDeaths` to variable 1012. Named context aliases
and numeric references access the same cells. Changing a name must preserve its ID.
Conflicting descriptions, including flag 2730, retain a generic ID-based name.

The binary format contains no local-variable names. Scratch references therefore
start as `localNumber0`/`localObject0`, with explicit descriptive names where
reviewed. Local aliases are references to invocation cells, not copied values.
The import's `reviewed-aliases.json` can declare local names per script without
changing their indices:

```json
{
  "variables": { "1012": "batesDoorGuardDeaths" },
  "flags": { "2676": "pcBoughtBatesHouse" },
  "locals": {
    "arcanum:1000": {
      "numbers": { "0": "distance" },
      "objects": { "2": "guard" }
    }
  }
}
```

Invalid or colliding names reject the import. Changes to this reviewed map
produce an import candidate for review; existing edited TS stays untouched.
The imported source retains source hashes, original line markers, template
flags/counters, file flags and meaningful opcode names. Unsupported operations
remain visible calls and fail with script/row/operation diagnostics.

## Context and persistence

| API | Scope and lifetime |
| --- | --- |
| `ctx.shared.flags`, `.variables`, `.data` | Saved module/world state shared across its scripts. Original numeric cells are module-qualified. |
| `ctx.player`, `ctx.playerState(selector)` | Saved state of the selected actual player character. |
| `ctx.attachment.flag()`, `.counter()`, `.data` | Saved state of one object's attachment slot. Four counters are bytes; flags are 32 bits. |
| `ctx.locals`, `ctx.localNumber()`, `ctx.localObject()` | Fresh ten numeric and ten object scratch cells per invocation. |
| `ctx.data` | Saved custom state for the server script definition; session-local custom state for a client definition. |
| `ctx.triggerer`, `.attachee`, `.extra`, `.playerObject` | Immutable object identity views. Mutations use the game APIs. |

Optional `dataSchema`, `sharedSchema`, `playerSchema` and `attachmentSchema`
provide versions, defaults and runtime validators. Persistent data must be finite,
bounded JSON: primitives, arrays and plain objects. Store object IDs, not object
wrappers, functions or cyclic graphs. Nested calls share a transaction and world
services while receiving fresh scratch cells and the original call's correct
header/target rules.

Use `defineDataKeys` to declare named custom keys, defaults and runtime guards.
`bindDataStore(scope, keys)` exposes typed `get` and `set`: misspelled names and
values of the wrong TypeScript type fail compilation. The same helpers work with
`ctx.data`, `ctx.shared.data`, `ctx.player.data` and `ctx.attachment.data`.
The owned workshop demonstrates all four server scopes and client-local data.

Binding rejects malformed existing values before adding missing defaults and
revalidates declared keys before the transaction commits, including changes made
through the compatible raw JSON API. Defaults, object reads and object writes are
independent copies; edit a returned object and call `set` to save it. A binding
opts that invocation's scope into these declared keys. Use `schemaFromDataKeys`
as the matching scope schema to also validate the entire store during checkpoint
restore, before a handler runs. Its versioned schema requires exactly the declared
keys. Raw JSON stores and independently authored schemas remain supported.

`RunDefault` permits the engine's ordinary interaction. `SkipDefault` commits
successful script changes while suppressing that interaction. A script fault
rolls back its pending state, object changes, timers, RNG and messages. Door
preconditions and default writes are prepared before committing the script.
Client presentation is published after success to joined owner sessions only.

Execution is synchronous and bounded to 1,000 handler steps and 32 nested calls.
These are engine limits for generated flow; trusted arbitrary JavaScript is not
sandboxed. Original "every" conditions require a nonempty selection; selector
resolution and quantifier behavior live centrally in the SDK.

## Host-driven dialogue transactions

`draft.guard(() => ...)` encloses synchronous host orchestration in the same
fault boundary as nested script operations. An escaped helper error poisons
the entire draft even if an outer driver catches it. The guard rejects promises
and is revoked after preparation. Effectful item/gold transfer adapters require
this capability so their own validation faults cannot commit earlier effects;
see [barter transaction boundaries](BARTER.md).

`ScriptEngine.prepareDraft()` lets a trusted authority service stage original
DLG effects and SCR continuations in the same transaction. It exposes five
bounded operations: read a live attachment flag, write a flag, invoke a script,
draw from the saved world RNG, and enlist an already prepared reversible host participant. It does not expose
the mutable snapshot. The synchronous capability expires when preparation
finishes; a caught failing draft operation still rejects the candidate.

```ts
const dialogAttachment = { id: `${npcSourcePath}#9`, scriptId: dialogueScriptId }
const transaction = engine.prepareDraft(draft => {
  draft.setAttachmentFlag(dialogAttachment, 31, 1)
  draft.enlist(preparedReactionChange)
  draft.invoke({
    scriptId: dialogueScriptId,
    attachmentId: dialogAttachment.id,
    attachmentPoint: 9,
    entryLine: originalScriptEntry,
    attacheeId: npcSourcePath,
    triggererId: playerId,
    playerId,
  })
}, { scriptId: dialogueScriptId, line: originalDialogueLine })
transaction.commit()
transaction.flushEffects()
```

The attachment identity includes its expected current script. Removed or
replaced bindings reject the operation; flags and counters are never reset by
re-registering the attachment. Each invocation receives fresh scratch locals
and shares pending attachment/module state, timers, RNG and effects. All draft
operations and script handlers consume the same execution budget.

`ScriptHost.prepareDialogues(requests, draft)` receives the same active draft
before its candidate is validated and sealed. It can stage the selected NPC
line's LF/RE effects and session change together with the opening SCR hook.
Existing hosts may ignore the second argument. Host preparation has no external
effects; an enlisted participant provides `apply`, `rollback` and optional
`publish` and `discard`. `discard` releases uncommitted reservations without
publishing or undoing committed gameplay. It runs on preparation failure,
unused/stale transaction cancellation, failed application after rollback and
world disposal. A committed transaction retains its resources until explicitly
rolled back or the world tears down. Started participants roll back in reverse order, including a
partially failing participant, and cleanup faults do not skip remaining undo.
Reentrant preparation, commit, restore, registration and disposal are rejected
through preparation, application, rollback and publication.

Publish private pages/messages only through `publish` or the script presentation
queue. Delivery runs once after successful commit. Publisher failures are
reported through `reportPublicationError` (or logged), retained in detached
`transaction.publicationErrors`, and cannot turn committed gameplay into a
rollback or replayable failed choice. A newer commit invalidates an older
unpublished transaction. Prepared snapshots and captured script contexts cannot
alter the sealed candidate after preparation.

## Gold API

Server contexts expose `goldAmount(object)`, `hasGold(objectOrNull, amount)`,
`adjustGold(objectOrNull, signedDelta)` and `transferGold(from, to, amount)`.
Reads observe pending quantities and caches in the same draft. Gold remains a
real inventory object; there is no scalar wallet. Original condition2 and
action35 use the same host currency service. Null hasGold selections are false;
nonempty quantified selection and signed inclusive comparisons are preserved.
Null/zero adjustments do nothing, unsupported hosts or arithmetic overflow
fault the entire draft. Clients receive approved private inventory projections.
See [currency behavior and remaining barter work](BARTER.md#runtime-currency).

This API supplies atomic execution machinery, not a party/reaction service.
An integration that stages membership and then invokes SCR must also provide
party reads from that pending ledger; the ordinary host's committed-party reads
cannot stand in for it. Source DLG evaluation and live conversation integration
are tracked in [dialogue and party coverage](ORIGINAL_DIALOGUE_AND_PARTY.md).

## Loading and authority

A manifest identifies each namespaced script, realm, source hash, compiled hash
and additional source/helper hashes. The loader verifies versions, hashes and
paths and maintains a fresh module cache for each session. Editing the canonical
TS requires rebuilding; editing compiled output alone fails integrity checks.
World/session disposal clears module caches, persistent in-memory stores and
scheduled calls. Disposed engines/loaders refuse further execution, and previously
prepared transactions cannot commit or publish effects into a later session.

Server contexts own gameplay state and transactional operations. Client contexts
contain presentation events, local data and UI APIs. The workshop's client
module counts and displays private messages. No executable source, filesystem
path or arbitrary script selection is accepted through client commands.
Presentation events carry an epoch, sequence and world revision. Loading a
checkpoint advances the epoch, clears client state and discards stale messages.
Messages are transient and are not replayed to newly joined clients.

Version 1 accepts **trusted locally installed modules**. It does not isolate
untrusted downloaded code from Node or the current Electron renderer.

## Bindings, time and supported scenarios

`rules/ScriptBindings.json` stores object source paths, original event slots,
script identities, attachment flags and four counters. Null script IDs preserve
explicit empty slots. Instance overrides and prototype defaults remain distinct.
Original slot 1 is Use; slot 19 is Heartbeat. Other recovered slots are retained
without claiming their events are implemented.

The local MOB recovery tool validates identity, type, prototype and location
against converted data before writing bindings:

```sh
node @openarcanum/agate/tools/recover-scripts.cts \
  --archive local-data/unpacked_data.zip \
  --prototypes ../my_projects/OpenArcanumCpp/Data/\#UNPACKED.zip \
  --converted 'local-data/archives/Bates Mansion Lev 2.zip' \
  --data local-data --map 'Bates Mansion Lev 2'
```

Sector recovery parses sequential records and preserves source offsets, object
ordinals, tile coordinates and inherited/cleared attachment distinctions.
Ambiguous correlation must be reported instead of assigning a nearby object.
The Bates recovery retains all 343 original static attachment tables in private
evidence and correlates 84 interactive static objects plus 53 MOBs. Ten unmatched
interactive records and unbound wall identities remain explicit; no wall script
event is enabled. Its 31 portals have no original script attachment. Eight
Scenery Use attachments are recovered. Selected Bates stair hooks execute in the private two-map travel world; other destinations remain undeclared.

`rules/ScriptModule.json` selects a manifest and explicitly enabled original
heartbeat scripts. The current retail profile enables 02894; recovered 01195 and
other unsupported events stay outside that profile. Script 01162 is a genuine
recovered headless door-gating witness. Complete Scenery behavior, undeclared travel destinations, unlock
scripts, original quests, DLG expressions, combat and full NPC AI are unfinished.

The server advances script time while the actor is idle. Game time advances 8x
elapsed time with a 250ms elapsed cap, and freezes during local pause/checkpoint
IO. There is no offline catch-up. Generic `ctx.game.schedule` delays use game
seconds; the original `callScriptIn` operation applies its additional 8x scaling.
`callScriptIn` starts a fresh Use invocation with no extra object. `callScriptAt`
remains unsupported. Signed division truncates toward zero; a zero divisor leaves
the destination unchanged. Signed division overflow faults and rolls back the
transaction. Attachment counter writes wrap to one byte. These behaviors were
checked against the supplied executable's instructions in Ghidra; reference-game
input/output tests for these arithmetic cases remain outstanding.

Noncombat heartbeats use the reconstructed distance-based delay and initial
jitter, with saved due time/RNG. Off overrides are owned by object instances;
rendering, targeting and collision consult them without editing prototypes.
For an explicitly opted-in [AI profile](AI.md), a live Heartbeat also controls
default-AI permission: RunDefault permits, SkipDefault denies, and a removed
slot permits reconsideration. Unsupported or faulting hooks fail closed.
Schema 11 / rules v16 checkpoints retain those overrides, attachment removal,
script stores and pending calls, validating restored collision against candidate
state. Protocol 7 carries the public object changes and private presentation.


## World travel capability

`ctx.game.teleport(target, mapId, [x, y])` stages controlled-player travel inside
a declared world. The original `actions.teleport` API takes a MapList key and
original X/Y operands. Both use the current transaction; later faults roll back
travel with script state, Off changes and messages. Nested invocations retain
the same world services, and delayed calls continue on the shared clock while
the player is away. Client contexts have no teleport capability. See
[world travel](TRAVEL.md) for schemas, authoring and original evidence.

## Original dialogue hooks

The opt-in server API now stages original Dialog requests with separate SCR
source and DLG entry identities, and supports immediate-leader and jilted
queries through an authoritative party service. Runtime sessions and readable
DLG conversion remain in progress. See
[original dialogue and party foundations](ORIGINAL_DIALOGUE_AND_PARTY.md).

## Original campaign capability

Opted-in server worlds expose named story, quest, rumor, area and training APIs
through `ctx.game`. Reads and writes share the current transaction with dialogue,
quest XP, progression and RNG. `questState(null, id)` reads module state;
character operations require registered PCs. Original story operations42/43 are
connected. Other campaign opcodes remain unsupported until their complete
semantics are verified. See [original campaign state](ORIGINAL_CAMPAIGN.md) for
source admission, saved state, examples and the remaining gameplay boundaries.
