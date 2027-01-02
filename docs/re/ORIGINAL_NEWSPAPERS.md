# Original newspapers

Original SCR85 and editable `ctx.game.queueNewspaper(articleId, priority?)` now
stage the same world-owned queue. Original1707, Crossing the Bridge in Shrouded
Hills, can set flag2315 and queue its three stories in one transaction. A later
failure rolls back the queue, flags, RNG and other pending effects together.
Clients cannot mutate this campaign state.

```ts
// Server script; a nonpriority story follows existing pending editions.
ctx.game.queueNewspaper(articleId)
// Priority inserts immediately after the current edition.
ctx.game.queueNewspaper(urgentArticleId, true)
```

Article IDs remain signed32 original identities. The typed SDK requires a
boolean priority; legacy SCR85 evaluates both numeric operands in their original
order and treats every nonzero priority operand as true. Missing campaign
services, invalid operands and asynchronous or nonvoid host results fault with
the script, original row, operation name and opcode. Catching that exception
inside a script does not make its transaction committable.

## Native storage and ordering

| Cells | Meaning                                              |
| ----- | ---------------------------------------------------- |
| 0–3   | Historical editions, initially −1                    |
| 4     | Current edition, initially generic5000               |
| 5–24  | Pending editions and significant unused tail storage |

Fresh allocation has count5 and zeroes in cells5–24. Duplicate detection for
article IDs below5000 scans **all cells4–24**, including cells beyond the count;
it excludes history0–3. Generic IDs5000 and above bypass that check. This means
queuing ID0 into a fresh queue is a no-op.

Ordinary insertion appends at the count, or replaces cell24 if full. Priority
insertion shifts the pending tail, writes cell5 and leaves the current edition
unchanged. Count saturates at25. After original1707, count is8 and cells4–7 are
`[5000,1190,1230,1070]`. The save codec retains every cell, with strict own-data
validation, rather than truncating to the counted prefix.

The nested campaign checkpoint remains version2 and World schema75 remains.
Held-item reading uses protocol41, item-birth schema3 and rules148. Compiled
module hashes also participate in content identity. Earlier development saves
are rejected; there is no old-save migration.

## Verification and limits

Read-only Ghidra exports on independent project clones were compared with the
supplied executable bytes. The action85 table cell0044AF0C selects004494A7,
whose two numeric reads call004BF140. Queue insertion004BF140, duplicate scan
004BF1D0 and load/save004BF0C0/004BF100 establish the rules above. Reset004BF080
does not clear an existing tail; the implemented initializer represents a fresh
calloc allocation, not an in-place module reset.

The complete original SEC88248157567 round-trips byte for byte through the shared
format codec. It contains four1707 tile attachments, ordinals20–23, at original
local coordinates(34,27–30), projected to runtime(84187–84190,90082). Raw next
pointer words, flags, counters and source spans remain intact.

Focused tests cover ordering, capacity, unused-tail duplicates, signed endpoints,
strict input validation, world isolation, rollback, source diagnostics and the
actual private readable1707 module. A genuine original-data server verifies:

- Direct original1707 invocation commits flag2315 and its exact queue; repeat
  invocation leaves the checkpoint unchanged.
- Applied undo and a later participant failure restore all51 checkpoint sections.
- A genuine PC walk brings William within range; his actual1330 heartbeat takes
  the bridge-flag cleanup branch. He becomes Off/Destroyed while retaining his
  conscious HP/fatigue state, with no fabricated corpse or dialogue opening.
- A fresh server restores all51 sections exactly, retains the queue and removed
  actor, and continues idle simulation for1600 game milliseconds. Both server
  processes shut down cleanly with no application diagnostics.

The Source test invokes1707 directly. It **does not** witness a physical crossing
of its bridge tiles. Existing tile-hook ownership checks remain in force. This
also does not establish rendered/desktop behavior, Wine parity or performance.

Daily publication/event27 is now implemented separately from insertion. A
world-owned service loads an explicit `rules/OriginalNewspapers.json` declaration,
checks the calendar identity and source MES hash, and uses the existing saved
server host-event queue. It does not allocate an actor animation slot or attach
this global event to a fabricated PC. Normal object timers still discard null or
destroyed holders; the operand-free world event remains executable.

Native5414CB schedules the first event after `86400000 - startHour * 3600000`.
The actual module starts at15:00, so the first deadline is32400000 elapsed game
milliseconds. Native004BF270 rotates once, then schedules one day from the actual
current clock. Late dispatch does not replay every missed edition. Publication,
next deadline, queue, calendar and RNG join the same authoritative transaction.
Pause freezes this clock; host discontinuous world-time passage retains its own
explicit scope and grants no player Rest permission.

