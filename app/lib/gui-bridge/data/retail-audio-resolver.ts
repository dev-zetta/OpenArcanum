// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Retail Arcanum 1.0.7.4 soundtrack, day/night ambient sound-scheme, sound-effect,
 * and zero-copy DAT voiced speech URL resolver for ClientAudioEngine.
 *
 * Maps:
 * - All 29 Ben Houge soundtrack files (`local-data/sound/music/*.opus`, 96 kbps Opus)
 * - All 31 `schemelist.mes` (#3000..#5900) ambient day/night & interior loops (`local-data/sound/ambient/*.opus`, 48 kbps Opus)
 * - All 711 combat, spell, item, UI, `.snd`, footstep, and creature SFX (`local-data/sound/sfx/` `.opus`, 48–64 kbps Opus)
 * - All 2,678 voiced NPC dialogue & narrated slide `.opus` clips converted into `local-data/sound/speech/` `.opus` (`32 kbps` VoIP Opus)
 */

type RawSfxStemResolver = (rawStem: string) => string | undefined
let dynamicRawSfxResolver: RawSfxStemResolver | null = null
let dynamicSoundCatalogPreloader: (() => void) | null = null

export function bindArchiveSoundCatalogHooks(hooks: {
  readonly resolveRawSfx: RawSfxStemResolver
  readonly preload: () => void
}): void {
  dynamicRawSfxResolver = hooks.resolveRawSfx
  dynamicSoundCatalogPreloader = hooks.preload
}

const RETAIL_MUSIC_TRACKS: Readonly<Record<string, string>> = Object.freeze({
  'music:title': 'asset://sound/music/Arcanum.opus',
  'music:arcanum': 'asset://sound/music/Arcanum.opus',
  'music:epilogue': 'asset://sound/music/In_Memoriam_(Bonus_Track).opus',
  'music:in-memoriam': 'asset://sound/music/In_Memoriam_(Bonus_Track).opus',
  'music:radcliffes-commission': "asset://sound/music/Radcliffe's_Commission.opus",
  'music:crash-site': 'asset://sound/music/The_Demise_of_the_Zephyr.opus',
  'music:villages': 'asset://sound/music/Villages.opus',
  'music:shrouded-hills': 'asset://sound/music/Villages.opus',
  'music:stillwater': 'asset://sound/music/Villages.opus',
  'music:roseborough': 'asset://sound/music/Villages.opus',
  'music:towns': 'asset://sound/music/Towns.opus',
  'music:dernholm': 'asset://sound/music/Cities.opus',
  'music:black-root': 'asset://sound/music/Towns.opus',
  'music:cities': 'asset://sound/music/Cities.opus',
  'music:ashbury': 'asset://sound/music/Cities.opus',
  'music:tarant': 'asset://sound/music/Tarant.opus',
  'music:tarant-sewers': 'asset://sound/music/The_Tarant_Sewers.opus',
  'music:caladon': 'asset://sound/music/Caladon.opus',
  'music:caladon-catacombs': 'asset://sound/music/The_Caladon_Catacombs.opus',
  'music:qintarra': 'asset://sound/music/Qintarra.opus',
  'music:tsen-ang': 'asset://sound/music/Qintarra.opus',
  'music:tulla': 'asset://sound/music/Tulla.opus',
  'music:dungeons': 'asset://sound/music/Dungeons.opus',
  'music:mines': 'asset://sound/music/Mines.opus',
  'music:wilderness': 'asset://sound/music/Wilderness.opus',
  'music:vendigroth-wastes': 'asset://sound/music/The_Vendigroth_Wastes.opus',
  'music:vendigroth-ruins': 'asset://sound/music/Battle_at_Vendigroth.opus',
  'music:gateway-to-the-wastes': 'asset://sound/music/Wilderness.opus',
  'music:void': 'asset://sound/music/The_Void.opus',
  'music:kerghans-castle': 'asset://sound/music/Kerghans_Castle.opus',
  'music:wheel-clan': 'asset://sound/music/The_Wheel_Clan.opus',
  'music:isle-of-despair': 'asset://sound/music/The_Isle_of_Despair.opus',
  'music:kree': 'asset://sound/music/The_Isle_of_Despair.opus',
  'music:combat': 'asset://sound/music/Combat 1.opus',
  'music:combat-1': 'asset://sound/music/Combat 1.opus',
  'music:combat-2': 'asset://sound/music/Combat 2.opus',
  'music:combat-3': 'asset://sound/music/Combat 3.opus',
  'music:combat-4': 'asset://sound/music/Combat 4.opus',
  'music:combat-5': 'asset://sound/music/Combat 5.opus',
  'music:combat-6': 'asset://sound/music/Combat 6.opus',
  'music:combat-classic': 'asset://sound/music/CombatMusic.opus',
})

const RETAIL_AMBIENT_TRACKS: Readonly<Record<string, string>> = Object.freeze({
  'ambient:village-day': 'asset://sound/ambient/village_day.opus',
  'ambient:village-night': 'asset://sound/ambient/village_night.opus',
  'ambient:elf-village-day': 'asset://sound/ambient/elf_village_day.opus',
  'ambient:elf-village-night': 'asset://sound/ambient/elf_village_night.opus',
  'ambient:city-day': 'asset://sound/ambient/city_day.opus',
  'ambient:city-night': 'asset://sound/ambient/city_night.opus',
  'ambient:pub-slow': 'asset://sound/ambient/pub_slow.opus',
  'ambient:pub-busy': 'asset://sound/ambient/pub_busy.opus',
  'ambient:mine-active': 'asset://sound/ambient/mine_active.opus',
  'ambient:mine-deserted': 'asset://sound/ambient/mine_deserted.opus',
  'ambient:dungeon': 'asset://sound/ambient/mine_deserted.opus',
  'ambient:forest-day': 'asset://sound/ambient/forest_day.opus',
  'ambient:forest-night': 'asset://sound/ambient/forest_night.opus',
  'ambient:highlands': 'asset://sound/ambient/highlands.opus',
  'ambient:dark-forest-day': 'asset://sound/ambient/dark_forest_day.opus',
  'ambient:dark-forest-night': 'asset://sound/ambient/dark_forest_night.opus',
  'ambient:wasteland-day': 'asset://sound/ambient/wasteland_day.opus',
  'ambient:wasteland-night': 'asset://sound/ambient/wasteland_night.opus',
  'ambient:grasslands-day': 'asset://sound/ambient/grasslands_day.opus',
  'ambient:grasslands-night': 'asset://sound/ambient/grasslands_night.opus',
  'ambient:swamp-day': 'asset://sound/ambient/swamp_day.opus',
  'ambient:swamp-night': 'asset://sound/ambient/swamp_night.opus',
  'ambient:jungle-day': 'asset://sound/ambient/jungle-loop.opus',
  'ambient:lakeside-day': 'asset://sound/ambient/lakeside_day.opus',
  'ambient:lakeside-night': 'asset://sound/ambient/lakeside_night.opus',
  'ambient:seashore-day': 'asset://sound/ambient/seashore_day.opus',
  'ambient:seashore-night': 'asset://sound/ambient/seashore_night.opus',
  'ambient:blacksmith': 'asset://sound/ambient/blacksmith_shop.opus',
  'ambient:factory': 'asset://sound/ambient/factory.opus',
  'ambient:docks': 'asset://sound/ambient/dockambient_loop.opus',
  'ambient:pit-fight': 'asset://sound/ambient/pitfight_loop.opus',
  'ambient:crickets': 'asset://sound/ambient/ambient-loop-crickets.opus',
  'ambient:weather-rain': 'asset://sound/ambient/seashore_night.opus',
  'ambient:weather-storm': 'asset://sound/ambient/highlands.opus',
  'ambient:weather-ash': 'asset://sound/ambient/wasteland_night.opus',
})

const RETAIL_SFX_TRACKS: Readonly<Record<string, string>> = Object.freeze({
  'sfx:gold': 'asset://sound/sfx/bagofcoins.opus',
  'sfx:levelup': 'asset://sound/sfx/level_up.opus',
  'sfx:reputation': 'asset://sound/sfx/questcomplete.opus',
  'sfx:quest-complete': 'asset://sound/sfx/questcomplete.opus',
  'sfx:equip': 'asset://sound/sfx/fg-equip.opus',
  'sfx:unequip': 'asset://sound/sfx/item_drop.opus',
  'sfx:item-pickup': 'asset://sound/sfx/item_pick_up.opus',
  'sfx:item-drop': 'asset://sound/sfx/item_drop.opus',
  'sfx:map-scroll': 'asset://sound/sfx/map_scroll.opus',
  'sfx:scroll-read': 'asset://sound/sfx/book_page_turn.opus',
  'sfx:potion': 'asset://sound/sfx/spell_necromantic_good_minor_healing.opus',
  'sfx:full-healing': 'asset://sound/sfx/spell_necromantic_good_full_healing.opus',
  'sfx:resurrect': 'asset://sound/sfx/spell_necromantic_good_full_healing.opus',
  'sfx:knockdown': 'asset://sound/sfx/melee-flesh-flesh1.opus',
  'sfx:death': 'asset://sound/speech/slide/deathsound.opus',
  'sfx:campfire': 'asset://sound/sfx/campfire.opus',
  'sfx:footstep-dirt': 'asset://sound/sfx/footstep_dirt1.opus',
  'sfx:footstep-stone': 'asset://sound/sfx/footstep_stone1.opus',
  'sfx:footstep-wood': 'asset://sound/sfx/footstep_wood1.opus',
  'sfx:footstep-armor': 'asset://sound/sfx/footstep_armor1.opus',
  'sfx:wolf-die': 'asset://sound/sfx/ailing_wolf_die.opus',
  'sfx:skeleton-die': 'asset://sound/sfx/skeleton_die.opus',
  'sfx:zombie-die': 'asset://sound/sfx/zombie_die.opus',
  'sfx:rat-die': 'asset://sound/sfx/rat_die.opus',
  'sfx:spider-die': 'asset://sound/sfx/spider_die.opus',
  'sfx:melee-hit': 'asset://sound/sfx/melee-metal-flesh1.opus',
  'sfx:crit-hit': 'asset://sound/sfx/melee-flesh-flesh1.opus',
  'sfx:crit-miss': 'asset://sound/sfx/swish_heavy.opus',
  'sfx:combat-start': 'asset://sound/sfx/fg-equip.opus',
  'sfx:guard-alert': 'asset://sound/sfx/fg-equip.opus',
  'sfx:repair': 'asset://sound/sfx/fg-equip.opus',
  'sfx:heal': 'asset://sound/sfx/spell_necromantic_good_minor_healing.opus',
  'sfx:drop-item': 'asset://sound/sfx/item_drop.opus',
  'sfx:pickup-item': 'asset://sound/sfx/item_pick_up.opus',
  'sfx:unlock': 'asset://sound/sfx/chest_wooden_open.opus',
  'sfx:lock-fail': 'asset://sound/sfx/box_small_locked.opus',
  'sfx:trap-boom': 'asset://sound/sfx/com_explosive.opus',
  'sfx:swing-light': 'asset://sound/sfx/swish_thin.opus',
  'sfx:swing-medium': 'asset://sound/sfx/swish_medium.opus',
  'sfx:swing-heavy': 'asset://sound/sfx/swish_heavy.opus',
  'sfx:bow': 'asset://sound/sfx/shoot_bow.opus',
  'sfx:pistol': 'asset://sound/sfx/shoot_pistol.opus',
  'sfx:rifle': 'asset://sound/sfx/shoot_rifle.opus',
  'sfx:gunshot': 'asset://sound/sfx/shoot_pistol.opus',
  'sfx:gun-break': 'asset://sound/sfx/break_gun_small.opus',
  'sfx:out-of-ammo': 'asset://sound/sfx/gun-out-of-ammo.opus',
  'sfx:trap-arm': 'asset://sound/sfx/beartrap.opus',
  'sfx:trap-trigger': 'asset://sound/sfx/beartrap.opus',
  'sfx:explosion': 'asset://sound/sfx/com_explosive.opus',
  'sfx:door': 'asset://sound/sfx/door_wooden_heavy_open.opus',
  'sfx:door-open': 'asset://sound/sfx/door_wooden_heavy_open.opus',
  'sfx:door-close': 'asset://sound/sfx/door_wooden_heavy_close.opus',
  'sfx:door-locked': 'asset://sound/sfx/door_wooden_heavy_locked.opus',
  'sfx:door-metal-locked': 'asset://sound/sfx/door_metal_locked.opus',
  'sfx:lockpick': 'asset://sound/sfx/box_small_locked.opus',
  'sfx:chest-open': 'asset://sound/sfx/chest_wooden_open.opus',
  'sfx:chest-locked': 'asset://sound/sfx/chest_wooden_locked.opus',
  'sfx:chest-metal-locked': 'asset://sound/sfx/chest_metal_locked.opus',
  'sfx:spell:fire': 'asset://sound/sfx/spell_elemental_fire.opus',
  'sfx:spell:fireflash': 'asset://sound/sfx/spell_elemental_fire_fireflash.opus',
  'sfx:spell:agility-of-fire': 'asset://sound/sfx/spell_elemental_fire_agility.opus',
  'sfx:spell:air': 'asset://sound/sfx/spell_elemental_air.opus',
  'sfx:spell:earth': 'asset://sound/sfx/spell_elemental_earth.opus',
  'sfx:spell:water': 'asset://sound/sfx/spell_elemental_water.opus',
  'sfx:spell:force': 'asset://sound/sfx/spell_force.opus',
  'sfx:spell:lightning': 'asset://sound/sfx/spell_force_lightning.opus',
  'sfx:spell:bolt-of-lightning': 'asset://sound/sfx/spell_force_lightning.opus',
  'sfx:spell:disintegrate': 'asset://sound/sfx/spell_force_disintegrate.opus',
  'sfx:spell:black-necromantic': 'asset://sound/sfx/spell_necromantic_evil.opus',
  'sfx:spell:necromantic-black': 'asset://sound/sfx/spell_necromantic_evil.opus',
  'sfx:spell:harm': 'asset://sound/sfx/spell_necromantic_evil_harm.opus',
  'sfx:spell:quench-life': 'asset://sound/sfx/spell_necromantic_evil_quench_life.opus',
  'sfx:spell:white-necromantic': 'asset://sound/sfx/spell_necromantic_good.opus',
  'sfx:spell:necromantic-white': 'asset://sound/sfx/spell_necromantic_good.opus',
  'sfx:spell:minor-healing': 'asset://sound/sfx/spell_necromantic_good_minor_healing.opus',
  'sfx:spell:major-healing': 'asset://sound/sfx/spell_necromantic_good_major_healing.opus',
  'sfx:spell:full-healing': 'asset://sound/sfx/spell_necromantic_good_full_healing.opus',
  'sfx:spell:resurrect': 'asset://sound/sfx/spell_necromantic_good_full_healing.opus',
  'sfx:spell:conveyance': 'asset://sound/sfx/spell_conveyance.opus',
  'sfx:spell:teleport': 'asset://sound/sfx/spell_conveyance_teleport.opus',
  'sfx:spell:unlocking-cantrip': 'asset://sound/sfx/spell_conveyance_unlock.opus',
  'sfx:spell:divination': 'asset://sound/sfx/spell_divination.opus',
  'sfx:spell:mental': 'asset://sound/sfx/spell_mental.opus',
  'sfx:spell:meta': 'asset://sound/sfx/spell_meta.opus',
  'sfx:spell:morph': 'asset://sound/sfx/spell_morph.opus',
  'sfx:spell:nature': 'asset://sound/sfx/spell_nature.opus',
  'sfx:spell:phantasm': 'asset://sound/sfx/spell_phantasm.opus',
  'sfx:spell:summoning': 'asset://sound/sfx/spell_summoning.opus',
  'sfx:spell:hellgate': 'asset://sound/sfx/spell_summoning_hellgate.opus',
  'sfx:spell:temporal': 'asset://sound/sfx/spell_temporal.opus',
  'sfx:spell:hasten': 'asset://sound/sfx/spell_temporal_hasten.opus',
  'sfx:spell:magelock': 'asset://sound/sfx/spell_temporal_magelock.opus',
  'ui:open-records': 'asset://sound/sfx/book_open.opus',
  'ui:open-written': 'asset://sound/sfx/book_open.opus',
  'ui:open-overland': 'asset://sound/sfx/map_scroll.opus',
  'ui:open-inventory': 'asset://sound/sfx/fg-equip.opus',
  'ui:page-turn': 'asset://sound/sfx/book_page_turn.opus',
  'ui:close': 'asset://sound/sfx/book_close.opus',
  'ui:click': 'asset://sound/sfx/button_medium.opus',
  'ui:button': 'asset://sound/sfx/button_medium.opus',
  'ui:toggle': 'asset://sound/sfx/press.opus',
  'ui:turn-end': 'asset://sound/sfx/button_metal.opus',
  'ui:fate': 'asset://sound/sfx/questcomplete.opus',
  'ui:levelup': 'asset://sound/sfx/level_up.opus',
  'ui:spell-learn': 'asset://sound/sfx/book_page_turn.opus',
  'ui:hover': 'asset://sound/sfx/hover.opus',
  'ui:press': 'asset://sound/sfx/press.opus',
  'ui:release': 'asset://sound/sfx/release.opus',
})

const availableRetailSpeechSet = new Set<string>()
let speechManifestLoadPromise: Promise<ReadonlySet<string>> | null = null

export function getLoadedRetailSpeechSet(): ReadonlySet<string> {
  return availableRetailSpeechSet
}

export function registerRetailSpeechPaths(paths: Iterable<string>): void {
  for (const p of paths) {
    const clean = p.trim().replace(/\\/g, '/').replace(/^sound\/speech\//i, '').toLowerCase()
    if (clean) availableRetailSpeechSet.add(clean)
  }
}

export function preloadRetailSpeechManifest(): Promise<ReadonlySet<string>> {
  dynamicSoundCatalogPreloader?.()
  if (speechManifestLoadPromise) return speechManifestLoadPromise
  if (typeof fetch !== 'function') {
    speechManifestLoadPromise = Promise.resolve(availableRetailSpeechSet)
    return speechManifestLoadPromise
  }
  speechManifestLoadPromise = fetch('asset://sound/speech/manifest.json')
    .then(res => (res.ok ? res.json() : null))
    .then((doc: unknown) => {
      const list = (doc as { available?: unknown } | null)?.available
      if (Array.isArray(list)) {
        for (const item of list) {
          if (typeof item === 'string') {
            registerRetailSpeechPaths([item])
          }
        }
      }
      return availableRetailSpeechSet
    })
    .catch(() => availableRetailSpeechSet)
  return speechManifestLoadPromise
}

export function resolveRetailAudioUrl(soundId: string): string | undefined {
  const key = soundId.trim().toLowerCase()
  if (!key) return undefined
  if (RETAIL_MUSIC_TRACKS[key]) return RETAIL_MUSIC_TRACKS[key]
  if (RETAIL_AMBIENT_TRACKS[key]) return RETAIL_AMBIENT_TRACKS[key]
  if (RETAIL_SFX_TRACKS[key]) return RETAIL_SFX_TRACKS[key]
  if (key.startsWith('sfx:spell-')) {
    const normalizedSpell = `sfx:spell:${key.slice('sfx:spell-'.length)}`
    if (RETAIL_SFX_TRACKS[normalizedSpell]) return RETAIL_SFX_TRACKS[normalizedSpell]
    return 'asset://sound/sfx/spell_conveyance.opus'
  }
  if (key.startsWith('voice:')) {
    const rel = key.slice('voice:'.length).replace(/\\/g, '/')
    const stem = rel.replace(/\.(mp3|wav|opus)$/i, '')
    // Prefer modern converted `.opus` speech clips first, with `_f` -> `_m` gender fallback (0x005688d0)
    const opusDirect = `${stem}.opus`
    if (availableRetailSpeechSet.has(opusDirect)) {
      return `asset://sound/speech/${opusDirect}`
    }
    if (stem.endsWith('_f')) {
      const maleOpus = `${stem.slice(0, -2)}_m.opus`
      if (availableRetailSpeechSet.has(maleOpus)) {
        return `asset://sound/speech/${maleOpus}`
      }
    }
    // Backward-compatible fallback when a test fixture or unconverted DAT VFS registers `.mp3`
    const mp3Direct = `${stem}.mp3`
    if (availableRetailSpeechSet.has(mp3Direct)) {
      return `asset://sound/speech/${mp3Direct}`
    }
    if (stem.endsWith('_f')) {
      const maleMp3 = `${stem.slice(0, -2)}_m.mp3`
      if (availableRetailSpeechSet.has(maleMp3)) {
        return `asset://sound/speech/${maleMp3}`
      }
    }
    return undefined
  }
  if (key.startsWith('sfx:raw:')) {
    const rawRel = key.slice('sfx:raw:'.length).replace(/\\/g, '/')
    const mapped = dynamicRawSfxResolver?.(rawRel)
    if (mapped) return mapped
    const clean = rawRel.replace(/\.(wav|snd|mp3|opus)$/i, '')
    if (clean) return `asset://sound/sfx/${clean}.opus`
  }
  if (key.startsWith('sfx:spell:')) return 'asset://sound/sfx/spell_conveyance.opus'
  if (key.startsWith('ui:open-')) return 'asset://sound/sfx/button_metal.opus'
  if (key.startsWith('music:')) {
    return 'asset://sound/music/Wilderness.opus'
  }
  return undefined
}
