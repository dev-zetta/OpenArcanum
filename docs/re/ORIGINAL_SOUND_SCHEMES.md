# Original sound schemes: PCM loops and ambience

Original SCR action87, `playSoundScheme(music, ambient)`, now stages a private
sound request through the authoritative script transaction. Supported requests
commit with the permitted default action. Unsupported content and later faults
roll back pending script effects. The public script call is:

```ts
ctx.game.actions.playSoundScheme(musicSchemeId, ambientSchemeId)
```

The server owns the catalog, verifies its referenced PCM files, authenticates
the current transaction and checks file identity again before publication.
A committed owner snapshot projects the catalog hash, requested IDs and current
campaign hour. Observers receive no sound selection. The optional snapshot field
uses existing protocol23; it adds no new presentation message type.

The client loads the hash-identified catalog and WAVs from `/sound/`, checks the
bytes, and uses WebAudio after a user gesture. Each client world owns its loops,
ambient timer and pending asynchronous loads. World reset retires those loads;
teardown stops voices and disposes the audio context. Repeated zone requests
retain matching schemes and tracks instead of restarting them.

## Verified original boundaries

The installed executable was checked through independent Ghidra project clones:

| Address                | Implemented boundary                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `004EEE00`             | SCR87 operands and scheme request                                                                          |
| `0041BD50`, `0041BD10` | Two active slots; matching schemes survive; equal requested IDs normalize the ambient operand to zero      |
| `0041BAF0`             | Inclusive hour checks; first winning ambient per slot; frequency draw followed by volume and balance draws |
| `0041BF70`, `0041C290` | Entry defaults, range parsing, scatter overrides and raw0..127 conversion                                  |
| `0041B2E0`             | Ambient playback boundary                                                                                  |

A scheme has at most25 entries, selected from its100-row MES range. Native
`/time:19-0` stays an impossible19..0 window; the importer does not reinterpret
it as an overnight range. Loop eligibility uses the authoritative campaign
hour, including pause and game-time scaling.

The enabled entry profile supports referenced PCM WAV loops and ambient SFX,
`/vol`, `/time`, `/freq`, `/bal` and `/scatter`. It preserves the original range
endpoint rules and entry order. Presentation randomness belongs to the client;
it does not consume the server's gameplay RNG. The portable WebAudio mixer and
pan response are not a bit-identical DirectSound reconstruction.

Admission accepts16-bit mono/stereo PCM at22050,44100 or48000Hz, with a64MiB
encoded-file bound. Playback also bounds retained decoded buffers at128MiB and
ambient voices at16. Unsupported codecs and exceeded budgets report errors.

## Importing private content

Use the MES tables and referenced assets from the same installation. The
installed game's WAV references differ from an older extracted MP3 table.
Generated catalogs, copied audio and extraction provenance remain ignored local
data; the importer and SDK are redistributable.

```sh
node scripts/with-local-tmp.mts node scripts/import/import-sound-schemes.mts \
  path/to/schemeindex.mes path/to/schemelist.mes path/to/Sound \
  path/to/new-output-directory 4 25 29 30 52
```

The output directory must be new. The importer resolves exact case-insensitive
asset paths, copies hash-named WAVs, and records the table and source-file hashes
in `provenance.json`. Place a verified catalog and its hash-named WAVs in the
data directory's `Sound/` folder, or give `AuthorityServer` an explicit
`soundDirectory`. Missing catalogs leave the capability unavailable; scripts
requiring it report an unsupported operation.

## Current runtime evidence

Twelve focused controls cover transactional publication and rollback, foreign
world refusal, native slot selection, browser fetch binding, repeated requests,
hour boundaries, parser/scatter behavior, random draw order and retirement of
pending decode/timers.

A bounded native Electron check used the original Arcanum theme and village day
loop. Real WebAudio decoding, gain/pan nodes and two loop sources produced a
nonzero measured signal with no controller error. Physical output was muted.
This is an owned Electron page check, not full game renderer or speaker proof.

Actual Source PC movement through the sound tile used its recovered attachment
counters: town music4 and village ambience30. The path completed through two
legitimate save/load stages, ending at `[84132,90220]`, one tile from the
unchanged original NPC. It saved a centered checkpoint with zero screen offset.
The close-range attack diagnostic then entered goal19 and stopped at the
explicit unsupported `faceTarget` owner boundary. See
[original ranged combat](ORIGINAL_RANGED_COMBAT.md).

Private receipts live under `local-data/test-results/2026-10-30-*sound*`,
`2026-10-30-native-audio5*`, `2026-10-30-pc-stage208*`,
`2026-10-30-pc-near209*` and `2026-10-30-native-close211*`.

The first-alpha import derives defaults from the verified SEC setting for
the controlled player's current sector. This opt-in is a bounded presentation
policy for sectors with zero sound flags. It uses the original calendar and
keeps explicit SCR sound requests authoritative within their map epoch.
A loopback replay covered the town-to-temple silence transition, a fresh
interior reload, and restoration of the town selection on return.
[Alpha source import](../ALPHA_SOURCE_IMPORT.md)

## Remaining scope

Transition/anchor songs, combat-music deferral and restore, native mute/lock
modes, spatial object SFX, speech, master-volume settings and full catalog
coverage remain subsequent work. The selected scheme is session presentation
state and resets on checkpoint load; a new original request restores playback.
The native renderer, heard output and full campaign audio are not accepted yet.
The Source movement validation remains far slower than playable rate.
