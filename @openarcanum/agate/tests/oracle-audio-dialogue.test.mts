// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import test from 'node:test'
import type { AudioBusBackend } from '../src/client/ClientAudioEngine.ts'
import type { AudioCategory } from '../src/shared/audio/AudioMixerPolicy.ts'
import {
  isOracleDaytimeHour,
  isOracleDialogueOptionEligible,
  resolveOracleCreatureDeathSfx,
  resolveOracleDialogueVoiceCue,
  resolveOracleSlideVoiceCue,
  resolveOracleSoundScheme,
} from '../../../app/lib/gui-bridge/actions/oracle-audio-dialogue-rules.ts'
import {
  registerRetailSpeechPaths,
  resolveRetailAudioUrl,
} from '../../../app/lib/gui-bridge/data/retail-audio-resolver.ts'

test('Oracle NPC speech resolver (0x005688d0) formats 5-digit paths and falls back from _f.mp3 to _m.mp3', () => {
  const manifest = new Set<string>([
    '01324/v1_m.mp3',
    '01324/v4_m.mp3',
    '01324/v4_f.mp3',
    '01105/v1_m.mp3',
    'slide/deathsound.mp3',
    'slide/v1_m.mp3',
    'slide/v2_m.mp3',
  ])

  // Node 1 of 01324virgil has only v1_m.mp3 -> Female PC falls back to v1_m.mp3 (exact 0x005688d0 behavior)
  const virgilNode1Female = resolveOracleDialogueVoiceCue({
    dlgPathOrId: 'dialogue/01324virgil.json',
    speechIdText: '1',
    isFemalePc: true,
    availableSpeechPaths: manifest,
  })
  assert.ok(virgilNode1Female)
  assert.equal(virgilNode1Female.paddedDialogueId, '01324')
  assert.equal(virgilNode1Female.requestedVariant, 'f')
  assert.equal(virgilNode1Female.resolvedVariant, 'm')
  assert.equal(virgilNode1Female.relativeMp3Path, '01324/v1_m.mp3')
  assert.equal(virgilNode1Female.soundId, 'voice:01324/v1_m.mp3')

  // Node 18 (speechId 4: "My name is Virgil, madam.") has distinct v4_f.mp3 -> Female PC plays v4_f.mp3
  const virgilNode18Female = resolveOracleDialogueVoiceCue({
    dlgPathOrId: 'dialogue/01324virgil.json',
    speechIdText: '4',
    isFemalePc: true,
    availableSpeechPaths: manifest,
  })
  assert.ok(virgilNode18Female)
  assert.equal(virgilNode18Female.resolvedVariant, 'f')
  assert.equal(virgilNode18Female.relativeMp3Path, '01324/v4_f.mp3')

  // Male PC plays v4_m.mp3
  const virgilNode18Male = resolveOracleDialogueVoiceCue({
    dlgPathOrId: 1324,
    speechIdText: '4',
    isFemalePc: false,
    availableSpeechPaths: manifest,
  })
  assert.ok(virgilNode18Male)
  assert.equal(virgilNode18Male.relativeMp3Path, '01324/v4_m.mp3')

  // Unvoiced NPC line returns null so zero HTTP 404 requests are issued
  const unvoiced = resolveOracleDialogueVoiceCue({
    dlgPathOrId: 'dialogue/01999villager.json',
    speechIdText: '1',
    isFemalePc: false,
    availableSpeechPaths: manifest,
  })
  assert.equal(unvoiced, null)

  // Blank speechIdText returns null
  assert.equal(
    resolveOracleDialogueVoiceCue({
      dlgPathOrId: 'dialogue/01324virgil.json',
      speechIdText: '',
      isFemalePc: false,
      availableSpeechPaths: manifest,
    }),
    null,
  )

  // Slide narration resolver (0x00569930)
  assert.equal(resolveOracleSlideVoiceCue('death', manifest), 'voice:slide/deathsound.mp3')
  assert.equal(resolveOracleSlideVoiceCue('vendigroth-device', manifest), 'voice:slide/v1_m.mp3')
  assert.equal(resolveOracleSlideVoiceCue('dark-alliance', manifest), 'voice:slide/v2_m.mp3')
})

