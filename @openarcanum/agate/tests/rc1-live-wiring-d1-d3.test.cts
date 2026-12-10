// SPDX-License-Identifier: GPL-3.0-or-later
import type { Socket } from 'socket.io-client'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { io } = require('socket.io-client') as typeof import('socket.io-client')

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src')
const workshopData = path.join(root, 'examples/inventory-workshop/data')
const { MAP_ID } = require('../../../examples/inventory-workshop/generate.cts') as { MAP_ID: string }

let PROTOCOL: number
let createAuthorityServer: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let AuthorityClientCtor: typeof import('../dist-types/client/network/AuthorityClient').default

before(async () => {
  const { build } = await import('esbuild')
  const compileBundle = async (contents: string, tag: string) => {
    const result = await build({
      absWorkingDir: root,
      stdin: { contents, resolveDir: source, loader: 'ts' },
      bundle: true,
      write: false,
      format: 'cjs',
      platform: 'node',
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
      target: 'node24',
    })
    const mod = new Module(`${__filename}.${tag}`, module) as NodeModule & { _compile(code: string, filename: string): void }
    mod.filename = `${__filename}.${tag}`
    mod.paths = (Module as unknown as { _nodeModulePaths(from: string): string[] })._nodeModulePaths(root)
    mod._compile(result.outputFiles[0]!.text, mod.filename)
    return mod.exports
  }
  const serverMod = await compileBundle(`
    export { AUTHORITY_PROTOCOL_VERSION as PROTOCOL } from './shared/AuthorityProtocol';
    export { createAuthorityServer } from './server/authority/AuthorityServer.ts';
  `, 'server')
  const clientMod = await compileBundle(`
    export { default as AuthorityClient } from './client/network/AuthorityClient.ts';
  `, 'client')
  PROTOCOL = serverMod.PROTOCOL
  createAuthorityServer = serverMod.createAuthorityServer
  AuthorityClientCtor = clientMod.AuthorityClient
})

test('Phase D1: Protocol v52 AuthorityClient + Server live beta-snapshot push, partyActors, anti-leak traps, chat, audio, and endings', async () => {
  assert.equal(PROTOCOL, 52)
  const ownerToken = 'd1-owner-token-0123456789abcdef0123456789'
  const observerToken = 'd1-observer-token-0123456789abcdef012345'
  const server = createAuthorityServer({
    dataPath: workshopData,
    mapId: MAP_ID,
    host: '127.0.0.1',
    port: 0,
    ownerToken,
    observerToken,
    dedicated: {
      bindHost: '127.0.0.1',
      maxPlayers: 4,
      serverName: 'RC1 D1 Live Event Test',
      allowObservers: true,
    },
  })
  const ready = await server.start()

  const ownerPushes: unknown[] = []
  const guestPushes: unknown[] = []
  const guestAudio: unknown[] = []
  const guestEndings: unknown[] = []
  const ownerChats: unknown[] = []

  const ownerClient = new AuthorityClientCtor(
    { protocolVersion: PROTOCOL, url: ready.url, token: ownerToken, displayName: 'Living One' },
    {
      onSnapshot: () => {},
      onError: () => {},
      onBetaSnapshot: e => ownerPushes.push(e),
      onChat: e => ownerChats.push(e),
      socketFactory: io as never,
    },
  )
  const guestClient = new AuthorityClientCtor(
    { protocolVersion: PROTOCOL, url: ready.url, role: 'player', displayName: 'Virgil', remote: true },
    {
      onSnapshot: () => {},
      onError: () => {},
      onBetaSnapshot: e => guestPushes.push(e),
      onAudioCue: c => guestAudio.push(c),
      onEnding: e => guestEndings.push(e),
      socketFactory: io as never,
    },
  )
  const observerClient = new AuthorityClientCtor(
    { protocolVersion: PROTOCOL, url: ready.url, token: observerToken, role: 'observer', remote: true },
    {
      onSnapshot: () => {},
      onError: () => {},
      socketFactory: io as never,
    },
  )

  try {
    const ownerJoin = await ownerClient.start()
    assert.equal(ownerJoin.role, 'owner')
    const guestJoin = await guestClient.start()
    assert.equal(guestJoin.role, 'player')
    const observerJoin = await observerClient.start()
    assert.equal(observerJoin.role, 'observer')

    await new Promise(resolve => setTimeout(resolve, 60))

    // Owner spots traps -> per-recipient beta-snapshot push reveals traps to owner ONLY, never leaks to guest
    const spotReply = await ownerClient.command(ownerJoin.actorId, 'spot-traps', {}) as unknown as {
      ok: boolean
      result: { snapshot: { visibleTraps: unknown[]; partyActors: { actorId: string; displayName: string }[] } }
    }
    assert.equal(spotReply.ok, true)
    assert.equal(spotReply.result.snapshot.partyActors.length, 2)
    assert.ok(spotReply.result.snapshot.partyActors.some(p => p.actorId === guestJoin.actorId && p.displayName === 'Virgil'))

    await new Promise(resolve => setTimeout(resolve, 60))
    const latestOwnerPush = ownerPushes.at(-1) as { version: number; actorId: string; snapshot: { visibleTraps: unknown[]; partyActors: unknown[] } } | undefined
    const latestGuestPush = guestPushes.at(-1) as { version: number; actorId: string; snapshot: { visibleTraps: unknown[]; partyActors: unknown[] } } | undefined
    assert.ok(latestOwnerPush, 'Owner AuthorityClient should receive authority:beta-snapshot')
    assert.ok(latestGuestPush, 'Guest AuthorityClient should receive authority:beta-snapshot')
    assert.equal(latestOwnerPush.version, PROTOCOL)
    assert.equal(latestGuestPush.actorId, guestJoin.actorId)
    assert.equal(latestGuestPush.snapshot.visibleTraps.length, 0, 'Hidden traps must not leak to guest')
    assert.equal(latestGuestPush.snapshot.partyActors.length, 2)

    // Guest sends party chat -> owner AuthorityClient receives authority:chat
    await guestClient.command(guestJoin.actorId, 'chat', { channel: 'party', text: 'Ready for Shrouded Hills!' })
    await new Promise(resolve => setTimeout(resolve, 60))
    assert.ok(ownerChats.some(c => ((c as { message?: { text?: string } }).message?.text) === 'Ready for Shrouded Hills!'))

    // Owner triggers campaign ending -> guest AuthorityClient receives authority:ending + authority:audio
    await ownerClient.command(ownerJoin.actorId, 'trigger-ending', {
      endingId: 'rc1-d1-test',
      title: 'Dawn of Arcanum',
      slides: ['Peace returned to Tarant.'],
    })
    await new Promise(resolve => setTimeout(resolve, 60))
    assert.ok(guestEndings.length >= 1, 'Guest AuthorityClient should receive authority:ending')
    assert.ok(guestAudio.some(c => (c as { soundId?: string }).soundId === 'music:epilogue'), 'Guest AuthorityClient should receive authority:audio')

    const guestSocket: Socket | undefined = guestClient.socket as unknown as Socket | undefined
    assert.ok(guestSocket)
  } finally {
    ownerClient.close()
    guestClient.close()
    observerClient.close()
    await server.stop()
  }
})

