// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const src = path.join(root, '@openarcanum/agate/src')

let CoopCoordinator: typeof import('../dist-types/server/dialogue/CoopDialogueAndQuestCoordinator').default
let audioMod: typeof import('../dist-types/shared/audio/AudioMixerPolicy')
let ClientSession: typeof import('../dist-types/client/MultiplayerClientSession').default

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { default as CoopCoordinator } from './server/dialogue/CoopDialogueAndQuestCoordinator.ts';
        export * as audioMod from './shared/audio/AudioMixerPolicy.ts';
        export { default as ClientSession } from './client/MultiplayerClientSession.ts';
      `,
      resolveDir: src,
      sourcefile: 'campaign-coop-audio-b6-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'campaign-coop-audio-b6-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'campaign-coop-audio-b6-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  CoopCoordinator = compiled.exports.CoopCoordinator
  audioMod = compiled.exports.audioMod
  ClientSession = compiled.exports.ClientSession
})

test('CoopDialogueAndQuestCoordinator enforces single speaker, observers, low-INT, branch voting, once-only quest rewards and endings', () => {
  const coop = new CoopCoordinator()
  const conv = coop.openConversation({
    npcId: 'npc:virgil',
    speakerActorId: '0',
    speakerIntelligence: 4,
    nearbyObserverActorIds: ['pc-2'],
    nowMs: 1000,
  })
  assert.equal(coop.isLowIntelligenceSpeaker('npc:virgil'), true)
  assert.equal(conv.observers.has('pc-2'), true)

  // Second player cannot open concurrent conversation or submit replies as observer.
  assert.throws(() => coop.openConversation({ npcId: 'npc:virgil', speakerActorId: 'pc-2', speakerIntelligence: 12 }), {
    code: 'NPC_BUSY',
  })
  assert.throws(() => coop.assertCanReply('npc:virgil', 'pc-2'), { code: 'OBSERVER_CANNOT_REPLY' })

  // Optional party branch vote resolves when all eligible party members vote.
  coop.startMajorBranchVote({
    npcId: 'npc:virgil',
    speakerActorId: '0',
    branchId: 'shrouded-hills:bridge',
    choices: ['pay-lukan', 'fight-lukan', 'persuade-lukan'],
    timeoutMs: 10_000,
    nowMs: 1000,
  })
  assert.equal(coop.castBranchVote('npc:virgil', '0', 'persuade-lukan', 2000).resolved, false)
  const resolved = coop.castBranchVote('npc:virgil', 'pc-2', 'persuade-lukan', 2500)
  assert.equal(resolved.resolved, true)
  assert.equal(resolved.winningChoice, 'persuade-lukan')

  // Disconnect releases NPC lock cleanly.
  assert.equal(coop.releaseConversationsForActor('0'), 1)

  // Shared quest rewards commit strictly once across players.
  const accepted = coop.setQuestStatus({
    questId: 'q:bessie-toone',
    title: "Bessie Toone's Mine",
    status: 'accepted',
    actorId: '0',
    day: 1,
    hour: 16,
  })
  assert.equal(accepted.grantRewardNow, false)
  const completed1 = coop.setQuestStatus({
    questId: 'q:bessie-toone',
    title: "Bessie Toone's Mine",
    status: 'completed',
    actorId: '0',
    day: 2,
    hour: 9,
  })
  assert.equal(completed1.grantRewardNow, true)
  const completed2 = coop.setQuestStatus({
    questId: 'q:bessie-toone',
    title: "Bessie Toone's Mine",
    status: 'completed',
    actorId: 'pc-2',
    day: 2,
    hour: 10,
  })
  assert.equal(completed2.grantRewardNow, false)

  // Rumors remain isolated per character.
  assert.equal(coop.learnRumor('0', 'r:tarant-bates', 'Gilbert Bates lives in Tarant.', 1), true)
  assert.equal(coop.rumorsForActor('pc-2').length, 0)

  // Campaign ending freezes terminal state and blocks further quest mutations.
  const ending = coop.triggerCampaignEnding('ending:kerghan-defeated', 'victory', [
    'slide-shrouded-hills-good',
    'slide-tarant-good',
  ])
  assert.equal(ending.ended, true)
  assert.equal(ending.epilogueSlides.length, 2)
  assert.throws(
    () => coop.setQuestStatus({ questId: 'q:late', title: 'Late', status: 'accepted', actorId: '0', day: 3, hour: 8 }),
    { code: 'CAMPAIGN_ENDED' },
  )
})

test('AudioMixerPolicy and VoiceLineController handle category mixing, positional attenuation and missing-asset fallbacks', () => {
  const mixer = audioMod.normalizeAudioMixer({ masterVolume: 0.5, categories: { sfx: 0.8, voice: 1.0 } })
  assert.equal(audioMod.effectiveCategoryVolume(mixer, 'sfx'), 0.4)
  assert.equal(audioMod.positionalSfxVolume(mixer, [0, 0], [0, 0], 20), 0.4)
  assert.equal(audioMod.positionalSfxVolume(mixer, [0, 0], [10, 0], 20), 0.2)
  assert.equal(audioMod.positionalSfxVolume(mixer, [0, 0], [25, 0], 20), 0)

  const muted = audioMod.normalizeAudioMixer({ muted: true })
  assert.equal(audioMod.effectiveCategoryVolume(muted, 'music'), 0)

  const voices = new audioMod.VoiceLineController()
  assert.deepEqual(voices.playLine('dlg:virgil:1', true), { playing: true, interruptedPrevious: false })
  assert.deepEqual(voices.playLine('dlg:virgil:2', true), { playing: true, interruptedPrevious: true })
  assert.deepEqual(voices.playLine('dlg:missing:99', false), { playing: false, interruptedPrevious: true })
  assert.equal(voices.state().interruptedCount, 2)
  assert.deepEqual(voices.state().missingAssetFallbacks, ['dlg:missing:99'])
})

test('MultiplayerClientSession tracks roster, deduplicated chat, multi-slot saves and audio prefs safely without Node APIs', () => {
  const session = new ClientSession()
  session.applyJoinAck({
    actorId: 'pc-2',
    resumeToken: 'r'.repeat(64),
    chatHistory: [
      {
        id: 1,
        senderId: 'owner',
        senderName: 'Host',
        channel: 'global',
        text: 'Welcome',
        sentAt: '2026-12-09T16:00:00.000Z',
      },
    ],
    snapshot: {
      players: [
        {
          playerId: 'owner',
          actorId: '0',
          displayName: 'Host',
          role: 'owner',
          mapId: 'Camp',
          location: [4, 4],
          connected: true,
        },
      ],
    },
  })
  assert.equal(session.localActorId, 'pc-2')
  assert.equal(session.players.length, 1)
  session.appendChat({
    id: 1,
    senderId: 'owner',
    senderName: 'Host',
    channel: 'global',
    text: 'Welcome',
    sentAt: '2026-12-09T16:00:00.000Z',
  }) // deduped
  session.appendChat({
    id: 2,
    senderId: 'pc-2',
    senderName: 'Guest',
    channel: 'party',
    text: 'Ready!',
    sentAt: '2026-12-09T16:01:00.000Z',
  })
  assert.equal(session.chatLog.length, 2)
  session.setSaveSlots([
    {
      slot: 'quicksave',
      bytes: 12000,
      savedAt: '2026-12-09T16:02:00.000Z',
      modifiedMs: 1000,
      version: 91,
      mapId: 'Camp',
    },
  ])
  assert.equal(session.saveSlots[0]!.slot, 'quicksave')
  session.updateAudio({ muted: true })
  assert.equal(session.audio.muted, true)
})