test('Oracle PC dialogue IQ & gender eligibility (0x00417860) includes IN = 4 dumb speech (-4) and filters gender 0/1', () => {
  // IN = 4 character MUST see dumb dialogue (`iq: -4`) and NOT normal dialogue (`iq: 5`)
  assert.equal(
    isOracleDialogueOptionEligible({ iq: -4, gender: null, pcIntelligence: 4, isFemalePc: false }),
    true,
  )
  assert.equal(
    isOracleDialogueOptionEligible({ iq: 5, gender: null, pcIntelligence: 4, isFemalePc: false }),
    false,
  )

  // IN = 5 character MUST see normal dialogue (`iq: 5`) and NOT dumb dialogue (`iq: -4`)
  assert.equal(
    isOracleDialogueOptionEligible({ iq: 5, gender: null, pcIntelligence: 5, isFemalePc: false }),
    true,
  )
  assert.equal(
    isOracleDialogueOptionEligible({ iq: -4, gender: null, pcIntelligence: 5, isFemalePc: false }),
    false,
  )

  // Dual IQ window ("5, -17" => 5 <= IN <= 17)
  assert.equal(
    isOracleDialogueOptionEligible({ iq: 5, rawIqField: '5, -17', pcIntelligence: 12, isFemalePc: false }),
    true,
  )
  assert.equal(
    isOracleDialogueOptionEligible({ iq: 5, rawIqField: '5, -17', pcIntelligence: 18, isFemalePc: false }),
    false,
  )

  // Gender-gated PC responses (`gender: 1` Male "old boy...", `gender: 0` Female "Virgil...")
  assert.equal(
    isOracleDialogueOptionEligible({ iq: 5, gender: 1, pcIntelligence: 8, isFemalePc: false }),
    true,
  )
  assert.equal(
    isOracleDialogueOptionEligible({ iq: 5, gender: 1, pcIntelligence: 8, isFemalePc: true }),
    false,
  )
  assert.equal(
    isOracleDialogueOptionEligible({ iq: 5, gender: 0, pcIntelligence: 8, isFemalePc: true }),
    true,
  )
  assert.equal(
    isOracleDialogueOptionEligible({ iq: 5, gender: 0, pcIntelligence: 8, isFemalePc: false }),
    false,
  )
})

test('Oracle SoundScheme resolver (0x004115d0 / 0x0041BAF0) enforces /time:5-19 daytime music, night ambience, 24h dungeons, and combat deferral', () => {
  assert.equal(isOracleDaytimeHour(4), false)
  assert.equal(isOracleDaytimeHour(5), true)
  assert.equal(isOracleDaytimeHour(19), true)
  assert.equal(isOracleDaytimeHour(20), false)

  // Shrouded Hills daytime vs nighttime
  const villageDay = resolveOracleSoundScheme({ areaName: 'Shrouded Hills', hour: 11, inCombat: false })
  assert.equal(villageDay.musicSchemeId, 3)
  assert.equal(villageDay.ambientSchemeId, 30)
  assert.equal(villageDay.musicCue, 'music:villages')
  assert.equal(villageDay.ambientCue, 'ambient:village-day')

  const villageNight = resolveOracleSoundScheme({ areaName: 'Shrouded Hills', hour: 22, inCombat: false })
  assert.equal(villageNight.musicCue, '')
  assert.equal(villageNight.ambientCue, 'ambient:village-night')

  // Combat music deferral overrides outdoor music with Combat 1..6 while retaining deferredMusicCue
  const villageCombat = resolveOracleSoundScheme({
    areaName: 'Shrouded Hills',
    hour: 11,
    inCombat: true,
    combatSeed: 2,
  })
  assert.equal(villageCombat.musicCue, 'music:combat-3')
  assert.equal(villageCombat.deferredMusicCue, 'music:villages')

  // 24-hour underground dungeons/mines/sewers/Void ignore night silence
  const sewersNight = resolveOracleSoundScheme({ mapId: 'Tarant Sewers', hour: 2, inCombat: false })
  assert.equal(sewersNight.musicSchemeId, 28)
  assert.equal(sewersNight.musicCue, 'music:tarant-sewers')
  assert.equal(sewersNight.ambientCue, 'ambient:mine-deserted')

  const voidNight = resolveOracleSoundScheme({ mapId: 'Void', hour: 1, inCombat: false })
  assert.equal(voidNight.musicSchemeId, 21)
  assert.equal(voidNight.musicCue, 'music:void')
})