test('Phase D2: AuthorityServer mounts read-only retailDir on startup and closes cleanly on stop', async () => {
  const retailDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openarcanum-d2-retail-'))
  try {
    fs.mkdirSync(path.join(retailDir, 'data', 'maps', 'arcanum1-024-fixed'), { recursive: true })
    fs.mkdirSync(path.join(retailDir, 'data', 'scr'), { recursive: true })
    fs.writeFileSync(path.join(retailDir, 'data', 'maps', 'arcanum1-024-fixed', 'map.prp'), Buffer.alloc(16))
    fs.writeFileSync(path.join(retailDir, 'data', 'maps', 'arcanum1-024-fixed', '100.sec'), Buffer.alloc(16))
    fs.writeFileSync(path.join(retailDir, 'data', 'scr', '00001.scr'), Buffer.alloc(16))

    const server = createAuthorityServer({
      dataPath: workshopData,
      retailDir,
      mapId: MAP_ID,
      host: '127.0.0.1',
      port: 0,
    })
    try {
      await server.start()
      assert.equal(server.retailStreaming.mounted, true)
      assert.equal(server.retailStreaming.mapsIndexed, 1)
      assert.equal(server.retailStreaming.sectorsIndexed, 1)
      assert.ok(server.retailStreaming.indexedResources >= 3)
      assert.ok(server.retailVfs?.has('scr/00001.scr'))
    } finally {
      await server.stop()
    }
    assert.equal(server.retailVfs, null, 'retailVfs must be closed and cleared on server.stop()')
  } finally {
    fs.rmSync(retailDir, { recursive: true, force: true })
  }
})

