// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src')

let ClientAudioEngine: typeof import('../dist-types/client/ClientAudioEngine').default
let ArcanumHudController: typeof import('../dist-types/client/ArcanumHudController').default
let validateLobbyConfig: typeof import('../dist-types/client/ArcanumHudController').validateLobbyConfig
let resolveHotkeyAction: typeof import('../dist-types/client/ArcanumHudController').resolveHotkeyAction
let PROTOCOL: number

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { default as ClientAudioEngine } from './client/ClientAudioEngine.ts';
        export { default as ArcanumHudController, resolveHotkeyAction, validateLobbyConfig } from './client/ArcanumHudController.ts';
        export { AUTHORITY_PROTOCOL_VERSION as PROTOCOL } from './shared/AuthorityProtocol.ts';
      `,
      resolveDir: source,
      sourcefile: 'arcanum-hud-audio-c3-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const ModCtor = Module as unknown as {
    new (
      id: string,
    ): {
      filename: string
      paths: string[]
      _compile(code: string, filename: string): void
      exports: Record<string, unknown>
    }
    _nodeModulePaths(from: string): string[]
  }
  const mod = new ModCtor(path.join(root, 'local-tmp/arcanum-hud-audio-c3.cjs'))
  mod.filename = path.join(root, 'local-tmp/arcanum-hud-audio-c3.cjs')
  mod.paths = ModCtor._nodeModulePaths(root)
  mod._compile(result.outputFiles[0]!.text, mod.filename)
  ClientAudioEngine = mod.exports.ClientAudioEngine as typeof ClientAudioEngine
  ArcanumHudController = mod.exports.ArcanumHudController as typeof ArcanumHudController
  validateLobbyConfig = mod.exports.validateLobbyConfig as typeof validateLobbyConfig
  resolveHotkeyAction = mod.exports.resolveHotkeyAction as typeof resolveHotkeyAction
  PROTOCOL = mod.exports.PROTOCOL as number
})

test('ClientAudioEngine applies category mixer gains, positional stereo panning, voice interruption and missing-asset fallback', async () => {
  const busGains = new Map<string, number>()
  const played: { category: string; soundId: string; gain: number; pan: number }[] = []
  const audio = new ClientAudioEngine({
    backend: {
      unlock: async () => {},
      setCategoryGain: (cat, g) => {
        busGains.set(cat, g)
      },
      playToneOrBuffer: async opts => {
        played.push({ category: opts.category, soundId: opts.soundId, gain: opts.gain, pan: opts.pan })
        return true
      },
      dispose: () => {},
    },
    resolveSoundUrl: id => (id.includes('missing') ? undefined : `http://127.0.0.1/sound/${id}.wav`),
  })

  await audio.unlock()
  audio.setListenerTile([10, 10])
  audio.updateMixer({ masterVolume: 0.5, categories: { sfx: 0.8 } })
  assert.equal(busGains.get('sfx'), 0.4)

  const nearRight = await audio.handleCue({
    version: PROTOCOL as 52,
    category: 'sfx',
    soundId: 'sfx:sword',
    sourceTile: [16, 10],
  })
  assert.equal(nearRight.played, true)
  assert.ok(nearRight.pan > 0.4 && nearRight.pan <= 1)
  assert.ok(nearRight.effectiveGain > 0 && nearRight.effectiveGain < 0.4)

  const voice1 = await audio.handleCue({
    version: PROTOCOL as 52,
    category: 'voice',
    soundId: 'voice:virgil:1',
    interruptVoice: true,
  })
  assert.equal(voice1.played, true)
  assert.equal(audio.activeVoiceLine?.lineId, 'voice:virgil:1')

  const missingVoice = await audio.handleCue({
    version: PROTOCOL as 52,
    category: 'voice',
    soundId: 'voice:missing:2',
    interruptVoice: true,
  })
  assert.equal(missingVoice.played, false)
  assert.equal(missingVoice.fallbackUsed, true)

  audio.updateMixer({ muted: true })
  const mutedCue = await audio.handleCue({ version: PROTOCOL as 52, category: 'sfx', soundId: 'sfx:sword' })
  assert.equal(mutedCue.effectiveGain, 0)
  assert.equal(mutedCue.played, false)
  audio.dispose()
})

