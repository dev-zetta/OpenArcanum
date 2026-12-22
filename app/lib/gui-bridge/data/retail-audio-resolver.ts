// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Retail Arcanum 1.0.7.4 soundtrack & sound-effect URL resolver for ClientAudioEngine.
 *
 * Maps semantic `music:*` cues to exact Ben Houge soundtrack files extracted from
 * `arcanum1.dat` (`Sound/music/*.wav` and `Combat *.mp3`) via `npm run extract:music`.
 * When files are not extracted locally, `WebAudioBusBackend` gracefully falls back
 * to its procedural chamber string pad.
 */

const RETAIL_MUSIC_TRACKS: Readonly<Record<string, string>> = Object.freeze({
  'music:title': 'asset://sound/music/Arcanum.opus',
  'music:crash-site': 'asset://sound/music/The_Demise_of_the_Zephyr.opus',
  'music:shrouded-hills': 'asset://sound/music/Villages.opus',
  'music:tarant': 'asset://sound/music/Tarant.opus',
  'music:caladon': 'asset://sound/music/Caladon.opus',
  'music:qintarra': 'asset://sound/music/Qintarra.opus',
  'music:tulla': 'asset://sound/music/Tulla.opus',
  'music:vendigroth-wastes': 'asset://sound/music/The_Vendigroth_Wastes.opus',
  'music:vendigroth-ruins': 'asset://sound/music/Battle_at_Vendigroth.opus',
  'music:gateway-to-the-wastes': 'asset://sound/music/Wilderness.opus',
  'music:void': 'asset://sound/music/The_Void.opus',
  'music:kerghans-castle': 'asset://sound/music/Kerghans_Castle.opus',
  'music:wheel-clan': 'asset://sound/music/The_Wheel_Clan.opus',
  'music:isle-of-despair': 'asset://sound/music/The_Isle_of_Despair.opus',
  'music:dernholm': 'asset://sound/music/Towns.opus',
  'music:black-root': 'asset://sound/music/Towns.opus',
  'music:ashbury': 'asset://sound/music/Cities.opus',
  'music:stillwater': 'asset://sound/music/Villages.opus',
  'music:roseborough': 'asset://sound/music/Villages.opus',
  'music:combat': 'asset://sound/music/Combat 1.opus',
})

const RETAIL_SFX_TRACKS: Readonly<Record<string, string>> = Object.freeze({
  'sfx:gold': 'asset://sound/sfx/bagofcoins.opus',
  'sfx:levelup': 'asset://sound/sfx/level_up.opus',
  'sfx:reputation': 'asset://sound/sfx/level_up.opus',
  'sfx:melee-hit': 'asset://sound/sfx/melee-metal-flesh1.opus',
  'sfx:crit-hit': 'asset://sound/sfx/melee-flesh-flesh1.opus',
  'sfx:swing-light': 'asset://sound/sfx/swish_thin.opus',
  'sfx:swing-medium': 'asset://sound/sfx/swish_medium.opus',
  'sfx:swing-heavy': 'asset://sound/sfx/swish_heavy.opus',
  'sfx:bow': 'asset://sound/sfx/shoot_bow.opus',
  'sfx:pistol': 'asset://sound/sfx/shoot_pistol.opus',
  'sfx:rifle': 'asset://sound/sfx/shoot_rifle.opus',
  'sfx:gunshot': 'asset://sound/sfx/shoot_pistol.opus',
  'sfx:out-of-ammo': 'asset://sound/sfx/gun-out-of-ammo.opus',
  'sfx:trap-arm': 'asset://sound/sfx/beartrap.opus',
  'sfx:trap-trigger': 'asset://sound/sfx/beartrap.opus',
  'sfx:explosion': 'asset://sound/sfx/com_explosive.opus',
  'sfx:door': 'asset://sound/sfx/door_wooden_heavy_open.opus',
  'sfx:door-open': 'asset://sound/sfx/door_wooden_heavy_open.opus',
  'sfx:door-close': 'asset://sound/sfx/door_wooden_heavy_close.opus',
  'sfx:door-locked': 'asset://sound/sfx/door_wooden_heavy_locked.opus',
  'sfx:lockpick': 'asset://sound/sfx/door_wooden_heavy_locked.opus',
  'sfx:chest-open': 'asset://sound/sfx/chest_wooden_open.opus',
  'sfx:chest-locked': 'asset://sound/sfx/chest_wooden_locked.opus',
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
  'sfx:spell:harm': 'asset://sound/sfx/spell_necromantic_evil_harm.opus',
  'sfx:spell:quench-life': 'asset://sound/sfx/spell_necromantic_evil_quench_life.opus',
  'sfx:spell:white-necromantic': 'asset://sound/sfx/spell_necromantic_good.opus',
  'sfx:spell:minor-healing': 'asset://sound/sfx/spell_necromantic_good_minor_healing.opus',
  'sfx:spell:major-healing': 'asset://sound/sfx/spell_necromantic_good_major_healing.opus',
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
  'ui:open-records': 'asset://sound/sfx/book_open.opus',
  'ui:open-written': 'asset://sound/sfx/book_open.opus',
  'ui:page-turn': 'asset://sound/sfx/book_page_turn.opus',
  'ui:close': 'asset://sound/sfx/book_close.opus',
  'ui:click': 'asset://sound/sfx/button_medium.opus',
})

export function resolveRetailAudioUrl(soundId: string): string | undefined {
  const key = soundId.trim().toLowerCase()
  if (!key) return undefined
  if (RETAIL_MUSIC_TRACKS[key]) return RETAIL_MUSIC_TRACKS[key]
  if (RETAIL_SFX_TRACKS[key]) return RETAIL_SFX_TRACKS[key]
  if (key.startsWith('sfx:spell:')) return 'asset://sound/sfx/spell_conveyance.opus'
  if (key.startsWith('ui:open-')) return 'asset://sound/sfx/button_metal.opus'
  if (key.startsWith('music:')) {
    return 'asset://sound/music/Wilderness.opus'
  }
  return undefined
}
