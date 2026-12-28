// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src')
const workshopData = path.join(root, 'examples/inventory-workshop/data')
const { MAP_ID } = require('../../../examples/inventory-workshop/generate.cts')

let PROTOCOL: number
let createAuthorityServer: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { AUTHORITY_PROTOCOL_VERSION as PROTOCOL } from './shared/AuthorityProtocol';
        export { createAuthorityServer } from './server/authority/AuthorityServer.ts';
      `,
      resolveDir: source,
      sourcefile: 'multiplayer-authority-c1-c2-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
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
  const mod = new ModCtor(path.join(root, 'local-tmp/multiplayer-authority-c1-c2.cjs'))
  mod.filename = path.join(root, 'local-tmp/multiplayer-authority-c1-c2.cjs')
  mod.paths = ModCtor._nodeModulePaths(root)
  mod._compile(result.outputFiles[0]!.text, mod.filename)
  PROTOCOL = mod.exports.PROTOCOL as number
  createAuthorityServer = mod.exports.createAuthorityServer as typeof createAuthorityServer
})

async function emitAck<T = Record<string, unknown>>(
  socket: ReturnType<typeof io>,
  event: string,
  payload: Record<string, unknown>,
): Promise<T> {
  return await new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out on ${event}`)), 5000)
    socket.emit(event, payload, (reply: T) => {
      clearTimeout(timer)
      resolve(reply)
    })
  })
}