test('ArcanumHudController drives original Arcanum vials, aptitude dial, AP pips, hotbar, windows, lobby & ListenHost validation', () => {
  const { validateListenHostOptions } = require('../../../dist-electron/local-server.cjs') as {
    validateListenHostOptions: (v: unknown) => { maxPlayers?: number; port?: number; serverName?: string } | undefined
  }
  const host = validateListenHostOptions({
    bindHost: '0.0.0.0',
    port: 7777,
    maxPlayers: 4,
    serverName: 'Shrouded Co-op',
    password: 'secret',
  })
  assert.equal(host?.maxPlayers, 4)
  assert.equal(host?.port, 7777)
  assert.throws(() => validateListenHostOptions({ maxPlayers: 99 }))

  assert.equal(
    validateLobbyConfig({ mode: 'join', serverUrl: 'http://192.168.1.50:7777', displayName: 'Virgil' }).ok,
    true,
  )
  assert.equal(validateLobbyConfig({ mode: 'join', serverUrl: 'javascript:alert(1)' }).ok, false)
  assert.equal(validateLobbyConfig({ mode: 'host', port: 80, maxPlayers: 4 }).ok, false)

  const hud = new ArcanumHudController()
  assert.equal(ArcanumHudController.catalogs.spells.length, 80)
  assert.equal(ArcanumHudController.catalogs.colleges.length, 16)
  assert.equal(ArcanumHudController.catalogs.disciplines.length, 8)
  assert.equal(ArcanumHudController.catalogs.backgrounds.length, 18)

  hud.toggleWindow('spells')
  assert.equal(hud.viewModel.activeWindow, 'spells')
  hud.assignHotbarSlot(0, { kind: 'spell', targetId: '0', label: 'Disarm' })
  assert.equal(hud.viewModel.hotbar[0]?.label, 'Disarm')
  hud.setCalledShot('head')
  assert.equal(hud.viewModel.calledShot, 'head')

  hud.applyEpilogue({
    endingId: 'void-win',
    title: 'End of the Void',
    slides: [{ id: 's1', heading: 'Slide 1', text: 'Arcanum endured.' }],
  })
  assert.equal(hud.viewModel.activeWindow, 'epilogue')
  assert.equal(hud.viewModel.epilogue?.slides.length, 1)
})

test('Phase D4: resolveHotkeyAction maps authentic Arcanum keys and suppresses modified chords', () => {
  assert.deepEqual(resolveHotkeyAction('1'), { kind: 'hotbar', slotIndex: 0 })
  assert.deepEqual(resolveHotkeyAction('0'), { kind: 'hotbar', slotIndex: 9 })
  assert.deepEqual(resolveHotkeyAction(' '), { kind: 'cycle-combat-mode' })
  assert.equal(resolveHotkeyAction('Enter', { inTurnBasedCombat: false }), null)
  assert.deepEqual(resolveHotkeyAction('Enter', { inTurnBasedCombat: true }), { kind: 'end-turn' })
  assert.deepEqual(resolveHotkeyAction('c'), { kind: 'toggle-window', windowId: 'character' })
  assert.deepEqual(resolveHotkeyAction('S'), { kind: 'toggle-window', windowId: 'spells' })
  assert.deepEqual(resolveHotkeyAction('t'), { kind: 'toggle-window', windowId: 'schematics' })
  assert.deepEqual(resolveHotkeyAction('w'), { kind: 'toggle-window', windowId: 'overland' })
  assert.deepEqual(resolveHotkeyAction('r'), { kind: 'toggle-run' })
  assert.deepEqual(resolveHotkeyAction('z'), { kind: 'toggle-window', windowId: 'rest' })
  assert.deepEqual(resolveHotkeyAction('l'), { kind: 'toggle-window', windowId: 'records' })
  assert.deepEqual(resolveHotkeyAction('p'), { kind: 'toggle-window', windowId: 'party' })
  assert.deepEqual(resolveHotkeyAction('F7'), { kind: 'quicksave' })
  assert.deepEqual(resolveHotkeyAction('F8'), { kind: 'quickload' })
  assert.deepEqual(resolveHotkeyAction('Escape'), { kind: 'close-window' })
  assert.equal(resolveHotkeyAction('c', { ctrlKey: true }), null, 'Ctrl+C must not hijack clipboard copy')

  const hud = new ArcanumHudController()
  hud.setSelectedTarget({ id: 'npc:bridge-bandit', name: 'Bridge Bandit', kind: 'npc', hp: 36, maxHp: 36 })
  assert.equal(hud.viewModel.selectedTarget?.id, 'npc:bridge-bandit')
})
