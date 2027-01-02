# Multiplayer header audit and the current authority protocol

Audit date: 2026-10-14. The private evidence is the supplied
`original_source/MultiPlayer.h` and `original_source/mp_packets.h`, alongside
the current TypeScript source. These headers are declarations, not a complete
packet codec or a captured network exchange. They are not copied into this
repository. Source references below use their original local filenames and
one-based line numbers.

OpenArcanum's active **protocol 3 is a deliberate replacement**: server-owned
intentions and projections over Socket.IO. It does not implement the original
binary multiplayer protocol. Different packet IDs, message shapes and privacy
rules are therefore design choices, rather than evidence of a broken retail
packet decoder. Original multiplayer interoperability has not been established.

## Original packet identities

`MP_Packet_Type` in `mp_packets.h:36–177` uses implicit, contiguous C enum
values. Its declared IDs are **0–130**, and `mpPacketTypeMax` is the sentinel
**131**, not a packet. ID 0 is `ERROR`; ID 55 is `UNUSED_1`, whose reserved
position must remain present in any numeric catalog.

Selected exact IDs useful for comparing responsibilities:

|                      ID | Original packet                                                                    | Declared purpose/direction                           |
| ----------------------: | ---------------------------------------------------------------------------------- | ---------------------------------------------------- |
|                   1 / 2 | `GameRequestPlayerList` / `GamePlayerList`                                         | Client request / host player list                    |
|                       3 | `GameTime`                                                                         | Host time update                                     |
|                       4 | `AnimGoalRequest`                                                                  | Client movement request                              |
|           5 / 7 / 8 / 9 | `AnimGoal` / `AnimSubGoal` / `AnimGoalModify` / `AnimGoalInterrupt`                | Client/host animation coordination                   |
|       14 / 15 / 16 / 17 | `AnimGoalFinished` / `AnimGoalReap` / `AnimGoalPath` / `AnimGoalUpdate`            | Animation completion, retirement and path progress   |
|            19 / 20 / 21 | `SetCombatMode` / `CombatDmg` / `CombatHeal`                                       | Combat mode and host damage/healing                  |
|            24 / 26 / 28 | `ItemInsert` / `RequestItemDrop` / `RequestItemGet`                                | Inventory operations and client requests             |
|       39 / 40 / 41 / 44 | `QuestStateSet` / `QuestUnbotch` / `QuestGlobalStateSet` / `Dialog`                | Quest and dialogue replication                       |
|            45 / 46 / 47 | `PlayerJoined` / `PlayerQuit` / `UpdatePlayerInfo`                                 | Player/session control                               |
|                 50 / 51 | `SetStat` / `SetHPorFatigue`                                                       | Host/client stat changes                             |
|  63 / 64 / 65 / 66 / 67 | `UpdateGameInfo` / `UpdateMap` / `UpdateMapCompleted` / `MapIsValid` / `UpdateEnd` | Game/map update handshake                            |
|            70 / 71 / 72 | `ObjCreate` / `PartyUpdate` / `ObjDestroy`                                         | Object and party replication                         |
|            80 / 81 / 83 | `ObjLock` / `InvenItemTransfer` / `PrivateMessage`                                 | Object locking, inventory transfer, player messaging |
| 84 / 85 / 93 / 99 / 100 | `UIMessage` / `TextFloater` / `TurnOffObj` / `ObjectMove` / `UICall`               | UI/object effects                                    |
|               103 / 107 | `ObjectLockedSet` / `PortalToggleOpen`                                             | Host lock/open state operations                      |
|               124 / 127 | `ScriptGlobalSet` / `ChareditRequest`                                              | Script globals and character editing                 |
|         128 / 129 / 130 | `LowLevelItemGet` / `LowLevelObjSet` / `LowLevelObjClear`                          | Low-level host replication                           |

The direction column describes header comments, not a verified authentication
or dispatch rule. The full numeric source catalog should be used for entries
outside this selection.

Several numeric comments are stale: `AnimGoalPickupObj` is **11**, although its
comment says 10; `RumorQStateSet` is **37**, although its comment says 30;
`UpdatePlayerInfo` is **47**, although its comment says 40. Count enum entries,
including reserved ones; do not derive IDs from these comments.

Structure names are also not a one-to-one packet-ID registry. Examples include
`mpPacketAnimGoalDropObj` (`mp_packets.h:331–336`), `mpPacketDialogLoad`
(`684–688`), and request/change-skill structures (`842–855`) without matching
top-level enum names. Conversely, `MTComponentRecharge` has a top-level enum
entry without an identically named structure here. Dispatch/send/receive code
is needed to determine reuse or obsolescence; a name-based decoder is unsafe.

