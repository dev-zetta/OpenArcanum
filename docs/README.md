# OpenArcanum Documentation Index

This index organizes the repository's technical design notes, original-game parity audits, release milestones, and tooling guides.

## Vision, Releases & Roadmaps

- [Game Pitch](GAME_PITCH.md) — Core roleplaying vision and multiplayer-first direction
- [Feature Roadmap](FEATURE_ROADMAP.md) — 47 feature families, gaps, and acceptance milestones
- [First Alpha (`v1.0.0-alpha.1`)](FIRST_ALPHA.md) · [Linux AppImage Packaging](LINUX_ALPHA_PACKAGE.md) · [Alpha Source Import](ALPHA_SOURCE_IMPORT.md)
- [First Beta (`v1.0.0-beta.1`)](FIRST_BETA.md) — Multiplayer authority core, full importer, combat/magick/tech/economy/campaign phases
- [Second Beta (`v1.0.0-beta.2`)](SECOND_BETA.md) · [Release Candidate 1 (`v1.0.0-rc.1`)](RELEASE_CANDIDATE_1.md)

## Development, Tooling & Parity Validation

- [Development Guide](DEVELOPMENT.md) — Setup, build, test suites, local data, and Electron compatibility
- [Dependencies](DEPENDENCIES.md) — Stack versions, upgrade rationale, and upstream notes
- [Original-Game Oracle (Ghidra + Wine)](ORACLE.md) — Headless Ghidra 12.1.4 + isolated 800×600 Wine 11.0 visual parity harness
- [MicroProfiler](MICROPROFILER.md) — 3-lane host/authority/renderer profiling
- [Modding & `.oamod` Format](MODDING_FORMAT.md) — Packaged module manifests, archives, and FlatBuffers caches

## Rendering, Art & Original Formats

- [Original Formats & Header Audit](re/ORIGINAL_FORMATS.md) — Enums, prototypes, object layouts, and binary specs
- [ART Import & Presentation](ART_IMPORT.md) · [ART Trailers](ART_TRAILERS.md) · [Critter Artwork](CRITTER_ARTWORK.md) · [Monster Artwork](MONSTER_ARTWORK.md) · [Elemental Artwork](ELEMENTAL_ARTWORK.md)
- [Dynamic Object Lights](re/ORIGINAL_OBJECT_LIGHTS.md) · [Wall Occlusion](re/ORIGINAL_WALL_OCCLUSION.md) · [Roof Occlusion](re/ORIGINAL_ROOF_OCCLUSION.md) · [Position Terrain & Wading](re/ORIGINAL_POSITION_TERRAIN.md)
- [Townmaps](re/ORIGINAL_TOWNMAPS.md) · [Townmap Notes](re/ORIGINAL_TOWNMAP_NOTES.md) · [Sound Schemes](re/ORIGINAL_SOUND_SCHEMES.md)

## Gameplay Systems & Original-Game Parity

- **Character & Progression:** [Character Creation](CHARACTER_CREATION.md) · [Attributes](ATTRIBUTES.md) · [Character Skills](CHARACTER_SKILLS.md) · [Progression](PROGRESSION.md) · [Created Expedition](CREATED_EXPEDITION.md)
- **Movement & World:** [Native PC Movement](re/ORIGINAL_PC_NATIVE_MOVEMENT.md) · [Player Movement](re/ORIGINAL_PLAYER_MOVEMENT.md) · [Jump Points](re/ORIGINAL_JUMP_POINTS.md) · [Relocation State](re/ORIGINAL_RELOCATION_STATE.md) · [Travel](TRAVEL.md) · [Original Regions](re/ORIGINAL_REGIONS.md)
- **Combat & Recovery:** [Combat](COMBAT.md) · [Original Player Combat](re/ORIGINAL_PLAYER_COMBAT.md) · [Ranged Combat](re/ORIGINAL_RANGED_COMBAT.md) · [Ammunition](AMMUNITION.md) · [Critical Effects](re/ORIGINAL_CRITICAL_EFFECTS.md) · [Damage Resistance](re/ORIGINAL_DAMAGE_RESISTANCE.md) · [Health Recovery](HEALTH_RECOVERY.md) · [Combat Performance](re/ORIGINAL_COMBAT_PERFORMANCE.md)
- **Magick & Technology:** [Original Item Spells](re/ORIGINAL_ITEM_SPELLS.md) · [Spell Batches](re/ORIGINAL_SPELL_BATCHES.md) · [Potions](POTIONS.md) · [Technical Disciplines](TECHNICAL_DISCIPLINES.md) · [Schematic Crafting](SCHEMATIC_CRAFTING.md)
- **Items, Inventory & Economy:** [Equipment](EQUIPMENT.md) · [Weight & Encumbrance](WEIGHT.md) · [Keys & Locks](KEYS.md) · [Lockpicking](re/ORIGINAL_LOCKPICKING.md) · [Ground Items](GROUND_ITEMS.md) · [Gold Ground Transfers](GOLD_GROUND.md) · [Item Lifecycle](ITEM_LIFECYCLE.md) · [Item Display](ITEM_DISPLAY.md) · [Inventory Recovery](INVENTORY_RECOVERY.md) · [Barter](BARTER.md) · [Object Examine](OBJECT_EXAMINE.md) · [Written Reader](re/ORIGINAL_WRITTEN_READER.md) · [Newspapers](re/ORIGINAL_NEWSPAPERS.md)
- **AI, Dialogue & Quests:** [AI Architecture](AI.md) · [AI Research](AI_RESEARCH.md) · [Native Combat AI](NATIVE_COMBAT_AI.md) · [NPC Agendas](re/ORIGINAL_NPC_AGENDAS.md) · [Followers](re/ORIGINAL_FOLLOWERS.md) · [Dialogue & Quests](DIALOGUE_QUESTS.md) · [Original Dialogue & Party](re/ORIGINAL_DIALOGUE_AND_PARTY.md) · [Scripting](SCRIPTING.md) · [Campaign Scripting](re/ORIGINAL_CAMPAIGN_SCRIPTING.md)

## History & Governance

- [Project History & Source Provenance](HISTORY.md) — 2008–2026 timeline, monorepo import, and changelog date policy
- [Changelog](../CHANGELOG.md) · [Authors](../AUTHORS.md) · [Third-Party Notices](../THIRD_PARTY_NOTICES.md)