test('Phase D3: Live arbitrary-NPC combat/corpse-loot, fast-travel, Overland encounter, and run-retail-script over Protocol v52', async () => {
  const ownerToken = 'd3-owner-token-0123456789abcdef0123456789'
  const observerToken = 'd3-observer-token-0123456789abcdef012345'
  const realRetailDir = '/home/gmax/dev/Arcanum/Arcanum'
  const hasRealRetail = fs.existsSync(path.join(realRetailDir, 'arcanum1.dat'))
  const server = createAuthorityServer({
    dataPath: workshopData,
    ...(hasRealRetail ? { retailDir: realRetailDir } : {}),
    mapId: MAP_ID,
    host: '127.0.0.1',
    port: 0,
    ownerToken,
    observerToken,
    dedicated: { bindHost: '127.0.0.1', maxPlayers: 4, serverName: 'RC1 D3 Living World Test' },
  })
  const ready = await server.start()
  const owner = new AuthorityClientCtor(
    { protocolVersion: PROTOCOL, url: ready.url, token: ownerToken, displayName: 'Living One' },
    { onSnapshot: () => {}, onError: () => {}, socketFactory: io as never },
  )
  const guest = new AuthorityClientCtor(
    { protocolVersion: PROTOCOL, url: ready.url, role: 'player', displayName: 'Virgil', remote: true },
    { onSnapshot: () => {}, onError: () => {}, socketFactory: io as never },
  )
  try {
    const oJoin = await owner.start()
    const gJoin = await guest.start()

    // 1. Arbitrary-NPC attack kills Bridge Bandit (36 HP) and splits proximity XP
    const killAck = await owner.command(oJoin.actorId, 'npc-attack', { targetNpcId: 'npc:bridge-bandit', damage: 50 }) as unknown as {
      ok: boolean
      result: { killedNow: boolean; xpAwards: Record<string, number>; snapshot: { worldNpcs: { id: string; alive: boolean; lootableCorpseId: string | null }[] } }
    }
    assert.equal(killAck.ok, true)
    assert.equal(killAck.result.killedNow, true)
    assert.ok((killAck.result.xpAwards[oJoin.actorId] ?? 0) > 0)
    assert.ok((killAck.result.xpAwards[gJoin.actorId] ?? 0) > 0)
    const banditSnap = killAck.result.snapshot.worldNpcs.find(n => n.id === 'npc:bridge-bandit')
    assert.equal(banditSnap?.alive, false)
    assert.equal(banditSnap?.lootableCorpseId, 'npc:bridge-bandit')

    // 2. Atomic once-only co-op corpse loot (guest wins bandit-dagger, owner rejected on duplicate)
    const lootWin = await guest.command(gJoin.actorId, 'loot-corpse', { corpseId: 'npc:bridge-bandit', itemId: 'bandit-dagger' }) as unknown as { ok: boolean }
    assert.equal(lootWin.ok, true)
    await assert.rejects(
      () => owner.command(oJoin.actorId, 'loot-corpse', { corpseId: 'npc:bridge-bandit', itemId: 'bandit-dagger' }),
      /already looted|missing|ITEM_UNAVAILABLE/i,
    )

    // 3. Train/Ship fast travel deducts fare and advances clock
    const travelAck = await owner.command(oJoin.actorId, 'fast-travel', { routeId: 'train:tarant-black-root' }) as unknown as {
      ok: boolean
      result: { remainingGold: number; snapshot: { overland: { currentLocationId: string }; fastTravel: { routes: unknown[] } } }
    }
    assert.equal(travelAck.ok, true)
    assert.equal(travelAck.result.snapshot.overland.currentLocationId, 'loc:black-root')
    assert.equal(travelAck.result.snapshot.fastTravel.routes.length, 8)

    // 4. Overland random encounter trigger & resolution
    const encAck = await owner.command(oJoin.actorId, 'overland-travel', { destinationId: 'loc:tarant', discoverFirst: true, triggerEncounter: true }) as unknown as {
      ok: boolean
      result: { activeEncounter: { id: string; enemies: unknown[] } | null }
    }
    assert.equal(encAck.ok, true)
    assert.ok(encAck.result.activeEncounter && encAck.result.activeEncounter.enemies.length > 0)
    const resolveAck = await owner.command(oJoin.actorId, 'resolve-encounter', { action: 'fight' }) as unknown as {
      ok: boolean
      result: { awardedXp: number; snapshot: { fastTravel: { activeEncounter: unknown } } }
    }
    assert.equal(resolveAck.ok, true)
    assert.ok(resolveAck.result.awardedXp > 0)
    assert.equal(resolveAck.result.snapshot.fastTravel.activeEncounter, null)

    // 5. Live run-retail-script (inline opcodes + live retail .scr streaming if host has Arcanum 1.0.7.4)
    const scriptAck = await owner.command(oJoin.actorId, 'run-retail-script', {
      opcodes: [
        { name: 'setStoryState', args: [7] },
        { name: 'adjustGold', args: [125, oJoin.actorId] },
        { name: 'healPoison', args: [oJoin.actorId] },
      ],
    }) as unknown as { ok: boolean; result: { opcodesHandled: number; storyState: number } }
    assert.equal(scriptAck.ok, true)
    assert.equal(scriptAck.result.opcodesHandled, 3)
    assert.equal(scriptAck.result.storyState, 7)

    if (hasRealRetail) {
      const firstScr = server.retailVfs?.list('scr').find(e => e.normalizedPath.endsWith('.scr'))
      assert.ok(firstScr, 'Expected real .scr script inside retail Arcanum mount')
      const realScrAck = await owner.command(oJoin.actorId, 'run-retail-script', { scriptPath: firstScr.normalizedPath }) as unknown as {
        ok: boolean
        result: { rowsExecuted: number; opcodesHandled: number }
      }
      assert.equal(realScrAck.ok, true)
      assert.equal(realScrAck.result.rowsExecuted, realScrAck.result.opcodesHandled)
    }
  } finally {
    owner.close()
    guest.close()
    await server.stop()
  }
})
