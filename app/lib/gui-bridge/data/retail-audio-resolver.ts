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
  'sfx:trap-arm': 'asset://sound/sfx/beartrap.wav',
  'sfx:trap-trigger': 'asset://sound/sfx/beartrap.wav',
  'sfx:explosion': 'asset://sound/sfx/com_explosive.wav',
  'sfx:gunshot': 'asset://sound/sfx/break_gun_small.wav',
  'sfx:door': 'asset://sound/sfx/door_wooden_heavy_open.wav',
  'sfx:lockpick': 'asset://sound/sfx/door_wooden_heavy_locked.wav',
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
  if (key.startsWith('ui:open-')) return 'asset://sound/sfx/button_metal.wav'
  if (key.startsWith('music:')) {
    return 'asset://sound/music/Wilderness.wav'
  }
  return undefined
}