test('Retail audio URL resolver maps all Opus music, ambient, SFX, creature death cues, and voiced speech URLs', () => {
  registerRetailSpeechPaths(['01324/v1_m.mp3', '01324/v4_f.mp3', 'slide/deathsound.mp3'])

  assert.equal(resolveRetailAudioUrl('music:tarant-sewers'), 'asset://sound/music/The_Tarant_Sewers.opus')
  assert.equal(resolveRetailAudioUrl('music:caladon-catacombs'), 'asset://sound/music/The_Caladon_Catacombs.opus')
  assert.equal(resolveRetailAudioUrl('music:mines'), 'asset://sound/music/Mines.opus')
  assert.equal(resolveRetailAudioUrl('music:dungeons'), 'asset://sound/music/Dungeons.opus')
  assert.equal(resolveRetailAudioUrl('music:combat-4'), 'asset://sound/music/Combat 4.opus')
  assert.equal(resolveRetailAudioUrl('ambient:village-night'), 'asset://sound/ambient/village_night.opus')
  assert.equal(resolveRetailAudioUrl('ambient:city-day'), 'asset://sound/ambient/city_day.opus')
  assert.equal(resolveRetailAudioUrl('sfx:equip'), 'asset://sound/sfx/fg-equip.opus')
  assert.equal(resolveRetailAudioUrl('sfx:item-pickup'), 'asset://sound/sfx/item_pick_up.opus')
  assert.equal(resolveRetailAudioUrl('sfx:quest-complete'), 'asset://sound/sfx/questcomplete.opus')
  assert.equal(resolveRetailAudioUrl(resolveOracleCreatureDeathSfx('Ailing Wolf')), 'asset://sound/sfx/ailing_wolf_die.opus')
  assert.equal(resolveRetailAudioUrl('voice:01324/v1_f.mp3'), 'asset://sound/speech/01324/v1_m.mp3')
  assert.equal(resolveRetailAudioUrl('voice:01324/v4_f.mp3'), 'asset://sound/speech/01324/v4_f.mp3')
  assert.equal(resolveRetailAudioUrl('voice:09999/v1_m.mp3'), undefined)
})

test('ClientAudioEngine updates live loop category gains on mixer/mute change and cuts off previous voice line (0x005689b0)', async () => {
  const { ClientAudioEngine } = (await import('../dist/browser.mjs')) as typeof import('../src/AGateBrowser')
  const categoryGains = new Map<AudioCategory, number>()
  const activeLoops = new Map<'music' | 'ambient', string>()
  let voiceStops = 0
  let playedVoices: string[] = []

  const mockBackend: AudioBusBackend = {
    async unlock() {},
    setCategoryGain(cat, gain) {
      categoryGains.set(cat, gain)
    },
    async playLoopingTrack(opts) {
      activeLoops.set(opts.category, opts.soundId)
      categoryGains.set(opts.category, opts.gain)
      return true
    },
    stopLoopingTrack(cat) {
      activeLoops.delete(cat)
    },
    stopVoice() {
      voiceStops += 1
    },
    async playToneOrBuffer(opts) {
      if (opts.category === 'voice') {
        playedVoices.push(opts.soundId)
      }
      return true
    },
    dispose() {},
  }

  const engine = new ClientAudioEngine({
    backend: mockBackend,
    resolveSoundUrl: id => `asset://test/${id}.opus`,
  })
  await engine.unlock()
  await engine.setMusicTheme('music:villages')
  await engine.setAmbientLoop('ambient:village-day')
  assert.equal(activeLoops.get('music'), 'music:villages')
  assert.equal(activeLoops.get('ambient'), 'ambient:village-day')

  // Muting sets category gains to 0; unmuting restores active loops automatically
  engine.updateMixer({ muted: true })
  assert.equal(categoryGains.get('music'), 0)
  assert.equal(categoryGains.get('ambient'), 0)

  engine.updateMixer({ muted: false, categories: { music: 0.4 } })
  assert.ok(Math.abs((categoryGains.get('music') ?? 0) - 0.34) < 1e-6)

  // Playing a voice line and then calling stopVoice() cuts off active voice cleanly
  await engine.handleCue({ version: 52, category: 'voice', soundId: 'voice:01324/v1_m.mp3' })
  assert.deepEqual(playedVoices, ['voice:01324/v1_m.mp3'])
  assert.equal(engine.activeVoiceLine?.lineId, 'voice:01324/v1_m.mp3')

  engine.stopVoice()
  assert.equal(engine.activeVoiceLine, null)
  // 1 from updateMixer({ muted: true }) + 1 from explicit stopVoice()
  assert.equal(voiceStops, 2)
})