Native004BF2C0 shifts story editions into the four history slots, skips generic
editions in history and leaves stale tail cells intact. Only queue exhaustion
calls004BF330. Its headline callback00460800 resolves through the registered
UI slot at0057C85F to0056CCA0, reading the newspaper MES handle. Prefix parser
0056C9F0 skips digits, one style character and at most one whitespace; the
callback replaces LF with spaces. Source intake preserves that behavior and
uses Windows1252 decoding for the original text.

The native generic scan probes5010,5020,... until the first empty decoded title;
5000 remains a candidate without being probed. The actual supplied module patch
`modules/arcanum.patch0` contains the70875-byte MES, SHA256
`0a67e9ef7f90ef272f97e36a2b4b71c541f6c47457e0ac9ef1f9085461c2ad0d`.
It yields19 generic editions5000–5180. The copied C++ source is byte-identical.
The runtime derives this range from admitted text, rather than hardcoding19.

Native0045B8C0 inserts a new event before existing equal dates. The ScriptEngine
now dispatches equal deadlines newest first, correcting its earlier FIFO order.
The midnight regression schedules a story after the publication timer, with the
same deadline; the story runs first and appears in that day's edition without
a generic RNG draw. Time-passage and NPC fatigue tests use the same rule.
The SDK's bounded zero-delay recursion policy remains in place; this increment
does not reproduce every native TimeEvent processing phase or binary save list.

Publication tests cover the configured first deadline, late dispatch, story
history, original RNG/equal-bound behavior, world isolation, applied undo, late
faults, singleton validation, object-tombstone separation and fresh restoration.
The opt-in Source publication regression uses a new independent fixture with only
the newspaper declaration and source MES added. It exercises actual original1707,
midnight and daily story publication, generic RNG, pause, idle continuation,
invalid-checkpoint rejection and fresh-server51-section restoration. These are
controlled host-time checks, not a wall-clock day or rendered gameplay claim.

## Read-only article documents

Admitted newspaper content now exposes `read(articleId, edition?)`. It returns
an immutable `OriginalNewspaperDocument`, with the original headline, consecutive
body rows, font numbers, alignment, masthead elements and four column rectangles.
The default edition is `tarantian`; `vendigroth` selects its distinct masthead and
font815. All strings remain plain text. Font488 and its glyph selector are
preserved as original font content rather than interpreted as an image URL.

```ts
// Internal read-only content API; this grants no held-item Use permission.
const document = newspaperContent.read(articleId, 'tarantian')
const paragraphs = document.paragraphs
```

Executable0056C050 reads the headline independently, then rows `articleId + 1`
through `articleId + 9`, stopping at the first gap. A missing headline does not
suppress an existing body. A missing first body suppresses filler. Present empty
rows remain present. Paragraph decoding0056C9F0 retains bare CR, LF, tabs and extra
padding; the existing speech-headline callback still replaces only LF with spaces.
Font atoi overflow is outside the verified reader profile and faults explicitly.

Filler is deterministic and consumes no RNG. Module loader0056BAA0 calls004D4550
with keys10 and999: an absent exact key10 gives count0, otherwise existing keys
through999 are counted. The draw loop uses that count as a contiguous bound,
even for a sparse file. Its first filler is signed-truncated `articleId / 10 + 10`,
reset to10 if it reaches the bound; subsequent rows increment and wrap to10.
Missing rows stop the traversal. The document stores one traversal and a nullable
`repeatFrom` index, keeping a repeated filler cycle bounded without guessing font
metrics or how many rows will fit on the page.

Native item reader0056BB60 uses subtype field202 and start-line field203, ignores
the written end-line field here, and selects the Vendigroth background only for
prototype14072. It refuses an unloaded module or dead PC and sends schematic
subtype5 to learning instead. The held-item integration below retains these
gates. The internal read-only content API alone grants no Use permission.

Owned tests cover formatting, gaps, empty rows, sparse filler, both mastheads,
signed IDs, immutability and admitted Windows1252 text. The Source publication
regression also reads published stories/generic editions and an illustrated
article through the actual world content, retaining all51 checkpoint sections
including clock and RNG. That is content acceptance, not inventory Use, TIG font
measurement, column clipping or rendered UI acceptance. Native layout tables and
full exported function bodies are checked against the supplied executable bytes.

## Held newspaper Use and editable creation

`ctx.game.createNewspaper(articleId, mapId, location)` implements native004BF210:
create basic14064 (serialized14084), then set instance field203 to the signed
article ID. The original template's zero seed remains untouched. The real birth
owner, native template, terrain, allocation, ownership and common transaction
attest each constructor override. Item-birth schema3 saves that identity and
rejects a changed retained constructor on same-world replay.