## What the declarations establish about layout

The common declared prefix is **only `MP_Packet_Type mpPacketType`**:
`mpPacketGeneric` and the player-list request at `mp_packets.h:180–188`.
These declarations provide no universal version, byte length, sequence,
sender ID or checksum field. Transport framing may provide some of them, but
the supplied headers do not establish that framing.

Most packets then contain C integers/enums, object identities, locations and
embedded engine structures. Representative dependencies are:

| Declaration                                                                  | Embedded dependency that still needs its original ABI/serialization rules           |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `AnimGoal`, `AnimSubGoal`, `AnimGoalModify`, `AnimGoalInterrupt` (`232–308`) | `Time_Stamp`, `AnimID`, goal registration/modification, complete object-handle data |
| `CombatDmg`, `CombatHeal` (`445–467`)                                        | `combatPacketData` plus five object IDs                                             |
| `SkillApply` (`548–551`)                                                     | `skill_apply_info_type`                                                             |
| Spell requests/results (`869–901`)                                           | `MTActivateData`, `mp_MTProcessActionData`                                          |
| `ObjCreate` (`983–1037`)                                                     | `Basic_Prototype`, `player_create_data`, `Ammo_Type`, tagged union arms             |
| `Summon`, `MTComponent`, component-object flags (`1062–1106`)                | Summon, trait, recharge and object-flag structures                                  |
| `UIMessage` (`1202–1208`)                                                    | `Iso_Message_Data` and appended data                                                |
| `LowLevelObjSet` (`1917–1956`)                                               | `Obj_Field`, `Script_Data`, IDs, art IDs and a tagged union                         |

`Obj_ID` and `Obj_Handle` are distinct concepts. The packets mostly use IDs;
`mpPlayerInfoType` at `mp_packets.h:762–767` contains an `Obj_Handle`.
The conversion functions at `2006–2007` explicitly translate handles and IDs.
A local handle must not be treated as a permanent object identity or a
portable JavaScript number without establishing its actual representation.

The supplied `mp_packets.h` packet bodies declare no direct `T*` member.
That does **not** prove all nested payloads are pointer-free: the definitions
of several embedded types above are missing. In contrast, `MultiPlayer.h`
plainly declares process-local callbacks and pointers: lock success/failure
callbacks with `void*` arguments (`182`), saved-character arrays (`193`), PC
load buffers (`196–201`), filename output pointers (`203`), and matchmaker
lists/image memory (`218–251`). These are runtime API signatures, not wire
fields. Neither pointer values nor callback addresses belong in a codec.

Tagged unions must be decoded using their accompanying subtype, with unknown
subtypes rejected. Important examples include animation requests/interrupts,
dialogue, object creation, magic components, UI calls, effects, sound,
script globals and low-level object writes. A union's C allocation size is
not proof that every arm is transmitted at that size.

Neither supplied multiplayer header declares a packing pragma. The dependency
tree is incomplete: for example `anim.h`, `AnimPrivate.h`, `data.h`, `dialog.h`,
`TimeEvent.h`, and TIG/Matchmaker headers referenced by the includes are not in
the supplied five-header set. Enum width, compiler options, field alignment,
padding, nested definitions, scalar representation and transport byte order
therefore remain unresolved. A native `sizeof` result on the current Linux
compiler would describe that reconstruction's ABI, **not establish the
original wire layout**. A Windows/x86 size estimate alone is insufficient too.

## Fixed capacities and variable payloads

These are source-level capacities, not a proven global maximum packet size:

| Field/constant                                                                         | Established bound                                               | Remaining uncertainty                                                                                                      |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `MP_MAX_NUM_PLAYERS` (`mp_packets.h:910`)                                              | Literal **8**                                                   | It is not the extent used by the active player/party arrays below; the old `UpdateGameInfo` player array is commented out. |
| `GamePlayerList.playerInfoData` (`196–199`) and `PartyUpdate.party_list` (`1044–1048`) | `TIG_NET_MAX_NUM_CLIENTS` entries                               | TIG definition is absent. Do not silently substitute 8, or infer whether a host is included.                               |
| `PrivateMessage.message` (`1182–1188`)                                                 | `MP_MAX_PMSG_SIZE` = **128** char elements (`MultiPlayer.h:78`) | Encoding and whether a terminator consumes one element require sender/receiver evidence.                                   |
| `MP_SMALL_BUF_LEN` (`MultiPlayer.h:71`)                                                | **128**                                                         | A runtime buffer constant, not a general packet-size guarantee.                                                            |
| Dialogue float message (`mp_packets.h:738`)                                            | `DIALOG_MAX_LINE_LEN` through `MP_MAX_FLOAT_MSG_SIZE` (`651`)   | Numeric dependency and encoding are absent.                                                                                |
| Condensed dialogue response arrays (`656–681`)                                         | `DIALOG_MAX_PC_RESPONSES`                                       | Numeric extent, offset bases and response-length/terminator semantics are absent.                                          |
| Map/file strings (`684–688`, `921–942`)                                                | `_MAX_PATH` char elements                                       | Numeric target-environment definition and encoding are not supplied.                                                       |
| Player name (`762–767`)                                                                | `TIG_NET_NAME_SIZE` char elements                               | TIG definition and encoding are absent.                                                                                    |

