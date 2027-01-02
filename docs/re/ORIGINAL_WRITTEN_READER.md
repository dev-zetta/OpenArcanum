# Original written-item reader

The shared reader selects original book, note, telegram and plaque text, measures
the original bitmap fonts and preserves book page continuations. Ordinary held
Written items can now expose owner-only Read, execute their original Use hook,
and open a bitmap modal with local page controls. The supplied Eakins book has
a public-command and fresh-server restore witness. Other text modes have content
and bitmap coverage; their actual world attachments remain separate gates.
[Newspapers](ORIGINAL_NEWSPAPERS.md) retain their existing reader.

## Native modes and source content

| Subtype | Mode      | Source                  | Selection                                                     |
| ------- | --------- | ----------------------- | ------------------------------------------------------------- |
| 0       | Book      | `mes/gamebook.mes`      | Start through start+9; formatted paragraphs, two page columns |
| 1       | Note      | `mes/gamenote.mes`      | Ten consecutive literal rows, appending LF after every row    |
| 2       | Newspaper | `mes/gamenewspaper.mes` | Separate existing headline/body/filler reader                 |
| 3       | Telegram  | `mes/gametelegram.mes`  | Ten literal rows, appending row1012 after every row           |
| 4       | Image     | No text lookup          | Start line selects an interface image; separate operation     |
| 5       | Schematic | Learning path           | Separate operation, not a text reader                         |
| 6       | Plaque    | `mes/gameplaque.mes`    | Formatted consecutive rows in one white-tinted text region    |

A missing row stops selection. A present empty row remains present. Books and
plaques retain the native signed start+10 bound, including overflow behavior.
Notes retain literal leading digits: a street address is not a font declaration.
The telegram has11 fixed masthead elements and its separate row1011 disclaimer;
its final body row receives the separator too. The written end-line field does
not control this native reader.

`loadOriginalWrittenContent` accepts an explicit four-source declaration,
verifies full raw hashes, captures all references before asynchronous reads and
keeps detached private MES tables. It returns immutable documents. The patched
supplied module contains330 book rows,24 note rows,34 telegram rows and35 plaque
rows. Retail text and assets are not embedded in public code.

```ts
// Internal read-only operations; these grant no item, Use or UI authority.
const document = content.read('book', 1010)
const pages = layoutOriginalWritten(document, id => fonts.get(id)!)
```

## Text-stream correction

MES004D4920 opens `rt`. Archive open53CF50 sets text bit8; archive character
reader53C3B0 converts CRLF to LF, retaining a bare CR and pushing its following
byte back. The shared `parseOriginalMesTextMode` applies that projection before
the bounded lexer. `parseOriginalMes` remains the raw-byte API for callers with
different stream ownership. Raw source hashes always include the untouched CRLF
bytes.

Both the new catalog and existing newspaper content use the verified text-mode
projection. This corrects extra CR glyphs/widths and newline behavior. The change
introduced rules148; rules149 added native item attachments and map discovery.
Rules150 and protocol42 added private bitmap reading. Rules152 and protocol43
added transactional direct script presentation and declared images. Current
rules152 and World76 add saved per-item Written starts; protocol43 remains.
Changed content or rules identities reject earlier development saves; Native20, campaign2
and item-birth3 remain. Direct paragraph decoding
still preserves a bare CR supplied in its input.

## Font metrics and continuation

Original535D10 selects unsigned character byte minus31. Frame selection502C40
maps a negative index to the **last** frame and an oversized positive index to0.
TAB adds20 to horizontal advance. The native advance is frame hotspot.x, while
the final byte's width test uses its pixel width. The shared kernel supports the
original Windows1252 bytes and rejects text outside that encoding explicitly.

Wrapping535C40 records spaces before their advance and hyphens after it. It
consumes the break byte; empty/trailing-LF lines occupy height. Unbreakable
oversized words retain the native measurement failure/zero-height behavior.
Paragraph fitting56C800 is a distinct pass: it measures prefixes terminated at
SPACE or LF and consumes the last fitting separator. It must not substitute the
glyph wrapper's hyphen rule.