test('Live C2 AuthorityServer wires B2-B6 across owner, guest, observer, audio cues, epilogue, and multi-slot checkpoints', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-c2-'))
  const dataPath = path.join(dir, 'data')
  const savesDir = path.join(dir, 'saves')
  await fs.cp(workshopData, dataPath, { recursive: true })

  const server = createAuthorityServer({
    dataPath,
    mapId: MAP_ID,
    savesDir,
    dedicated: { maxPlayers: 4, serverName: 'C2 Live Co-op' },
  })
  const sockets: ReturnType<typeof io>[] = []
  try {
    const ready = await server.start()
    const connect = async (auth: Record<string, unknown>) => {
      const socket = io(ready.url, { transports: ['websocket'], reconnection: false, auth })
      sockets.push(socket)
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', () => resolve())
        socket.once('connect_error', err => reject(err))
      })
      return socket
    }

    const owner = await connect({ version: PROTOCOL, token: ready.ownerToken, displayName: 'LivingOne' })
    const guest = await connect({ version: PROTOCOL, role: 'player', displayName: 'VirgilCoop' })
    const observer = await connect({ version: PROTOCOL, token: ready.observerToken })

    const audioEvents: Record<string, unknown>[] = []
    const endingEvents: Record<string, unknown>[] = []
    owner.on('authority:audio', (cue: Record<string, unknown>) => audioEvents.push(cue))
    guest.on('authority:ending', (ev: Record<string, unknown>) => endingEvents.push(ev))

    const oJoin = await emitAck<{ ok: boolean; actorId: string }>(owner, 'authority:join', { version: PROTOCOL })
    const gJoin = await emitAck<{ ok: boolean; actorId: string }>(guest, 'authority:join', { version: PROTOCOL })
    await emitAck(observer, 'authority:join', { version: PROTOCOL })
    let oId = 1
    let gId = 1
    const sendOwner = <T extends unknown = Record<string, unknown>>(
      type: string,
      extra: Record<string, unknown> = {},
    ) =>
      emitAck<T>(owner, 'authority:command', { version: PROTOCOL, id: oId++, actorId: oJoin.actorId, type, ...extra })
    const sendGuest = <T extends unknown = Record<string, unknown>>(
      type: string,
      extra: Record<string, unknown> = {},
    ) =>
      emitAck<T>(guest, 'authority:command', { version: PROTOCOL, id: gId++, actorId: gJoin.actorId, type, ...extra })

    // B2: Background + Starting shop + Training + Auto-level + Fate
    const bgRes = await sendOwner<{ ok: boolean; result: { gold: number } }>('apply-background', {
      backgroundId: 'child-of-a-hero',
      race: 'human',
      gender: 'male',
    })
    assert.equal(bgRes.ok, true)
    const shopRes = await sendOwner<{ ok: boolean; result: { purchasedCount: number } }>('starting-shop', {
      itemIds: ['start:rusty-dagger', 'start:healing-salve'],
    })
    assert.equal(shopRes.ok, true)
    assert.equal(shopRes.result.purchasedCount, 2)

    const trainRes = await sendOwner<{ ok: boolean; result: { tier: string } }>('train-skill', {
      skillId: 'melee',
      targetTier: 'apprentice',
      grantMinRanks: true,
    })
    assert.equal(trainRes.ok, true)
    assert.equal(trainRes.result.tier, 'apprentice')

    const autoRes = await sendGuest<{ ok: boolean; result: { spent: number } }>('auto-level', {
      schemeId: 'melee-dodge',
    })
    assert.equal(autoRes.ok, true)
    assert.ok(autoRes.result.spent > 0)

    const fateRes = await sendOwner<{ ok: boolean; result: { fatePoints: number } }>('fate-queue', {
      grantDeedId: 'bridge-bandits',
      action: 'critical-hit',
    })
    assert.equal(fateRes.ok, true)
    assert.equal(fateRes.result.fatePoints, 0)

    // B3: Turn-Based combat + Initiative Order + Called Shot + Proximity XP + Ranged
    assert.equal((await sendOwner<{ ok: boolean }>('set-combat-mode', { mode: 'turn-based' })).ok, true)
    const encRes = await sendOwner<{ ok: boolean; result: { snapshot: { combat: { activeActorId: string } } } }>(
      'start-encounter',
      { mode: 'turn-based', enemyIds: ['orc-1'] },
    )
    assert.equal(encRes.ok, true)
    // Guest has higher Dexterity from melee-dodge auto-level, so Guest wins Turn-Based initiative!
    assert.equal(encRes.result.snapshot.combat.activeActorId, gJoin.actorId)
    // Out-of-turn action by owner is rejected cleanly
    const outOfTurn = await sendOwner<{ ok: boolean; code: string }>('called-shot', {
      targetId: 'orc-1',
      zone: 'head',
      roll: 80,
    })
    assert.equal(outOfTurn.ok, false)
    assert.equal(outOfTurn.code, 'NOT_YOUR_TURN')
    // Guest acts and ends turn -> Owner becomes active
    const rangedRes = await sendGuest<{ ok: boolean }>('ranged-attack', {
      weaponKind: 'bow',
      distanceTiles: 5,
      ammoAvailable: 10,
    })
    assert.equal(rangedRes.ok, true)
    assert.equal((await sendGuest<{ ok: boolean }>('end-turn')).ok, true)

    const csRes = await sendOwner<{ ok: boolean; result: { damage: number } }>('called-shot', {
      targetId: 'orc-1',
      zone: 'head',
      roll: 80,
    })
    assert.equal(csRes.ok, true)
    assert.ok(csRes.result.damage >= 16)
    assert.equal((await sendOwner<{ ok: boolean }>('end-turn')).ok, true)

    // B4: Magick 16-college spell learn & cast + Tech crafting
    const learnRes = await sendOwner<{ ok: boolean; result: { spellName: string } }>('learn-spell', { spellId: 0 })
    assert.equal(learnRes.ok, true)
    const castRes = await sendOwner<{ ok: boolean }>('cast-spell', { spellId: 0, roll: 5 })
    assert.equal(castRes.ok, true)

    const techLearn = await sendGuest<{ ok: boolean }>('learn-tech-degree', { discipline: 'herbology' })
    assert.equal(techLearn.ok, false)

    const craftRes = await sendOwner<{ ok: boolean; result: { outputItemId: string } }>('craft-beta-schematic', {
      schematicId: 'found:pyrotechnic-axe',
      learnFoundFirst: true,
      manualBonus: 60,
      grantComponents: ['crafted:feather-weight-axe', 'component:fuel'],
    })
    assert.equal(craftRes.ok, true)
    assert.equal(craftRes.result.outputItemId, 'crafted:pyrotechnic-axe')

    // B5: Merchant services + Gambling + Stealth/Lockpick/Hidden Trap anti-leak + Co-op Rest + Overland
    assert.equal((await sendOwner<{ ok: boolean }>('merchant-service', { service: 'heal' })).ok, true)
    assert.equal((await sendOwner<{ ok: boolean }>('gamble', { wagerGold: 10, roll: 5 })).ok, true)
    const lockRes = await sendOwner<{ ok: boolean; result: { outcome: { unlocked: boolean } } }>('lockpick', {
      targetId: 'workshop-chest',
      roll: 2,
    })
    assert.equal(lockRes.ok, true)
    assert.equal(lockRes.result.outcome.unlocked, true)
    assert.equal((await sendOwner<{ ok: boolean }>('toggle-prowl', { enabled: true, roll: 5 })).ok, true)

    // Anti-leak: owner spots trap-mech-1; guest still sees 0 traps!
    const spotRes = await sendOwner<{ ok: boolean; result: { spottedNow: string[] } }>('spot-traps', {
      trapId: 'trap-mech-1',
      roll: 1,
    })
    assert.equal(spotRes.ok, true)
    assert.deepEqual(spotRes.result.spottedNow, ['trap-mech-1'])

    const ownerSnap = await sendOwner<{ ok: boolean; result: { snapshot: { visibleTraps: { id: string }[] } } }>(
      'beta-state',
    )
    const guestSnap = await sendGuest<{ ok: boolean; result: { snapshot: { visibleTraps: { id: string }[] } } }>(
      'beta-state',
    )
    assert.equal(ownerSnap.result.snapshot.visibleTraps.length, 1)
    assert.equal(guestSnap.result.snapshot.visibleTraps.length, 0)

    // Co-op rest requires BOTH owner and guest ready!
    const rest1 = await sendOwner<{ ok: boolean; result: { executed: boolean; proposalId: string } }>('rest', {
      kind: '1-hour',
    })
    assert.equal(rest1.ok, true)
    assert.equal(rest1.result.executed, false)
    const rest2 = await sendGuest<{ ok: boolean; result: { executed: boolean; hoursAdvanced: number } }>('rest-ready', {
      proposalId: rest1.result.proposalId,
    })
    assert.equal(rest2.ok, true)
    assert.equal(rest2.result.executed, true)
    assert.equal(rest2.result.hoursAdvanced, 1)

    // Overland travel to Tarant
    const travelRes = await sendOwner<{ ok: boolean; result: { destinationId: string } }>('overland-travel', {
      destinationId: 'loc:tarant',
      discoverFirst: true,
    })
    assert.equal(travelRes.ok, true)
    assert.equal(travelRes.result.destinationId, 'loc:tarant')

    // B6: Co-op dialogue lock + party vote + shared once-only quest + campaign ending broadcast
    assert.equal((await sendOwner<{ ok: boolean }>('coop-dialogue-open', { npcId: 'npc-virgil' })).ok, true)
    // Guest cannot hijack locked NPC dialogue
    const hijack = await sendGuest<{ ok: boolean }>('coop-dialogue-open', { npcId: 'npc-virgil' })
    assert.equal(hijack.ok, false)
    const v1 = await sendOwner<{ ok: boolean; result: { resolved: boolean } }>('coop-dialogue-vote', {
      npcId: 'npc-virgil',
      choiceId: 'help-town',
      options: ['help-town', 'rob-bank'],
    })
    assert.equal(v1.ok, true)
    assert.equal(v1.result.resolved, false)
    const v2 = await sendGuest<{ ok: boolean; result: { resolved: boolean; winningChoice: string } }>(
      'coop-dialogue-vote',
      { npcId: 'npc-virgil', choiceId: 'help-town' },
    )
    assert.equal(v2.ok, true)
    assert.equal(v2.result.resolved, true)
    assert.equal(v2.result.winningChoice, 'help-town')
    assert.equal((await sendOwner<{ ok: boolean }>('coop-dialogue-close', { npcId: 'npc-virgil' })).ok, true)

    const q1 = await sendOwner<{ ok: boolean; result: { awardedXpNow: number } }>('update-shared-quest', {
      questId: 'q-bridge',
      title: 'Shrouded Hills Bridge',
      status: 'completed',
      rewardXp: 500,
    })
    assert.equal(q1.ok, true)
    assert.equal(q1.result.awardedXpNow, 500)
    // Repeating completion grants 0 XP (once-only reward!)
    const q2 = await sendGuest<{ ok: boolean; result: { awardedXpNow: number } }>('update-shared-quest', {
      questId: 'q-bridge',
      title: 'Shrouded Hills Bridge',
      status: 'completed',
      rewardXp: 500,
    })
    assert.equal(q2.ok, true)
    assert.equal(q2.result.awardedXpNow, 0)

    const endRes = await sendOwner<{ ok: boolean }>('trigger-ending', {
      endingId: 'void-victory',
      title: 'Kerghan Defeated',
    })
    assert.equal(endRes.ok, true)
    await new Promise(resolve => setTimeout(resolve, 40))
    assert.ok(audioEvents.length >= 5, 'Expected authority:audio cues broadcast')
    assert.equal(endingEvents.length, 1, 'Expected authority:ending broadcast to party')

    // Multi-slot save & reload restores full betaGameplay state (Tarant overland, ending, background, quests)
    assert.equal((await sendOwner<{ ok: boolean }>('save', { slot: 'c2-full' })).ok, true)
    assert.equal((await sendOwner<{ ok: boolean }>('load', { slot: 'c2-full' })).ok, true)
    const postLoad = await sendOwner<{
      ok: boolean
      result: {
        snapshot: {
          overland: { currentLocationId: string }
          epilogue: { endingId: string } | null
          actor: { backgroundId: string }
        }
      }
    }>('beta-state')
    assert.equal(postLoad.result.snapshot.overland.currentLocationId, 'loc:tarant')
    assert.equal(postLoad.result.snapshot.epilogue?.endingId, 'void-victory')
    assert.equal(postLoad.result.snapshot.actor.backgroundId, 'child-of-a-hero')
  } finally {
    for (const s of sockets) s.disconnect()
    await server.stop()
    await fs.rm(dir, { recursive: true, force: true })
  }
})
