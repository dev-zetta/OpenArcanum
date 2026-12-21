// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Retail Arcanum 1.0.7.4 soundtrack & sound-effect URL resolver for ClientAudioEngine.
 *
 * Maps semantic `music:*` and `ambient:*` cues to converted retail `asset://sound/music/*.mp3`
 * paths when the user has extracted the original Ben Houge soundtrack; otherwise
 * `WebAudioBusBackend` gracefully falls back to its procedural chamber string pad.
 */

const RETAIL_MUSIC_TRACKS: Readonly<Record<string, string>> = Object.freeze({
  'music:crash-site': 'asset://sound/music/Arcanum.mp3',
  'music:shrouded-hills': 'asset://sound/music/ShroudedHills.mp3',
  'music:tarant': 'asset://sound/music/Tarant.mp3',
  'music:caladon': 'asset://sound/music/Caladon.mp3',
  'music:qintarra': 'asset://sound/music/Quintarra.mp3',
  'music:tulla': 'asset://sound/music/Tulla.mp3',
  'music:vendigroth-wastes': 'asset://sound/music/Vendigroth.mp3',
  'music:gateway-to-the-wastes': 'asset://sound/music/Wilderness.mp3',
  'music:void': 'asset://sound/music/Void.mp3',
  'music:dernholm': 'asset://sound/music/Villages.mp3',
  'music:black-root': 'asset://sound/music/Villages.mp3',
  'music:ashbury': 'asset://sound/music/Villages.mp3',
  'music:stillwater': 'asset://sound/music/Villages.mp3',
  'music:roseborough': 'asset://sound/music/Villages.mp3',
})

export function resolveRetailAudioUrl(soundId: string): string | undefined {
  const key = soundId.trim().toLowerCase()
  if (!key) return undefined
  if (RETAIL_MUSIC_TRACKS[key]) return RETAIL_MUSIC_TRACKS[key]
  if (key.startsWith('music:')) {
    return 'asset://sound/music/Wilderness.mp3'
  }
  return undefined
}