The book uses the recovered `(227,57,200,290)` and `(476,57,200,290)` rectangles.
Each column retains a row and byte cursor. Paging56BFC0 advances two columns per
spread and stops at the native100-column limit. The kernel preserves even a
nonprogressing oversized-font continuation within that bound. Plaques have one
region and no book paging. Notes and telegrams use fixed body fonts and clipping
rectangles, without book pagination.

`rasterizeOriginalWrittenText` supplies bounded RGBA8 glyph masks from a genuine
captured font, with transparent index0, ordinary black tint and plaque white
palette tint. Returned pixels are independent and own no GPU or game state.
Private compositions use the original backgrounds and glyphs. Native535850
advances TAB without blitting its fallback frame. Drawing535570 uses SPACE
height for row placement and admits complete rows only; measurement535390
retains its distinct first-byte height rule. A later unbreakable-word failure
keeps already drawn rows even though whole-paragraph measurement returns0. These
distinctions prevent stray control glyphs, erased prefixes and partial final rows. The browser PNG roundtrip and
modal controls are tested separately from Wine visual parity.

## Evidence and remaining integration

Read-only Ghidra exports on independent project clones recover reader selection,
page callbacks, partial fitting, font measurement, frame fallback, stream mode
and CRLF translation. Exact function bodies and layout tables are compared with
the supplied executable bytes. Owned tests cover the distinct boundary rules,
source/alias isolation, text-mode behavior, cursor continuation, the page cap,
font identity, byte encoding and glyph pixels. Private-data tests exercise the
actual patched catalogs and eight original font assets, reconstructing selected
books across all their computed columns.

## Scripted item creation and the original Eakins book

Version3 inventory-recipe descriptors admit complete native script headers for
explicit birth-only prototypes. Older descriptors and stock recipe5 retain their
native-null attachment policy. The catalog retains the original sparse array,
its source span, explicit empty slots, flags and four counters. Creation enrolls
these headers through attested physical slots in the same transaction, before
insertion hooks can run. Enrollment invokes no script. Repeated enrollment
preserves edited counters, replacements and explicit removals. Saved active
births must include every original header identity; dropping a Use header is an
invalid checkpoint, rather than permission to bypass the hook.

The actual Eakins book is basic14070/serialized14090, subtype0, start1020,
with native Use1891. It now passes original-data creation, public pickup,
authoritative invocation of that original hook, exact52-section rollback and
fresh-server save/load. Its supplied PRO, artwork and editable converted script
remain unchanged. Builds regenerate compiled modules with the updated scripting
runtime, producing new module hashes and content identity. The witnessed branch
reveals area44 and advances quest1103 to2;
the branch requiring NAME2021 and awarding completion remains a separate gate.

The hook exposed two missing operations, now backed by executable evidence:

- SCR49 `markMapLocation` evaluates the area number before selecting the first
  object.4CAFD0/4CAF50 own null/non-PC and controlled-player behavior. The current
  Source world has one controlled PC; discovery stages its character ledger and
  notification atomically. Other client/peer ownership needs its own adapter.
- Condition17 `objHasItemNamed` captures the object selection, then reads the
  signed NAME number.462480 scans the holder's dense current inventory by NAME,
  rather than prototype ID. The existing inventory owner supplies staged reads.
  ANY and EVERY require at least one match, including the original empty-list
  behavior. A missing or invalid provider faults the script.

The readable SDK exposes `ctx.game.markMapLocation(player, areaId)` and
`ctx.game.hasItemNamed(holder, nameId)`. Item-origin quest writes retain the native
non-NPC reaction guards:4C0D00 returns the neutral non-NPC reaction and4C0DE0
performs no reaction write. Actual NPC givers still require the social service's
reviewed NPC/reaction state; unavailable attachees cannot masquerade as null.

## Private held-item Read and bitmap UI

The host loads `rules/OriginalWrittenContent.json` and
`rules/OriginalWrittenAssets.json` together. The first declares the four raw MES
sources above. The second uses format `openarcanum-original-written-assets`,
version1 and profile `original-written-bitmap-v1`, with `interfaceMes`, `fonts`
and `backgrounds` arrays. Version2 additionally declares an `images` array;
version1 retains its existing identity. Every reference contains a local relative path and
full raw SHA256; font/background entries also carry their numeric interface ID
and exact `sourceEntry`. Interface MES must resolve each original entry.
The private supplied catalog uses fonts28,37,171,479,480,481,497,744 and
backgrounds477,489,491,633. Each background has one668-by-400 frame. These raw
retail files and declarations stay private. Optional catalogs being absent does
not invent a reading capability.