Variable-size structures need more than a fixed-structure read:

- `AnimGoalPath` (`383–409`) ends with `signed char path[1]`, preceded by
  `pathArraySize`, current/maximum indexes, path limits, and from/to locations.
  This is a one-element trailing-array convention, not a one-step route limit.
  `_old` at `376–381` embeds `Anim_Path`; it is not evidence of the current
  serialized path representation.
- Dialogue update's condensed structure is explicitly required to be last
  because data follows it (`mp_packets.h:724–730`). NPC/PC response offsets
  and lengths must be checked against the actual received tail, using the
  sender's verified offset base.
- `UIMessage` and `TextFloater` (`1200–1223`) explicitly append data and carry
  length fields. The header does not define whether length includes the
  prefix, terminator or only content.
- `LevelSchemeAdjust` (`1795–1803`) has `size`, `str_length`, `name_length` and
  `char string[1]`. Their arithmetic relationship and terminators need actual
  send/receive evidence. `sizeof(struct) + length` can double-count the first
  element or include padding; use verified offsets and checked arithmetic.
- Object creation's `from_data` arm has `data_size` (`1022–1026`). It suggests
  external object data, but the header alone does not locate or encode it.

Before a retail decoder is added, capture/trace the dispatch envelope and
each relevant send/receive routine. Establish exact byte counts and scalar
formats, validate subtype-dependent minimum lengths, reject negative or
overflowing counts, and ensure every array/string slice stays inside the
received payload. Add truncation, oversized-count and unknown-subtype samples.
An eight-player gameplay constant does not bound arbitrary paths, object blobs
or appended dialogue data.

One semantic conversion trap is already explicit:
`MP_TURN_OFF_OBJ_OFF = 0`, `MP_TURN_OFF_OBJ_ON = 1`
(`mp_packets.h:1357–1367`). These status codes would map to the replacement's
`off: true` and `off: false` respectively; casting the integer to a boolean
would invert the meaning. There is no active retail-packet decoder making
that cast today.

## Active protocol 14 and implementation coverage

