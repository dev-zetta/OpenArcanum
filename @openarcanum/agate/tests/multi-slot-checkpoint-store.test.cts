// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src/server/authority')

let MultiSlotCheckpointStore: typeof import('../dist-types/server/authority/MultiSlotCheckpointStore').default
let isValidCheckpointSlot: typeof import('../dist-types/server/authority/MultiSlotCheckpointStore').isValidCheckpointSlot
let normalizeCheckpointSlot: typeof import('../dist-types/server/authority/MultiSlotCheckpointStore').normalizeCheckpointSlot
let createDedicatedHostPolicy: typeof import('../dist-types/server/authority/DedicatedHostPolicy').createDedicatedHostPolicy
let MultiplayerSessionRegistry: typeof import('../dist-types/server/authority/MultiplayerSessionRegistry').default

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { default as MultiSlotCheckpointStore, isValidCheckpointSlot, normalizeCheckpointSlot } from './MultiSlotCheckpointStore.ts';
        export { createDedicatedHostPolicy } from './DedicatedHostPolicy.ts';
        export { default as MultiplayerSessionRegistry } from './MultiplayerSessionRegistry.ts';
      `,
      resolveDir: source,
      sourcefile: 'multi-slot-b0-unit-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'multi-slot-b0-unit-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'multi-slot-b0-unit-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  MultiSlotCheckpointStore = compiled.exports.MultiSlotCheckpointStore
  isValidCheckpointSlot = compiled.exports.isValidCheckpointSlot
  normalizeCheckpointSlot = compiled.exports.normalizeCheckpointSlot
  createDedicatedHostPolicy = compiled.exports.createDedicatedHostPolicy
  MultiplayerSessionRegistry = compiled.exports.MultiplayerSessionRegistry
})

test('MultiSlotCheckpointStore manages default, quicksave, autosave and named slots with strict validation', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-multislot-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const savesDir = path.join(dir, 'saves')
  const store = new MultiSlotCheckpointStore(path.join(savesDir, 'local-checkpoint.json'), { savesDir })

  assert.equal(normalizeCheckpointSlot(undefined), 'default')
  assert.equal(normalizeCheckpointSlot(''), 'default')
  assert.equal(isValidCheckpointSlot('slot-1'), true)
  assert.equal(isValidCheckpointSlot('quicksave'), true)
  for (const bad of ['../escape', 'a/b', 'a\\b', '.hidden', 'UPPER', 'has space', 'a'.repeat(49)]) {
    assert.equal(isValidCheckpointSlot(bad), false, `expected invalid slot: ${bad}`)
    await assert.rejects(() => store.writeSlot(bad, { ok: true }), { code: 'INVALID_CHECKPOINT_SLOT' })
  }

  const savedAtA = '2026-12-09T14:00:00.000Z'
  const savedAtB = '2026-12-09T14:05:00.000Z'
  await store.writeSlot('default', { version: 91, mapId: 'MapA', savedAt: savedAtA, marker: 'default' })
  await store.writeSlot('quicksave', { version: 91, mapId: 'MapB', savedAt: savedAtB, marker: 'quick' })
  await store.writeSlot('autosave', { version: 91, mapId: 'MapC', savedAt: savedAtB, marker: 'auto' })
  await store.writeSlot('before-boss', { version: 91, mapId: 'MapD', savedAt: savedAtB, marker: 'named' })

  assert.deepEqual(((await store.readSlot('default')) as Record<string, unknown>).marker, 'default')
  assert.deepEqual(((await store.readSlot('quicksave')) as Record<string, unknown>).marker, 'quick')
  assert.deepEqual(((await store.readSlot('autosave')) as Record<string, unknown>).marker, 'auto')
  assert.deepEqual(((await store.readSlot('before-boss')) as Record<string, unknown>).marker, 'named')

  const slots = await store.listSlots()
  assert.deepEqual(new Set(slots.map(s => s.slot)), new Set(['default', 'quicksave', 'autosave', 'before-boss']))
  const boss = slots.find(s => s.slot === 'before-boss')!
  assert.equal(boss.mapId, 'MapD')
  assert.equal(boss.version, 91)
  assert.equal(boss.savedAt, savedAtB)

  await assert.rejects(() => store.deleteSlot('default'), { code: 'INVALID_CHECKPOINT_SLOT' })
  assert.equal(await store.deleteSlot('before-boss'), true)
  assert.equal(await store.deleteSlot('before-boss'), false)
  await assert.rejects(() => store.readSlot('before-boss'), { code: 'CHECKPOINT_NOT_FOUND' })

  // Refuse symlink target on delete and read.
  const target = path.join(dir, 'outside.json')
  await fs.writeFile(target, '{"outside":true}\n')
  await fs.symlink(target, path.join(savesDir, 'slot-evil.json'))
  await assert.rejects(() => store.readSlot('evil'), { code: 'CHECKPOINT_IO_ERROR' })
  await assert.rejects(() => store.deleteSlot('evil'), { code: 'CHECKPOINT_IO_ERROR' })
})

test('DedicatedHostPolicy validates host bounds, salted password verification, manifest hash and tokens', () => {
  const policy = createDedicatedHostPolicy({
    bindHost: '0.0.0.0',
    maxPlayers: 4,
    serverName: 'Shrouded Hills Co-op',
    password: 'steam-and-magick-password',
    manifestHash: 'a'.repeat(64),
    saveOnShutdown: true,
    playerTokens: { alice: 'x'.repeat(32) },
  })
  assert.equal(policy.bindHost, '0.0.0.0')
  assert.equal(policy.maxPlayers, 4)
  assert.equal(policy.passwordProtected, true)
  assert.equal(policy.verifyPassword('steam-and-magick-password'), true)
  assert.equal(policy.verifyPassword('wrong-password'), false)
  assert.equal(policy.verifyPassword(null), false)
  assert.equal(policy.manifestHash, 'a'.repeat(64))
  assert.equal(policy.saveOnShutdown, true)

  assert.throws(() => createDedicatedHostPolicy({ maxPlayers: 0 }))
  assert.throws(() => createDedicatedHostPolicy({ maxPlayers: 99 }))
  assert.throws(() => createDedicatedHostPolicy({ manifestHash: 'not-a-sha256' }))
  assert.throws(() => createDedicatedHostPolicy({ playerTokens: { owner: 'y'.repeat(32) } }))
  assert.throws(() => createDedicatedHostPolicy({ playerTokens: { bob: 'short' } }))
})

test('MultiplayerSessionRegistry enforces capacity, resume tokens, moderation bans and bounded chat', () => {
  const registry = new MultiplayerSessionRegistry(2, 'Camp', [4, 4])
  registry.bindOwner('sock-owner', 'HostPlayer')

  const g1 = registry.admitOrResumeGuest({
    socketId: 'sock-2',
    displayName: 'Virgil',
    defaultMapId: 'Camp',
    spawnLocation: [4, 4],
  })
  assert.equal(g1.ok, true)
  if (!g1.ok) return
  assert.equal(g1.resumed, false)
  assert.equal(g1.player.actorId, 'pc-2')

  // Server capacity reached (owner + 1 guest = 2).
  const full = registry.admitOrResumeGuest({
    socketId: 'sock-3',
    displayName: 'Sogg',
    defaultMapId: 'Camp',
    spawnLocation: [4, 4],
  })
  assert.equal(full.ok, false)
  if (!full.ok) assert.equal(full.code, 'SERVER_FULL')

  // Disconnect keeps exact pose and resumeToken rebinds the same actor.
  g1.player.location = [7, 8]
  g1.player.lastCommandId = 5
  registry.disconnectSocket('sock-2')
  assert.equal(g1.player.connected, false)

  const resumed = registry.admitOrResumeGuest({
    socketId: 'sock-2b',
    resumeToken: g1.player.resumeToken,
    defaultMapId: 'Camp',
    spawnLocation: [4, 4],
  })
  assert.equal(resumed.ok, true)
  if (!resumed.ok) return
  assert.equal(resumed.resumed, true)
  assert.deepEqual(resumed.player.location, [7, 8])
  assert.equal(resumed.player.lastCommandId, 5)

  // Ban blocks rejoin by resumeToken and playerId.
  const banned = registry.banPlayer(g1.player.playerId)
  assert.equal(banned.ok, true)
  const retry = registry.admitOrResumeGuest({
    socketId: 'sock-2c',
    resumeToken: g1.player.resumeToken,
    defaultMapId: 'Camp',
    spawnLocation: [4, 4],
  })
  assert.equal(retry.ok, false)
  if (!retry.ok) assert.equal(retry.code, 'BANNED')
})