The inventory advertises `original-written-use-v1` with one self target only
when the current native item is actually held and its ordinary Written flags,
subtype and mana-store fields permit reading. The host retains the actual item
allocation, invokes its native Use1 header in the same authoritative draft,
checks realtime AP ownership, and respects RunDefault/SkipDefault and a dead
reader. It rechecks the holder and validates the complete document and local
asset availability before committing the hook's effects. A fault rolls back
pending script/campaign changes; there is no fallback that bypasses the hook.

Only the requesting owner's ACK contains the validated document and catalog
identity. Public snapshots contain neither text nor bitmap declarations. The
client loads a fixed local catalog, validates that identity, and caches genuine
assets for its world session. Packets grant no path, URL or executable loader.
A world reset disposes that cache and prevents late loads or ACKs from opening
a reader in another epoch or player allocation.

The modal displays the original bitmap with an escaped accessible transcript.
Previous/Next and arrow/PageUp/PageDown controls change local presentation;
they never invoke another Use hook. Opening a second Written reader closes the
existing newspaper/book window, matching the native toggle. Escape, keyboard
isolation and focus restoration have native Electron coverage. The close/page
control skin is modern; original button artwork and full Wine visual comparison
remain unqualified.

The actual Eakins witness now uses public pickup and Read, returns three bitmap
spreads, retains native1891 and observes the area44/quest1103-state2 effects.
It verifies owner privacy, observer/other-target refusal, asset-failure rollback,
stale epochs, missing-header refusal and all52 checkpoint sections through
same-server and fresh-server restoration. Asset-fault public assertions compare
script/campaign state before any pause boundary; exact52-section fault rollback
is checked in the synchronous draft. Pause commands legitimately advance time
and must not be treated as a no-op checkpoint boundary.

Actual non-book world attachment coverage,
native1891's NAME2021 completion branch and schematic learning remain subsequent
work. The generic Scroll item type is a separate spell-casting path.

## Direct script presentation and original images

SCR64 `writtenUiStartBook`, SCR65 `writtenUiStartImage` and SCR114
`startWrittenUi` now stage book, image and plaque presentations. Editable code
can call `ctx.game.showBook(recipient, row)`, `showImage(recipient, interfaceId)`
and `showPlaque(recipient, row)`. Numeric operands are evaluated before the
original FIRST object selector. A null or noncontrolled recipient opens no local
window. Native4EE290 routes a controlled PC locally and other registered PCs
through a peer packet; this Source host currently owns one player seat. A
future multiplayer peer adapter must supply its own recipient ownership.

The actual World, script bindings, player allocation and captured catalogs are
checked before reading content and again at transaction preflight. Missing art
or a later script fault rolls back state and pending presentations. Effects
flush after commit, with a limit of64 written displays per transaction. Owner
events carry a detached document, catalog hash, map, map epoch, script epoch,
revision and sequence; observers receive none. Direct displays have no invented
inventory item ID. Client scripts gain no authoritative mutation API.

The client shares an ordered reading queue between private events and item
ACKs. Two displays retain the native open/close toggle even if the first local
asset load is slow. Resetting the world revokes queued work; delayed events
cannot open a window for a different player allocation, map or content identity.

Native56C050 mode4 uses the start field as an interface-art ID without MES text
lookup. Version2 catalogs admit explicitly declared, fully hashed original
images with one668-by-400 frame. IDs788 (Tulla mural),803 (Mazzerin diagram)
and816 (BloodStone) are included in the private witness fixture. Image documents
contain only the numeric ID, never a path or URL. Held Written subtype4 uses
the same image preparation path; actual recovered image-item placement remains
a separate gate. An image has one page and no text-pagination controls.

The opt-in Source witness invokes the original2919 book,2881 plaque,2686 mural,
2817 diagram and1185 entry2 BloodStone display functions explicitly. It does not
claim recovered manual, stone or mural MOB attachments, or the full1185 quest
branch. An owned editable example installs a declared Use override on the
existing Eakins book, suppresses its default action and presents book1050 while
retaining the original source-slot proof. Its original text-start field stays
1020. This distinguishes a mod override from alteration of retail source data.