The desktop starts a separate authority process and accepts readiness only
for loopback HTTP, the selected map and protocol 14
([local-server.cts](../../ember-electron/local-server.cts#L229)). The server
binds `127.0.0.1`, authenticates distinct owner/observer tokens, and uses
Socket.IO events
([AuthorityServer.ts](../../@openarcanum/agate/src/server/authority/AuthorityServer.ts#L339)):

| Event                    | Contract                                                                                                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `authority:join`         | Protocol version; ACK supplies role, actor ID, next command ID and snapshot.                                                                                               |
| `authority:command`      | Owner intention with protocol version, positive monotonic command ID, actor ID, string action and exact action-specific fields; ACK or explicit rejection.                 |
| `authority:snapshot`     | Ordered public state: map, actor movement, supported interactions, script Off projections, opted-in NPC poses and canonical resource readings for visible admitted actors. |
| `authority:presentation` | Owner-private text projection with epoch, sequence and revision; object `targetId` is an anchor, not a recipient credential.                                               |

The server currently admits only actor **`0`** for owner commands. It rejects
observer mutation, wrong actor IDs, replayed commands and extra command fields
([validation](../../@openarcanum/agate/src/server/authority/AuthorityServer.ts#L411)).
Its incoming Socket.IO message ceiling is **4096 bytes**. Target/item IDs are
bounded to 1024 JavaScript string characters; dialogue option/conversation IDs
to 128. Those character limits are not UTF-8 byte limits, and the incoming
ceiling is not a maximum outgoing snapshot size or a retail packet bound.

The client validates protocol/version ordering, the mutation revision floor,
script epoch and bounded script projections; NPC rows are limited to 4096,
deduplicated, and checked for integer adjacent movement with real-millisecond
timing
([AuthorityClient.ts](../../@openarcanum/agate/src/client/network/AuthorityClient.ts#L84),
[ClientNpcTypes.ts](../../@openarcanum/agate/src/client/ClientNpcTypes.ts#L16)).
Map/entity identity and occupancy checks follow in the client engine. A global
revision orders pose updates; `mutationRevision` determines when an earlier
private action view becomes stale. Presentation events additionally reject
old epochs/sequences and wait for their referenced snapshot. These are
replacement guarantees, not interpretations of the original C prefix.

Protocol14 adds a canonical `resources` projection. Its resource epoch is
independent of script/travel epochs; ordinary frames cannot rewind its clock,
global sequence or each observed actor's HP/fatigue sequences. A higher resource
epoch permits checkpoint restoration. Resource rows are bounded, detached,
joined to public actor IDs and then checked against real current client map
allocations. They contain signed native HP/fatigue readings without invented
clamps, and grant no combat or item-use capability. Once admitted, the field
cannot disappear. Old hand-authored fixtures may omit it before admission.
Current private checkpoints use schema47/rules-v65 and intentionally reject
older schemas.

| Original responsibility         | Current replacement coverage                                                                                                                 | Remaining engine work                                                                                                                  |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Movement/animation paths        | Server movement and public poses; client interpolates visuals. Opted-in original patrols and owned followers/door traversal reuse this path. | Full original animation-goal lifecycle, priorities, interrupts and rendering acknowledgements are not reproduced.                      |
| Object/door/Off replication     | Supported instance door state, NPC Off state and authored ground items.                                                                      | General object creation/destruction, arbitrary field replication and the full original object lifecycle.                               |
| Inventory transfers/locks       | Server-validated bounded ownership, supported key access and private inventory responses.                                                    | General commerce, equipment, original looting/locking sessions and the entire transfer family.                                         |
| Dialogue/quests/stats           | Owned authoritative dialogue/quest/progression slice and private reviewed neutral derived previews.                                          | Original campaign dialogue coverage, all stat effects, current combat vitals and arbitrary stat-setting packets.                       |
| Combat, spells, effects, skills | No packet-for-packet implementation.                                                                                                         | Authoritative combat/actions, spell/skill effects and their presentation contracts.                                                    |
| Player/session/map management   | One locally controlled actor plus read-only observers and checkpoint restoration.                                                            | Distinct co-op actors, parties, joining/loading/resync, travel, reconnect recovery, matchmaking and an Internet/MMORPG session design. |

Existing evidence includes actual loopback owner/observer tests, replay and
malformed-intention checks, movement/door/checkpoint convergence, private
inventory/dialogue/companion tests, and native original/owned patrol witnesses.
See [authority-network.test.cts](../../@openarcanum/agate/tests/authority-network.test.cts),
[original-ai-network.test.cts](../../@openarcanum/agate/tests/original-ai-network.test.cts),
[companion-network.test.cts](../../@openarcanum/agate/tests/companion-network.test.cts)
and the [original native harness](../../ember-electron/smoke/original-ai-smoke.cts).
This audit did not rerun those suites or establish original binary network
interoperability.

## Legacy names and audit outcome

The active entry point sets `standaloneMode: true` and supplies the local
authority session
([game-render](../../app/pods/components/game-render/component.ts#L294));
`ClientEngine.startLocalAuthority` constructs `AuthorityClient`
([source](../../@openarcanum/agate/src/client/ClientEngine.ts#L190)). Historical
`ClientNetwork`, `ServerNetwork`, serialization and synchronizer code remains
in the tree but is not the active authority protocol or an original TIG codec.

The current tracked TypeScript asset converter contains no original
`MP_Packet_Type`/multiplayer packet enum catalog or packet decoder. Its “AI
packets” are the **17-integer `ai_params` content records**, a separate format,
not network packets. Searches of the tracked engine/converter found no
`mpPacketType` or `GameRequestPlayerList` use. The entity/graphics enum modules
must not be counted as multiplayer support. If an older converter's network
enum is recovered separately, its numeric names alone would still establish
neither decoding nor execution coverage.

No active protocol-3 defect was confirmed by comparing these headers. The
confirmed hazards for future original-format work are stale enum comments,
nonmatching enum/structure names, unresolved ABI dependencies and capacities,
variable tails, handle/ID distinctions and the inverted Off status convention.
Implement each missing gameplay responsibility through the authority's typed
intentions and transactions. Add a separate explicit retail codec only if
original multiplayer interoperability becomes a requirement and byte-level
evidence is available.
