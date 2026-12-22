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
  'music:title': 'asset://sound/music/Arcanum.wav',
  'music:crash-site': 'asset://sound/music/The_Demise_of_the_Zephyr.wav',
  'music:shrouded-hills': 'asset://sound/music/Villages.wav',
  'music:tarant': 'asset://sound/music/Tarant.wav',
  'music:caladon': 'asset://sound/music/Caladon.wav',
  'music:qintarra': 'asset://sound/music/Qintarra.wav',
  'music:tulla': 'asset://sound/music/Tulla.wav',
  'music:vendigroth-wastes': 'asset://sound/music/The_Vendigroth_Wastes.wav',
  'music:vendigroth-ruins': 'asset://sound/music/Battle_at_Vendigroth.wav',
  'music:gateway-to-the-wastes': 'asset://sound/music/Wilderness.wav',
  'music:void': 'asset://sound/music/The_Void.wav',
  'music:kerghans-castle': 'asset://sound/music/Kerghans_Castle.wav',
  'music:wheel-clan': 'asset://sound/music/The_Wheel_Clan.wav',
  'music:isle-of-despair': 'asset://sound/music/The_Isle_of_Despair.wav',
  'music:dernholm': 'asset://sound/music/Towns.wav',
  'music:black-root': 'asset://sound/music/Towns.wav',
  'music:ashbury': 'asset://sound/music/Cities.wav',
  'music:stillwater': 'asset://sound/music/Villages.wav',
  'music:roseborough': 'asset://sound/music/Villages.wav',
  'music:combat': 'asset://sound/music/Combat 1.mp3',
})

const RETAIL_SFX_TRACKS: Readonly<Record<string, string>> = Object.freeze({
  'sfx:gold': 'asset://sound/sfx/bagofcoins.wav',
  'sfx:levelup': 'asset://sound/sfx/level_up.wav',
  'sfx:reputation': 'asset://sound/sfx/level_up.wav',
  'sfx:melee-hit': 'asset://sound/sfx/melee-metal-flesh1.wav',
  'sfx:crit-hit': 'asset://sound/sfx/melee-flesh-flesh1.wav',
  'sfx:swing-light': 'asset://sound/sfx/swish_thin.wav',
  'sfx:swing-medium': 'asset://sound/sfx/swish_medium.wav',
  'sfx:swing-heavy': 'asset://sound/sfx/swish_heavy.wav',
  'sfx:bow': 'asset://sound/sfx/shoot_bow.wav',
  'sfx:pistol': 'asset://sound/sfx/shoot_pistol.wav',
  'sfx:rifle': 'asset://sound/sfx/shoot_rifle.wav',
  'sfx:gunshot': 'asset://sound/sfx/shoot_pistol.wav',
  'sfx:out-of-ammo': 'asset://sound/sfx/gun-out-of-ammo.wav',
  'sfx:trap-arm': 'asset://sound/sfx/beartrap.wav',
  'sfx:trap-trigger': 'asset://sound/sfx/beartrap.wav',
  'sfx:explosion': 'asset://sound/sfx/com_explosive.wav',
  'sfx:door': 'asset://sound/sfx/door_wooden_heavy_open.wav',
  'sfx:door-open': 'asset://sound/sfx/door_wooden_heavy_open.wav',
  'sfx:door-close': 'asset://sound/sfx/door_wooden_heavy_close.wav',
  'sfx:door-locked': 'asset://sound/sfx/door_wooden_heavy_locked.wav',
  'sfx:lockpick': 'asset://sound/sfx/door_wooden_heavy_locked.wav',
  'sfx:chest-open': 'asset://sound/sfx/chest_wooden_open.wav',
  'sfx:chest-locked': 'asset://sound/sfx/chest_wooden_locked.wav',
  'sfx:spell:fire': 'asset://sound/sfx/spell_elemental_fire.wav',
  'sfx:spell:fireflash': 'asset://sound/sfx/spell_elemental_fire_fireflash.wav',
  'sfx:spell:agility-of-fire': 'asset://sound/sfx/spell_elemental_fire_agility.wav',
  'sfx:spell:air': 'asset://sound/sfx/spell_elemental_air.wav',
  'sfx:spell:earth': 'asset://sound/sfx/spell_elemental_earth.wav',
  'sfx:spell:water': 'asset://sound/sfx/spell_elemental_water.wav',
  'sfx:spell:force': 'asset://sound/sfx/spell_force.wav',
  'sfx:spell:lightning': 'asset://sound/sfx/spell_force_lightning.wav',
  'sfx:spell:bolt-of-lightning': 'asset://sound/sfx/spell_force_lightning.wav',
  'sfx:spell:disintegrate': 'asset://sound/sfx/spell_force_disintegrate.wav',
  'sfx:spell:black-necromantic': 'asset://sound/sfx/spell_necromantic_evil.wav',
  'sfx:spell:harm': 'asset://sound/sfx/spell_necromantic_evil_harm.wav',
  'sfx:spell:quench-life': 'asset://sound/sfx/spell_necromantic_evil_quench_life.wav',
  'sfx:spell:white-necromantic': 'asset://sound/sfx/spell_necromantic_good.wav',
  'sfx:spell:minor-healing': 'asset://sound/sfx/spell_necromantic_good_minor_healing.wav',
  'sfx:spell:major-healing': 'asset://sound/sfx/spell_necromantic_good_major_healing.wav',
  'sfx:spell:conveyance': 'asset://sound/sfx/spell_conveyance.wav',
  'sfx:spell:teleport': 'asset://sound/sfx/spell_conveyance_teleport.wav',
  'sfx:spell:unlocking-cantrip': 'asset://sound/sfx/spell_conveyance_unlock.wav',
  'sfx:spell:divination': 'asset://sound/sfx/spell_divination.wav',
  'sfx:spell:mental': 'asset://sound/sfx/spell_mental.wav',
  'sfx:spell:meta': 'asset://sound/sfx/spell_meta.wav',
  'sfx:spell:morph': 'asset://sound/sfx/spell_morph.wav',
  'sfx:spell:nature': 'asset://sound/sfx/spell_nature.wav',
  'sfx:spell:phantasm': 'asset://sound/sfx/spell_phantasm.wav',
  'sfx:spell:summoning': 'asset://sound/sfx/spell_summoning.wav',
  'sfx:spell:hellgate': 'asset://sound/sfx/spell_summoning_hellgate.wav',
  'sfx:spell:temporal': 'asset://sound/sfx/spell_temporal.wav',
  'sfx:spell:hasten': 'asset://sound/sfx/spell_temporal_hasten.wav',
  'ui:open-records': 'asset://sound/sfx/book_open.wav',
  'ui:open-written': 'asset://sound/sfx/book_open.wav',
  'ui:page-turn': 'asset://sound/sfx/book_page_turn.wav',
  'ui:close': 'asset://sound/sfx/book_close.wav',
  'ui:click': 'asset://sound/sfx/button_medium.wav',
})

export function resolveRetailAudioUrl(soundId: string): string | undefined {
  const key = soundId.trim().toLowerCase()
  if (!key) return undefined
  if (RETAIL_MUSIC_TRACKS[key]) return RETAIL_MUSIC_TRACKS[key]
  if (RETAIL_SFX_TRACKS[key]) return RETAIL_SFX_TRACKS[key]
  if (key.startsWith('sfx:spell:')) return 'asset://sound/sfx/spell_conveyance.wav'
  if (key.startsWith('ui:open-')) return 'asset://sound/sfx/button_metal.wav'
  if (key.startsWith('music:')) {
    return 'asset://sound/music/Wilderness.wav'
  }
  return undefined
}