Technical manuals are Generic items with original Insert30017/Remove30018
hooks that maintain stat effects77/78. Those passive effects and public Generic
manual Use remain unsupported; the direct display API does not bypass them.
SCR94's native setter targets Written field203; its saved runtime owner is
described below.

## Saved Written start fields

SCR94 `setWrittenStart` selects the original FIRST object, evaluates the signed
number, then checks native TYPE13 (Written). Other registered native types are
no-ops. The readable server SDK exposes `setWrittenStart(item, row)` and
`writtenStart(item)`. Full signed32 values are valid field values; selection does
not require that a text row currently exists. Native null-handle behavior has no
verified adapter yet and faults explicitly, rather than reporting a silent
successful write.

`AuthorityOriginalWrittenStarts` owns runtime field203 in each world. Converted
components and prototypes retain their immutable original construction values.
The server merges the runtime value only after authenticating the actual
ScriptEngine, Ownership, Source host and item allocation. Held books, notes,
telegrams, images, plaques and newspapers read this owner, including a staged
change made earlier in the same Use transaction. An original source component
edit cannot impersonate an authorized field update.

The owner retains the original item identity and source scalar header alongside
each saved override. World76 checkpoints add `originalWrittenStarts`, giving52
sections excluding `savedAt`. Restore validates rows against the actual current
or prepared item universe, then applies and undoes the state with the other
world participants. Newly restored objects use the Manager's genuine common
registration and allocation stamp until publication; they cannot borrow a live
lease before registration. Same-draft writes on newly born items use their
actual birth/Ownership scope and allocation lifetime. Source mismatches, unknown items, duplicate rows, accessors
and invalid numeric values are refused. Earlier development saves are
incompatible; protocol43, Native20, campaign2 and item-birth3 remain.

The supplied Panarii pamphlet is basic14069/serialized14089, book subtype0,
source start0, with original Insert21 script1832. That script chooses109..113,
multiplies by10, sets the item's runtime start and marks local attachment flag1.
Native dropping may place the pamphlet in a junk pile and insert other nearby
ground pamphlets into that pile too. Their original Insert hooks initialize
each item separately. The return transfer follows the actual container holder.
The private fixture declares the unchanged original prototype, native script
header and original book ART. The Source witness uses actual creation, public
pickup and Read, then checks repeated Insert, drop/pickup, independent instances,
rollback and same/fresh-server restoration. This is an original prototype and
attachment witness; a recovered placed pamphlet MOB is still a separate gate.

`examples/written-state-workshop` demonstrates an editable Use override that
selects book1050, reads its own staged value and returns RunDefault. It also
provides a late-fault example. No retail text, scripts or artwork is included.
Generic technical manuals' Insert/Remove stat effects remain separate work.

The supplied telegram and stone-plaque ARTs contain opaque trailing bytes after
their declared frame. Strict complete-record decoding rejects them. Existing
`trailingData: 'preserve'` can retain those bytes without assigning semantics;
this increment does not weaken the default decoder or claim background parity.
Further bitmap clipping/baseline and full drawing acceptance require a native
comparison. Full campaign coverage and performance are separate gates.

Private evidence: `local-data/research/2026-11-13-native-written-reading/` and
matching `local-data/test-results/2026-11-13-native-written-reading-*` receipts.
Scripted-birth evidence: `local-data/research/2026-11-13-native-written-hooks/`
and `local-data/test-results/2026-11-13-native-written-hooks-*` receipts.

Private bitmap/UI and public Read evidence: `local-data/research/2026-11-14-native-written-ui/`
and `local-data/test-results/2026-11-14-native-written-ui-*`. Native routine
bodies are checked against the supplied executable on independent Ghidra clones.

Direct-presentation evidence: `local-data/research/2026-11-14-native-written-script/`
and `local-data/test-results/2026-11-14-native-written-script-*`. Source rollback,
private delivery, restore and native Electron image checks have separate
receipts; none establishes full Wine visual parity or campaign acceptance.

Mutable-field evidence: `local-data/research/2026-11-14-native-written-start/`
and `local-data/test-results/2026-11-14-native-written-start-*`.