Catalog version2 has an explicit `birthOnlyPrototypes` selection; version1 keeps
its original identity and exact source5 closure. Admitting14064 does not add it
to merchant recipe5. Dependent source catalogs must be rebound to the new content
identity. The new prototype also needs its exact byte-backed light-template
metadata; an inferred zero-light DTO is insufficient.

A created Written item can receive a Use hook with `changeScript(paper, 1, id)`.
The birth owner proves the actual native-null SCRIPTS_IDX source span and exact
active allocation, including pending creation and fresh restoration. Arbitrary
objects, forged ScriptObjects, inactive births and expired scopes cannot supply
that proof. Existing recovered attachment admission remains independent.

The held-item path verifies the actual PC holder, private inventory membership,
Written subtype2, CanUseBox, no target requirement, and nonmagical item flags.
Native00462CC0 runs Use slot1 before its default. The hook gets the paper as
attachee, the PC as triggerer/player, and a null extra object. SkipDefault commits
permitted hook effects and returns no reading document. RunDefault rechecks the
same held allocation and dead-PC gate, then prepares the reading document inside
the same transaction. Faults roll back pending item/script changes and messages.
Native004B7CD0's AP4 call is a no-op in the admitted realtime mode; turn-based
Written Use remains unsupported rather than skipping its future AP owner.

Only the requesting owner ACK contains the document and updated private
inventory. Public snapshots retain a command summary. Protocol41 exposes a
single-self `original-newspaper-use-v1` capability; Written type alone grants
no Read control and the Use capability grants no independent transfer rights.
The client validates a detached, bounded, frozen plain-text document, waits for
its current private ACK and rejects stale map/session/epoch results.

The inventory **Read** action opens a native modal dialog. Escape/Close dismiss
it, focus returns to the prior control, and the dialog keeps keyboard input from
bubbling into game hotkeys. A second successful Read toggles it closed, following
native0056BC00. World replacement and teardown clear the reading session.
Original font488 is loaded from the fixed local, hash-checked
`source/newspapers/NewsIconsFont.ART`. Native00535D10 maps byte minus31, so the
illustrated1030 story's digit6 selects frame23 (80×81), with a black mask and
transparent background. No retail font or image is embedded in public code.

The current text layout is responsive and scrollable. It renders one finite
filler traversal and preserves original font/style/layout metadata; native TIG
font metrics, exact column clipping and pixel parity remain open. Vendigroth
content selection is retained, but the initial admitted creation template is the
Tarantian newspaper. Books, scrolls, schematic learning, headline speech and
newspaper merchant sales remain subsequent work.

The [owned examples](../examples/newspaper-workshop/README.md) contain a spawner,
SkipDefault and a deliberate fault. Binding1080 to original1530 is an explicit
workshop mod choice, not a claim of a recovered retail MOB attachment.

Verification includes strict TS7/production builds; constructor/slot/source and
client lifetime tests; and all179 native Electron UI cases, including Read's
self-target routing, escaped text, illustration presentation, modal focus,
keyboard isolation and focus restoration. Two original-data server processes
verify public pickup/Use, original1530 setting flag2252, SkipDefault, private
ACKs, observer refusal, stale epochs, all51 paused rollback/restore sections and
400ms of subsequent idle game time. Both stop cleanly with no application
diagnostics. These checks do not establish physical bridge traversal, a desktop
original-data playthrough, Wine visual parity, performance or full campaign
coverage.

Private evidence is in `local-data/research/2026-11-13-native-newspapers/`,
`local-data/research/2026-11-13-native-newspaper-publication/`,
`local-data/research/2026-11-13-native-newspaper-reading/`,
`local-data/research/2026-11-13-native-newspaper-use/` and matching
`local-data/test-results/2026-11-13-native-newspaper*` receipts. Retail scripts, symbols
and research exports remain private. SDK, runtime and owned tests are GPL3 source.

## Native archive text-mode correction

The supplied MES is hashed as raw bytes, then read through the recovered `rt`
stream projection: CRLF becomes LF before field parsing, while a bare CR stays.
The earlier raw-byte loader incorrectly retained the CR of CRLF pairs. The new
shared helper corrects newspaper text and includes the stream profile in content
identity. Rules148 reject the earlier text interpretation. Paragraph formatting
still preserves whichever bare CR or LF its caller actually supplies. See the
[written-reader core](ORIGINAL_WRITTEN_READER.md) for the executable path,
bitmap-font/page implementation and outstanding book integration.
