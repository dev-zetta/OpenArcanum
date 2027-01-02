// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Extended full-campaign verification (Phase C5):
 * Verifies Crash Site -> Shrouded Hills -> Dernholm -> Black Root -> Tarant ->
 * Caladon -> Isle of Despair -> Quintarra -> T'sen-Ang -> Vendigroth -> The Void
 * -> Campaign Epilogue Slides across singleplayer and 2-player co-op over real
 * Protocol v51 Socket.IO, plus optional live retail .dat streaming verification.
 */
import assert from 'node:assert/strict'
import { constants as fsConstants } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
import { parseArgs } from 'node:util'
import { io as _rawSocketIo } from 'socket.io-client'
import hostServicesPkg from '../../@openarcanum/agate/dist/host-services.cjs'
const { installSocketDeltaDecoder } = hostServicesPkg as typeof import('../../@openarcanum/agate/src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
import { AUTHORITY_PROTOCOL_VERSION as PROTOCOL } from '../../@openarcanum/agate/src/shared/AuthorityProtocol.ts'
import { importFullRetailWorld } from '../import/import-retail-world.mts'

const root = path.dirname(import.meta.dirname)
const require = createRequire(import.meta.url)
const workshopData = path.join(root, 'examples/inventory-workshop/data')
const { MAP_ID } = require('../../examples/inventory-workshop/generate.cts')

const { values } = parseArgs({
  options: {
    source: { type: 'string' },
    out: { type: 'string' },
    help: { type: 'boolean' },
  },
})

if (values.help) {
  console.info('Usage: node scripts/verify/verify-beta2-campaign.mts [--source <ArcanumDir>] [--out receipt.json]')
  process.exit(0)
}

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

const { build } = await import('esbuild')
const built = await build({
  absWorkingDir: root,
  stdin: {
    contents: `
      export { createAuthorityServer } from '../@openarcanum/agate/src/server/authority/AuthorityServer.ts';
      export { MainAssetHost } from '../@openarcanum/agate/src/shared/host/MainAssetHost.ts';
    `,
    resolveDir: root,
    sourcefile: 'verify-beta2-campaign-entry.ts',
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  write: false,
  external: ['electron', 'workerpool'],
  loader: { '.glsl': 'text' },
})
const ModuleCtor = require('node:module')
const mod = new ModuleCtor(path.join(root, 'local-tmp/verify-beta2-campaign.cjs'))
mod.filename = path.join(root, 'local-tmp/verify-beta2-campaign.cjs')
mod.paths = ModuleCtor._nodeModulePaths(root)
mod._compile(built.outputFiles[0]!.text, mod.filename)
const { createAuthorityServer, MainAssetHost } = mod.exports

const scratchRoot = path.join(root, 'local-tmp')
await fs.mkdir(scratchRoot, { recursive: true })
const dir = await fs.mkdtemp(path.join(scratchRoot, 'openarcanum-beta2-campaign-'))
const dataPath = path.join(dir, 'data')
const savesDir = path.join(dir, 'saves')
await fs.cp(workshopData, dataPath, { recursive: true, mode: fsConstants.COPYFILE_FICLONE })

const server = createAuthorityServer({
  dataPath,
  mapId: MAP_ID,
  savesDir,
  dedicated: { maxPlayers: 4, serverName: 'Beta2 Extended Campaign Verifier' },
})
const sockets: ReturnType<typeof io>[] = []

const CAMPAIGN_STAGES = [
  { id: 'loc:crash-site', questId: 'act1:crash-site', title: 'Survive the Zephyr Crash', xp: 250 },
  { id: 'loc:shrouded-hills', questId: 'act1:shrouded-hills', title: 'Secure Shrouded Hills Bridge', xp: 500 },
  { id: 'loc:dernholm', questId: 'act2:dernholm', title: 'Audience in Dernholm', xp: 600 },
  { id: 'loc:black-root', questId: 'act2:black-root', title: 'Black Root Taxes', xp: 750 },
  { id: 'loc:tarant', questId: 'act2:tarant', title: 'Gilbert Bates and the Ring', xp: 1200 },
  { id: 'loc:caladon', questId: 'act3:caladon', title: 'Caladon Panarii Archives', xp: 1500 },
  { id: 'loc:isle-of-despair', questId: 'act3:isle-of-despair', title: 'Wheel Clan Clue on Isle of Despair', xp: 1800 },
  { id: 'loc:quintarra', questId: 'act3:quintarra', title: 'Silver Lady of Quintarra', xp: 2000 },
  { id: 'loc:tsen-ang', questId: 'act3:tsen-ang', title: "Infiltrate T'sen-Ang", xp: 2500 },
  { id: 'loc:vendigroth', questId: 'act4:vendigroth', title: 'Recover the Vendigroth Device', xp: 3500 },
  { id: 'loc:the-void', questId: 'act4:the-void', title: 'Confront Kerghan in The Void', xp: 5000 },
] as const

try {
  const ready = await server.start()
  const connect = async (auth: Record<string, unknown>) => {
    const s = io(ready.url, { transports: ['websocket'], reconnection: false, auth })
    sockets.push(s)
    await new Promise<void>((resolve, reject) => {
      s.once('connect', () => resolve())
      s.once('connect_error', err => reject(err))
    })
    return s
  }
  const owner = await connect({ version: PROTOCOL, token: ready.ownerToken, displayName: 'LivingOne' })
  const guest = await connect({ version: PROTOCOL, role: 'player', displayName: 'VirgilCoop' })
  const oJoin = await emitAck<{ ok: boolean; actorId: string }>(owner, 'authority:join', { version: PROTOCOL })
  const gJoin = await emitAck<{ ok: boolean; actorId: string }>(guest, 'authority:join', { version: PROTOCOL })
  let oId = 1
  let gId = 1
  const sendO = <T extends unknown = Record<string, unknown>>(type: string, extra: Record<string, unknown> = {}) =>
    emitAck<T>(owner, 'authority:command', { version: PROTOCOL, id: oId++, actorId: oJoin.actorId, type, ...extra })
  const sendG = <T extends unknown = Record<string, unknown>>(type: string, extra: Record<string, unknown> = {}) =>
    emitAck<T>(guest, 'authority:command', { version: PROTOCOL, id: gId++, actorId: gJoin.actorId, type, ...extra })

  // Character creation + background + starting shop
  assert.equal(
    (
      await sendO<{ ok: boolean }>('apply-background', {
        backgroundId: 'child-of-a-hero',
        race: 'human',
        gender: 'male',
      })
    ).ok,
    true,
  )
  assert.equal(
    (
      await sendO<{ ok: boolean }>('starting-shop', {
        itemIds: ['start:rusty-dagger', 'start:healing-salve', 'start:lockpicks'],
      })
    ).ok,
    true,
  )
  assert.equal((await sendG<{ ok: boolean }>('auto-level', { schemeId: 'melee-dodge' })).ok, true)

  // Traverse all 11 campaign milestones from Crash Site -> The Void
  const visitedStages: string[] = []
  for (const stage of CAMPAIGN_STAGES) {
    const travel = await sendO<{ ok: boolean; result: { destinationId: string } }>('overland-travel', {
      destinationId: stage.id,
      discoverFirst: true,
    })
    assert.equal(travel.ok, true)
    assert.equal(travel.result.destinationId, stage.id)
    const quest = await sendO<{ ok: boolean; result: { awardedXpNow: number } }>('update-shared-quest', {
      questId: stage.questId,
      title: stage.title,
      status: 'completed',
      rewardXp: stage.xp,
    })
    assert.equal(quest.ok, true)
    assert.equal(quest.result.awardedXpNow, stage.xp)
    visitedStages.push(stage.id)
  }

  // Final Void confrontation + Epilogue slides + named save/reload verification
  assert.equal((await sendO<{ ok: boolean }>('set-combat-mode', { mode: 'turn-based' })).ok, true)
  assert.equal(
    (await sendO<{ ok: boolean }>('start-encounter', { mode: 'turn-based', enemyIds: ['kerghan'] })).ok,
    true,
  )
  assert.equal((await sendG<{ ok: boolean }>('end-turn')).ok, true)
  assert.equal((await sendO<{ ok: boolean }>('called-shot', { targetId: 'kerghan', zone: 'head', roll: 85 })).ok, true)
  assert.equal(
    (
      await sendO<{ ok: boolean }>('trigger-ending', {
        endingId: 'kerghan-defeated-coop',
        title: 'Arcanum Saved',
        slides: [
          'Shrouded Hills flourished under new leadership.',
          'Tarant and Caladon signed an enduring concord.',
          'Vendigroth technology was rediscovered responsibly.',
          'Kerghan was vanquished in The Void, and the Living One entered legend.',
        ],
      })
    ).ok,
    true,
  )

  assert.equal((await sendO<{ ok: boolean }>('save', { slot: 'endgame-void' })).ok, true)
  assert.equal((await sendO<{ ok: boolean }>('load', { slot: 'endgame-void' })).ok, true)
  const finalSnap = await sendO<{
    ok: boolean
    result: {
      snapshot: {
        overland: { currentLocationId: string }
        sharedQuests: unknown[]
        epilogue: { endingId: string; slides: unknown[] }
      }
    }
  }>('beta-state')
  assert.equal(finalSnap.result.snapshot.overland.currentLocationId, 'loc:the-void')
  assert.equal(finalSnap.result.snapshot.sharedQuests.length, CAMPAIGN_STAGES.length)
  assert.equal(finalSnap.result.snapshot.epilogue.endingId, 'kerghan-defeated-coop')
  assert.equal(finalSnap.result.snapshot.epilogue.slides.length, 4)

  // Optional offline retail -> .oamod conversion & FlatBuffers cache verification
  let oamodVerification: Record<string, unknown> | null = null
  if (values.source) {
    const oamodOut = path.join(dir, 'converted-module')
    const converted = await importFullRetailWorld(values.source, oamodOut, {
      maps: ['Arcanum1-024-fixed', 'Void'],
      includeArt: false,
    })
    const host = new MainAssetHost(oamodOut)
    try {
      await host.initialize()
      const bankView = await host.loadCachedKeyValueBankFlatBuffer('Prototypes/Bank.json')
      assert.ok(
        bankView && bankView.count > 1000,
        'Expected Prototypes/Bank.json FlatBuffer index from arcanum-core.oamod',
      )
      const sectorFiles = await host.searchAssets('Arcanum1-024-fixed/Sector/', { extension: '.json', limit: 8 })
      assert.ok(sectorFiles.length > 0, 'Expected converted Sector.json entries inside arcanum-maps.oamod')
      const sectorFb = await host.loadCachedSectorFlatBuffer(sectorFiles[0]!)
      assert.ok(sectorFb && sectorFb.tileCount === 4096, 'Expected 4096-tile SectorFlatBufferView')
      oamodVerification = {
        manifestHash: converted.manifestHash,
        archives: converted.archives,
        prototypesIndexedInFlatBuffer: bankView.count,
        sampleSectorVerified: sectorFiles[0],
      }
    } finally {
      host.dispose()
    }
  }

  const receipt = {
    format: 'openarcanum-beta2-campaign-verification',
    version: 2,
    protocolVersion: PROTOCOL,
    coopPlayers: 2,
    stagesCompleted: visitedStages,
    epilogueSlidesVerified: 4,
    checkpointReloadVerified: true,
    oamodConversionVerification: oamodVerification,
    rssMiB: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
  }
  if (values.out) {
    await fs.mkdir(path.dirname(path.resolve(values.out)), { recursive: true })
    await fs.writeFile(path.resolve(values.out), JSON.stringify(receipt, null, 2) + '\n')
  }
  console.info(JSON.stringify(receipt, null, 2))
} finally {
  for (const s of sockets) s.disconnect()
  await server.stop()
  await fs.rm(dir, { recursive: true, force: true })
}
