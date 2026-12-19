# Character skill advancement

An explicit skill profile now lets the controlled character spend Character
Points on all **16 skill ranks**. Open **Character** to see invested ranks,
current effective values, governing attributes and available purchases. The
[Combat workshop](../examples/combat-workshop/README.md) supplies the profile;
launch it with `npm run start:combat`.

Melee and Dodge purchases feed the actual authoritative encounter. Original
campaign basic-skill checks can read the same purchased ranks through the
campaign bridge. Rank acquisition for the remaining fourteen skills does not
add their active actions: bow/firearm attacks, throwing, healing, lockpicking,
trap handling and other skill execution remain separate work. Training tiers
remain distinct from invested ranks; this delivery adds no training benefits,
spell purchases, technological disciplines or full technological item effects.

## Private training-tier display

When the actual original Campaign owner is bound, private character responses
may include `skills.basicTraining` with profile
`original-basic-training-v1` and exactly twelve integer tiers from 0 to 3.
The Character panel shows Untrained, Apprentice, Expert or Master only for those
basic rows. Tech skills and worlds without this profile show no training label.
These values are read from Campaign's existing packed bits, not copied into the
progression ledger or public world snapshot.

The client strictly validates and copies the tier array, retains the existing
reply/load revision checks, and rejects a Character Point purchase response that
changes the tier projection. A genuine training reply can refresh it. Displaying
a tier does not implement that skill's active action or every training benefit.
The current service and pending Source acceptance are recorded in
[the AI progress note](AI.md#apprentice-training-implementation-and-pending-source-acceptance).

## Explicit module profile

`rules/CharacterSkills.json` opts a module into the current profile:

```json
{
  "format": "openarcanum-character-skills",
  "version": 1,
  "profile": "original-skill-points-v1",
  "actorId": "16086.json",
  "baseline": {
    "points": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    "technologyPoints": 0
  }
}
```

The sixteen ordered entries are invested ranks from zero to five. The baseline
is explicit module content, included in authoritative world identity. Missing
rules preserve the existing character behavior without skill purchasing. A
converted skill array, a weapon or a UI window does not automatically enroll a
retail actor. A source campaign binding additionally checks that its twelve
initial basic point counts match the declared progression baseline.

| Index | Skill        | Group | Governing attribute |
| ----: | ------------ | ----- | ------------------- |
|     0 | Bow          | Basic | Dexterity           |
|     1 | Dodge        | Basic | Dexterity           |
|     2 | Melee        | Basic | Dexterity           |
|     3 | Throwing     | Basic | Dexterity           |
|     4 | Backstab     | Basic | Dexterity           |
|     5 | Pick Pocket  | Basic | Dexterity           |
|     6 | Prowling     | Basic | Perception          |
|     7 | Spot Trap    | Basic | Perception          |
|     8 | Gambling     | Basic | Intelligence        |
|     9 | Haggle       | Basic | Willpower           |
|    10 | Heal         | Basic | Intelligence        |
|    11 | Persuasion   | Basic | Charisma            |
|    12 | Repair       | Tech  | Intelligence        |
|    13 | Firearms     | Tech  | Perception          |
|    14 | Pick Locks   | Tech  | Dexterity           |
|    15 | Disarm Traps | Tech  | Perception          |

## Purchase and effective-value rules

One successful purchase costs **one Character Point** and adds one invested
rank, worth **four base skill levels**. Admission checks the requested base
level against the current effective governing attribute. Effects do not lower
the base level required to buy the next rank. A rejected purchase changes
neither ranks nor the point bank. There is no refund or decrement command.

| Governing attribute, clamped to 1–20 | Maximum effective skill |
| ------------------------------------ | ----------------------: |
| 1–5                                  |                       3 |
| 6–8                                  |                       7 |
| 9–11                                 |                      11 |
| 12–14                                |                      15 |
| 15–17                                |                      19 |
| 18–20                                |                      20 |

The five rank thresholds therefore require governing attributes of at least
6, 9, 12, 15 and 18. For example, Dexterity 8 permits one Melee rank with base
value 4; a second rank would require base value 8 and is refused. Raising
Dexterity to 9 permits that purchase.

Current effective skill applies the admitted creation-profile skill deltas to
`4 × invested ranks`, clamps to 0–20, then applies the governing-attribute cap.
The supported racial/gender deltas remain separate from invested ranks. This
does not implement arbitrary original effects or monstrous NPC overrides.

A tech-rank purchase also increases raw `STAT_TECH_POINTS` by one, clamped to
its existing 0–210 range. Basic purchases leave it unchanged. This raw counter
is saved and shown privately; it is neither the number of technological
disciplines learned nor a claim that all magick/technology interference works.
Racial/effect adjustments and effective aptitude are separate. The native stat
setter reaches item rewield/effect updates; their complete behavior remains
unsupported by this mundane equipment profile.

The existing original-dialogue aptitude supplier proves a neutral, zero-tech
source profile only. It now checks current canonical Technology Points and
refuses that narrow admission after a tech purchase, rather than reporting a
stale neutral value. Full effective aptitude and technological item interference
need a later source-backed implementation.

## One authority and one purchase history

[CharacterProgression](../@openarcanum/agate/src/server/authority/CharacterProgression.ts)
owns current ranks, raw technology points and the Character Point bank. Skill
purchases join its existing ordered attribute, quest-reward and encounter-reward
history. Restore replays that order, checking affordability and stat admission
at each purchase rather than validating only the final totals.

The original campaign's packed basic-skill words retain their training bits
6–7 and all unrelated high bits. A readonly binding overlays bits 0–5 from
canonical progression for current reads, training checks and snapshots. The
campaign does not acquire a second point writer. Saved packed counts must agree
with the fully validated progression candidate; installing the campaign save
does not grant ranks. Worlds without this binding retain their previous packed
skill restrictions.

Clients submit an owner-authenticated `buy-skill` intention with a skill ID and
expected revision. The server validates the current character and prepares the
purchase before publication. Replay, stale, paused, busy, unsupported and
unaffordable requests cannot spend points. The client waits for the private
result and committed revision rather than predicting a purchase or retrying a
lost spending acknowledgement.

Ranks, effective values, governing attributes, raw technology points, balances
and purchase history remain private. Observers receive the ordinary committed
combat consequences, not the chosen skill or the character sheet.

Current checkpoints require **schema 45 / rules v63**, whose suffix is
`object-terrain-runtime-references-source-ground-order-light-population-townmap-notes-skill-purchases-script-health-recovery-v63`.
Protocol remains **13**. Same-host rewind and fresh-host restoration validate
the complete candidate before applying it. Earlier development schemas/rules
reject; this delivery supplies no save migration.

## Executable evidence

The accepted private attempt-2 batch checks fourteen whole function bodies,
their C/assembly and complete reachable control flow against the supplied
executable. It independently matches a 240-byte initialized table window to
the PE and copied program. The original nine-file analysis project remains
unchanged. No retail code or asset data is distributed with this document.

| Source address          | Verified role                                                                |
| ----------------------- | ---------------------------------------------------------------------------- |
| `004C5FA0` / `004C6000` | Basic invested-point getter/setter; preserve packed bits outside the low six |
| `004C6680` / `004C66E0` | Tech invested-point getter/setter, including the raw technology-point delta  |
| `004C5E50` / `004C5EB0` | Basic base/effective skill calculation and cap order                         |
| `004C6580` / `004C65E0` | Tech base/effective skill calculation and cap order                          |
| `004C5F70`              | Governing-stat clamp and maximum-skill lookup                                |
| `004C64D0` / `004C6B10` | Basic/tech governing-attribute lookup                                        |
| `004C64B0` / `004C6AF0` | One-point increment costs                                                    |
| `0057ACD0`              | Purchase dispatch; debit CP only after the setter returns exact success      |

The immutable data facts used here are the twelve governing-stat words at
`005B6F04`, four at `005B6F34`, and twenty maximum-skill words at `005B6FA4`.
The intervening bytes are retained as opaque evidence and supply no additional
implemented rule. The executable fingerprint is SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
Community source labels guided navigation; they do not substitute for these
executable checks. The batch establishes static source semantics, not original
gameplay or pixel parity.

## Verification

Verification passed **325 focused tests across 19 files**, all **142 Ember UI
cases** (1,233 assertions), and the full **TS7 production build**: 1,148 authored
source/declaration files and 2,410 compiled scripts (2,399 private retail and
11 owned). Focused tests cover all sixteen purchases, stat/CP boundaries, creation
deltas, technology saturation, ordered histories, the original packed-word
bridge, actual server ownership/privacy, combat consumers and stale client
acknowledgements. Actual identical-RNG authority tests show Melee and Dodge
purchases changing impact outcomes. The native Combat workshop passed with
55 real mouse clicks: visible skill buttons, a saved Firearms branch and rewind,
then the five-point Dexterity/Melee/Dodge build, victory and exact saved
RNG/build/consequence replay. Bates passed separately. Both native game runs
reported zero application errors and failed requests, with stopped servers and
no retained child PID. The original executable and all nine original analysis
project files remain unchanged.

The first native attempt exposed an overly broad client freshness check after
pause/save/resume; it is fixed and covered by a regression. A later pre-click
diagnostic caught a transient disabled Pause control; the harness now waits for
the same button at the same coordinate before emitting its single trusted click.
No full-suite, Wine gameplay, retail campaign combat or performance parity is
claimed by these checks.

Reproduce checks sequentially through the local launcher, after prerequisites
are built. A bounded individual kernel check is:

```sh
node scripts/with-local-tmp.mts prlimit --data=1073741824:1073741824 --core=0 -- \
  timeout --kill-after=5s 60s node --max-old-space-size=512 --max-semi-space-size=8 \
  --test --test-isolation=none @openarcanum/agate/tests/character-skills.test.cts
```

Related focused files are
[progression skills](../@openarcanum/agate/tests/character-progression-skills.test.cts),
[campaign bridge](../@openarcanum/agate/tests/original-campaign-skills.test.cts),
[actual server](../@openarcanum/agate/tests/authority-character-skills.test.cts) and
[client](../@openarcanum/agate/tests/character-skills-client.test.cts).
Run the broader build/UI/native checks separately:

```sh
npm run build
npm run test:ui
npm run smoke:combat -- --show
```
