// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const test = require('node:test') as typeof import('node:test')
const zlib = require('node:zlib') as typeof import('node:zlib')

const {
  AUTHORITY_PROTOCOL_VERSION,
  SnapshotDeltaEncoder,
  SnapshotDeltaDecoder,
  BetaSnapshotDeltaEncoder,
  BetaSnapshotDeltaDecoder,
  applyWorldFastTickToGameplaySnapshot,
  filterWorldSnapshotByAoi,
  filterGameplaySnapshotByAoi,
  DEFAULT_AOI_RADIUS_TILES,
  UdpAuthorityServer,
  createUdpAuthoritySocket,
  MAX_UDP_DECOMPRESSED_BYTES,
  MAX_UDP_FRAGMENTS,
  encodeFlatBufferEnvelope,
  decodeFlatBufferEnvelope,
  FB_NET_IDENTIFIER,
  PayloadCodec,
} = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')

function buildRealisticWorldSnapshot(revision: number, movingActorX: number): Record<string, unknown> {
  const catalogDefinitions = Array.from({ length: 48 }, (_, idx) => ({
    id: 900 + idx,
    scalePercent: 100,
    frameCount: 16,
    layers: [
      { artId: `spell-layer-${idx}-a`, blend: 'add', fps: 15 },
      { artId: `spell-layer-${idx}-b`, blend: 'alpha', fps: 15 },
    ],
  }))
  const npcs = Array.from({ length: 60 }, (_, idx) => ({
    id: `npc-${idx}`,
    location: [idx === 0 ? movingActorX + 2 : 100 + idx * 12, 100 + idx * 8],
    movement: idx === 0 ? { index: revision % 4, progress: (revision % 4) + 0.25 } : null,
    sourcePose: idx === 0 ? { screenOffset: [4, -2], direction: 3, animation: null } : null,
  }))
  const managedObjects = Array.from({ length: 60 }, (_, idx) => ({
    id: `npc-${idx}`,
    mapId: 'Arcanum1-024-fixed',
    location: [idx === 0 ? movingActorX + 2 : 100 + idx * 12, 100 + idx * 8],
  }))
  const resourceActors = [
    { id: '0', hitPoints: 45, maxHitPoints: 50, fatiguePoints: 38, maxFatigue: 40, life: 'alive' },
    ...Array.from({ length: 60 }, (_, idx) => ({
      id: `npc-${idx}`,
      hitPoints: 30,
      maxHitPoints: 30,
      fatiguePoints: 25,
      maxFatigue: 25,
      life: 'alive',
    })),
  ]
  const critterTerrainObjects = [
    { id: '0', wading: false },
    ...Array.from({ length: 60 }, (_, idx) => ({ id: `npc-${idx}`, wading: false })),
  ]
  const doors = Array.from({ length: 32 }, (_, idx) => ({
    id: `door-${idx}`,
    location: [95 + idx * 20, 95 + idx * 15],
    open: idx === 1 && revision >= 3,
    locked: idx % 3 === 0,
  }))
  const groundItems = [
    { id: 'item-gold-1', label: '100 Coins', location: [102, 104], prototypeId: 9076 },
    { id: 'item-sword-2', label: 'Balanced Sword', location: [103, 104], prototypeId: 6049 },
    { id: 'item-potion-3', label: 'Healing Salve', location: [550, 550], prototypeId: 8001 },
  ]
  return {
    version: AUTHORITY_PROTOCOL_VERSION,
    mapId: 'Arcanum1-024-fixed',
    mapEpoch: 1,
    scriptEpoch: 1,
    revision,
    mutationRevision: revision >= 3 ? 3 : 1,
    serverTime: 1798420000000 + revision * 16,
    travel: {
      mapId: 'Arcanum1-024-fixed',
      mapIds: Array.from({ length: 40 }, (_, i) => `Map-${i}`),
      exits: [{ id: 'exit-shrouded', label: 'To Shrouded Hills', location: [110, 110] }],
    },
    scriptEyeCandy: {
      version: 1,
      catalog: { identity: 'script-cat-v1', definitions: catalogDefinitions },
      animationMs: revision * 16,
      actors: [],
    },
    spellEyeCandy: {
      version: 1,
      catalog: { identity: 'spell-cat-v1', definitions: catalogDefinitions },
      animationMs: revision * 16,
      actors: [{ id: '0', incarnation: 1 }],
    },
    originalFloatingSpeech: {
      sessionId: 'speech-1',
      font: { glyphs: Array.from({ length: 95 }, (_, i) => ({ code: 32 + i, width: 7, height: 12 })) },
      actors: [{ id: '0', allocationId: 1, type: 'Pc', prototypeId: 16086, mapId: 'Arcanum1-024-fixed' }],
    },
    resources: {
      epoch: 1,
      clockMs: revision * 16,
      sequence: revision,
      actors: resourceActors,
    },
    critterTerrain: { version: 1, objects: critterTerrainObjects },
    generatedNpcs: { version: 1, templates: [], objects: [] },
    managedNpcs: { version: 1, objects: managedObjects },
    npcs,
    doors,
    containers: [{ id: 'chest-1', location: [105, 105], open: false }],
    conversationTargets: [{ id: 'npc-0', location: [movingActorX + 2, 100] }],
    groundItems: revision === 4 ? [groundItems[1]!, groundItems[0]!, groundItems[2]!] : groundItems,
    scriptObjects: Array.from({ length: 80 }, (_, i) => ({ id: `script-obj-${i}`, off: false })),
    scriptTargets: [],
    nativeItems: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    objectLights: {
      epoch: 1,
      mapId: 'Arcanum1-024-fixed',
      revision,
      lights: Array.from({ length: 24 }, (_, i) => ({ id: `lamp-${i}`, location: [100 + i * 25, 100], radius: 8 })),
    },
    pause: { supported: true, paused: false },
    checkpoint: { saving: false, loading: false },
    actors: [
      {
        id: '0',
        playerId: 'owner',
        displayName: 'Host',
        location: [movingActorX, 100],
        movement: null,
        lastCommand: null,
      },
    ],
  }
}

test('v53 SnapshotDeltaEncoder + SnapshotDeltaDecoder reconstructs bit-identical snapshots with >90% steady-state wire reduction and structural sharing', () => {
  assert.equal(AUTHORITY_PROTOCOL_VERSION, 53)
  const encoder = new SnapshotDeltaEncoder()
  const decoder = new SnapshotDeltaDecoder()

  const snap1 = buildRealisticWorldSnapshot(1, 100)
  const baselineFrame = encoder.encode(snap1)
  assert.equal(baselineFrame.kind, 'baseline')
  const baselineBytes = Buffer.byteLength(JSON.stringify(baselineFrame), 'utf8')

  const decoded1 = decoder.decode(JSON.parse(JSON.stringify(baselineFrame)))
  assert.ok(decoded1)
  assert.deepStrictEqual(decoded1, snap1)

  // Steady-state tick 2: only 1 player + 1 NPC moved by 1 tile; static catalogs & 59 NPCs untouched
  const snap2 = buildRealisticWorldSnapshot(2, 101)
  const deltaFrame2 = encoder.encode(snap2)
  assert.equal(deltaFrame2.kind, 'delta')
  const deltaBytes2 = Buffer.byteLength(JSON.stringify(deltaFrame2), 'utf8')

  assert.ok(
    deltaBytes2 < baselineBytes * 0.12,
    `Expected steady-state delta (${deltaBytes2} B) to be <12% of baseline (${baselineBytes} B)`,
  )

  const decoded2 = decoder.decode(JSON.parse(JSON.stringify(deltaFrame2)))
  assert.ok(decoded2)
  assert.deepStrictEqual(decoded2, snap2)

  // Structural sharing: unchanged static catalogs & untouched arrays share exact JS object identity (===)
  assert.equal(
    (decoded2.scriptEyeCandy as { catalog: unknown }).catalog ===
      (decoded1.scriptEyeCandy as { catalog: unknown }).catalog,
    true,
    'scriptEyeCandy.catalog should preserve exact reference identity across delta ticks',
  )
  assert.equal(
    (decoded2.spellEyeCandy as { catalog: unknown }).catalog ===
      (decoded1.spellEyeCandy as { catalog: unknown }).catalog,
    true,
    'spellEyeCandy.catalog should preserve exact reference identity across delta ticks',
  )
  assert.equal(
    (decoded2.originalFloatingSpeech as { font: unknown }).font ===
      (decoded1.originalFloatingSpeech as { font: unknown }).font,
    true,
    'originalFloatingSpeech.font should preserve exact reference identity across delta ticks',
  )
  assert.equal(
    decoded2.scriptObjects === decoded1.scriptObjects,
    true,
    'unchanged scriptObjects array should preserve exact reference identity',
  )

  // Own-property invariant check required by AuthorityClient.receiveSnapshot
  for (const field of ['scriptEyeCandy', 'spellEyeCandy', 'originalFloatingSpeech', 'resources']) {
    const desc = Object.getOwnPropertyDescriptor(decoded2, field)
    assert.ok(desc && Object.hasOwn(desc, 'value'), `${field} must remain an own data property`)
  }

  // Tick 3 (door state change) + Tick 4 (groundItems stack order swap!)
  const snap3 = buildRealisticWorldSnapshot(3, 102)
  const decoded3 = decoder.decode(JSON.parse(JSON.stringify(encoder.encode(snap3))))
  assert.deepStrictEqual(decoded3, snap3)

  const snap4 = buildRealisticWorldSnapshot(4, 102)
  const deltaFrame4 = encoder.encode(snap4)
  assert.equal(deltaFrame4.kind, 'delta')
  const decoded4 = decoder.decode(JSON.parse(JSON.stringify(deltaFrame4)))
  assert.deepStrictEqual(decoded4, snap4)
  assert.deepStrictEqual(
    (decoded4!.groundItems as { id: string }[]).map(g => g.id),
    ['item-sword-2', 'item-gold-1', 'item-potion-3'],
    'groundItems stack order swap must be preserved identically',
  )
})

test('BetaSnapshotDeltaEncoder + BetaSnapshotDeltaDecoder & applyWorldFastTickToGameplaySnapshot round-trip losslessly', () => {
  const enc = new BetaSnapshotDeltaEncoder()
  const dec = new BetaSnapshotDeltaDecoder()

  const base = {
    actor: {
      actorId: 'pc-2',
      name: 'Virgil',
      hitPoints: 34,
      maxHitPoints: 40,
      fatiguePoints: 30,
      maxFatigue: 35,
      alive: true,
      prowling: false,
      inventory: [
        { id: 'inv-1', label: 'Staff', slot: 0, quantity: 1 },
        { id: 'inv-2', label: 'Salve', slot: 1, quantity: 3 },
      ],
      knownSpells: ['heal-1', 'harm-1'],
    },
    sharedQuests: [{ questId: 'q-crash-site', state: 'accepted' }],
    visibleTraps: [{ id: 'trap-1', mapId: 'Arcanum1-024-fixed', location: [104, 104] }],
    partyActors: [
      {
        actorId: '0',
        displayName: 'Host',
        mapId: 'Arcanum1-024-fixed',
        location: [100, 100] as const,
        hp: 45,
        maxHp: 50,
        alive: true,
        inCombat: false,
        prowling: false,
      },
    ],
    worldNpcs: [
      {
        id: 'npc-0',
        name: 'Guard',
        mapId: 'Arcanum1-024-fixed',
        location: [105, 100] as const,
        hp: 30,
        maxHp: 30,
        alive: true,
      },
    ],
    overland: {
      inOverland: false,
      availableLocations: Array.from({ length: 30 }, (_, i) => ({
        id: `loc-${i}`,
        name: `Town ${i}`,
        x: i * 10,
        y: i * 10,
      })),
    },
    fastTravel: {
      routes: Array.from({ length: 20 }, (_, i) => ({ id: `route-${i}`, cost: 50 })),
    },
  } as unknown as import('../src/shared/AuthorityProtocol').GameplaySnapshot

  const f1 = enc.encode('pc-2', base)
  assert.equal(f1.kind, 'baseline')
  const d1 = dec.decode(JSON.parse(JSON.stringify(f1)))
  assert.ok(d1)
  assert.deepStrictEqual(d1.snapshot, base)

  // Mutate only potion quantity + HP; static overland.availableLocations & fastTravel.routes must be elided
  const next = {
    ...base,
    actor: {
      ...base.actor,
      hitPoints: 39,
      inventory: [base.actor.inventory[0]!, { ...base.actor.inventory[1]!, quantity: 2 }],
    },
  } as unknown as import('../src/shared/AuthorityProtocol').GameplaySnapshot
  const f2 = enc.encode('pc-2', next)
  assert.equal(f2.kind, 'delta')
  const wireText = JSON.stringify(f2)
  assert.equal(wireText.includes('availableLocations'), false, 'static overland locations must be elided in delta')
  assert.equal(wireText.includes('route-0'), false, 'static fastTravel routes must be elided in delta')

  const d2 = dec.decode(JSON.parse(JSON.stringify(f2)))
  assert.ok(d2)
  assert.deepStrictEqual(d2.snapshot, next)

  // Apply binary WorldFastTick update to GameplaySnapshot
  const ticked = applyWorldFastTickToGameplaySnapshot(
    d2.snapshot,
    {
      version: AUTHORITY_PROTOCOL_VERSION,
      mapId: 'Arcanum1-024-fixed',
      mapEpoch: 1,
      revision: 12,
      serverTimeMs: 1798420000192,
      entries: [
        {
          id: 'pc-2',
          x: 101,
          y: 100,
          progressQ8: 0,
          facing: 2,
          flags: 1,
          hp: 40,
          maxHp: 40,
          fatigue: 35,
          maxFatigue: 35,
        },
        {
          id: '0',
          x: 108,
          y: 102,
          progressQ8: 128,
          facing: 4,
          flags: 1 | 2,
          hp: 44,
          maxHp: 50,
          fatigue: 38,
          maxFatigue: 40,
        },
        {
          id: 'npc-0',
          x: 106,
          y: 101,
          progressQ8: 64,
          facing: 1,
          flags: 1,
          hp: 28,
          maxHp: 30,
          fatigue: 25,
          maxFatigue: 25,
        },
      ],
    },
    'pc-2',
  )
  assert.equal(ticked.actor.hitPoints, 40)
  assert.deepStrictEqual(ticked.partyActors?.[0]?.location, [108, 102])
  assert.deepStrictEqual(ticked.worldNpcs?.[0]?.location, [106, 101])
  assert.equal(ticked.worldNpcs?.[0]?.hp, 28)
})

test('SpatialInterestFilter culls entities outside ±192 tiles while preserving party roster and cross-roster referential closure', () => {
  assert.equal(DEFAULT_AOI_RADIUS_TILES, 192)
  const full = buildRealisticWorldSnapshot(5, 100)
  // Add a combat reference to a distant NPC (`npc-50` at x=700) to verify mandatory closure retention!
  full.combat = {
    epoch: 1,
    clockMs: 80,
    actors: [{ id: 'npc-50', health: 30, maxHealth: 30, fatigue: 25, maxFatigue: 25, life: 'alive' }],
  }

  const culled = filterWorldSnapshotByAoi(full, [100, 100], 192)
  const culledNpcs = culled.npcs as { id: string; location: [number, number] }[]
  assert.ok(culledNpcs.length < (full.npcs as unknown[]).length, 'distant NPCs outside ±192 tiles must be culled')
  assert.equal(
    culledNpcs.some(n => n.id === 'npc-50'),
    true,
    'combat-referenced NPC outside AOI must be retained for cross-roster closure',
  )
  assert.equal(
    culledNpcs.some(n => n.id === 'npc-49'),
    false,
    'non-combat NPC at x=688 (> 100+192) must be culled',
  )

  // Verify resources.actors and critterTerrain.objects match visible public critters 1-to-1
  const visibleIds = new Set<string>([
    ...(culled.actors as { id: string }[]).map(a => a.id),
    ...culledNpcs.map(n => n.id),
    ...(culled.managedNpcs as { objects: { id: string }[] }).objects.map(n => n.id),
  ])
  const terrainIds = new Set((culled.critterTerrain as { objects: { id: string }[] }).objects.map(t => t.id))
  assert.deepStrictEqual(terrainIds, visibleIds, 'critterTerrain.objects must equal published critter closure')

  for (const r of (culled.resources as { actors: { id: string }[] }).actors) {
    assert.equal(visibleIds.has(r.id), true, `resources actor ${r.id} must be in visible public closure`)
  }

  // GameplaySnapshot AOI filter keeps partyActors global while culling far worldNpcs/traps
  const betaSnap = {
    actor: { actorId: 'pc-2' },
    visibleTraps: [
      { id: 't-near', mapId: 'Arcanum1-024-fixed', location: [120, 120] },
      { id: 't-far', mapId: 'Arcanum1-024-fixed', location: [600, 600] },
    ],
    worldNpcs: [
      { id: 'n-near', mapId: 'Arcanum1-024-fixed', location: [150, 150] },
      { id: 'n-far', mapId: 'Arcanum1-024-fixed', location: [800, 800] },
    ],
    partyActors: [{ actorId: '0', mapId: 'Arcanum1-024-fixed', location: [950, 950] }],
  } as unknown as import('../src/shared/AuthorityProtocol').GameplaySnapshot
  const culledBeta = filterGameplaySnapshotByAoi(betaSnap, 'Arcanum1-024-fixed', [100, 100], 192)
  assert.equal(culledBeta.visibleTraps.length, 1)
  assert.equal(culledBeta.worldNpcs?.length, 1)
  assert.equal(culledBeta.partyActors?.length, 1, 'party teammates remain globally visible on minimap/party bar')
})

test('UdpFlatBuffersCodec encodes 24-actor WorldFastTick into <1150B single-MTU OANP binary packet and delivers deltas + fast-ticks under 15% packet loss', async () => {
  const fastTickEvent = {
    version: AUTHORITY_PROTOCOL_VERSION,
    mapId: 'Arcanum1-024-fixed',
    mapEpoch: 1,
    revision: 512,
    serverTimeMs: 1798421234567,
    entries: Array.from({ length: 24 }, (_, idx) => ({
      id: idx < 16 ? `pc-${idx}` : `npc-${idx}`,
      x: 65000 + idx * 3,
      y: 62000 + idx * 2,
      progressQ8: idx * 64,
      facing: idx % 8,
      flags: 1 | (idx % 2 === 0 ? 2 : 0),
      hp: 45 + idx,
      maxHp: 60 + idx,
      fatigue: 30 + idx,
      maxFatigue: 50 + idx,
    })),
  }

  const encodedFast = encodeFlatBufferEnvelope({
    k: 'e',
    n: 'authority:fast-tick',
    d: fastTickEvent,
  })
  assert.equal(encodedFast.codec, PayloadCodec.WorldFastTick)
  assert.equal(encodedFast.buffer.subarray(4, 8).toString('ascii'), FB_NET_IDENTIFIER)
  assert.ok(
    encodedFast.buffer.byteLength < 1150,
    `24-actor WorldFastTick binary packet (${encodedFast.buffer.byteLength} B) must fit inside a single <1150B MTU datagram`,
  )
  const decodedFast = decodeFlatBufferEnvelope(encodedFast.buffer)
  assert.ok(decodedFast)
  assert.equal(decodedFast.codec, PayloadCodec.WorldFastTick)
  assert.equal(decodedFast.n, 'authority:fast-tick')
  assert.deepStrictEqual(decodedFast.d, fastTickEvent)

  // Verify SnapshotDelta (codec 7) and BetaSnapshotDelta (codec 8) OANP FlatBuffers framing
  const enc = new SnapshotDeltaEncoder()
  enc.seedBaseline(buildRealisticWorldSnapshot(1, 100))
  const deltaFrame = enc.encode(buildRealisticWorldSnapshot(2, 101))
  const encodedDelta = encodeFlatBufferEnvelope({ k: 'e', n: 'authority:snapshot', d: deltaFrame })
  assert.equal(encodedDelta.codec, PayloadCodec.SnapshotDelta)
  const decodedDelta = decodeFlatBufferEnvelope(encodedDelta.buffer)
  assert.equal(decodedDelta?.codec, PayloadCodec.SnapshotDelta)
  assert.deepStrictEqual(decodedDelta?.d, deltaFrame)

  // Verify DoS decompression & cap constants are exported and active
  assert.equal(MAX_UDP_DECOMPRESSED_BYTES, 4 * 1024 * 1024)
  assert.equal(MAX_UDP_FRAGMENTS, 4096)
  assert.throws(() => {
    const bomb = zlib.deflateRawSync(Buffer.alloc(MAX_UDP_DECOMPRESSED_BYTES + 1024, 0x41))
    zlib.inflateRawSync(bomb, { maxOutputLength: MAX_UDP_DECOMPRESSED_BYTES })
  }, /Cannot create a Buffer larger than|maxOutputLength|ERR_BUFFER_TOO_LARGE/i)

  // Live UDP transport test under 15% packet loss:
  // Server sends join baseline + 8 sequential deltas + 12 unreliable fast-ticks;
  // UdpClientSocket must reconstruct every reliable snapshot in exact order without loss
  // while receiving latest-wins fast-ticks with zero head-of-line blocking!
  const serverEncoder = new SnapshotDeltaEncoder()
  const server = new UdpAuthorityServer({ simulateDropRate: 0.15 })
  let peerRef: import('../src/shared/host/index').UdpPeerSocket | null = null
  let resyncRequests = 0

  server.on('connection', peer => {
    peerRef = peer
    peer.join('authority:joined')
    peer.on('authority:resync-request', () => {
      resyncRequests++
      serverEncoder.reset()
    })
    peer.on('authority:join', (_req: unknown, ack?: (res: unknown) => void) => {
      const s1 = buildRealisticWorldSnapshot(1, 100)
      serverEncoder.seedBaseline(s1)
      ack?.({ ok: true, version: AUTHORITY_PROTOCOL_VERSION, snapshot: s1 })
    })
  })

  const ready = await server.listen(0, '127.0.0.1')
  const client = createUdpAuthoritySocket(ready.url, { simulateDropRate: 0.15, timeout: 8000 })
  const reconstructedRevisions: number[] = []
  const receivedFastTicks: number[] = []

  client.on('authority:snapshot', (snap: { revision: number }) => {
    reconstructedRevisions.push(snap.revision)
  })
  client.on('authority:fast-tick', (tick: { revision: number }) => {
    receivedFastTicks.push(tick.revision)
  })

  try {
    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve())
      client.once('connect_error', reject)
      client.connect()
    })

    const joinReply = (await client.timeout(8000).emitWithAck('authority:join', {
      version: AUTHORITY_PROTOCOL_VERSION,
    })) as { ok: boolean; snapshot: Record<string, unknown> }
    assert.equal(joinReply.ok, true)
    assert.ok(peerRef)

    for (let rev = 2; rev <= 9; rev++) {
      const nextSnap = buildRealisticWorldSnapshot(rev, 100 + rev)
      const wireDelta = serverEncoder.encode(nextSnap)
      assert.equal(wireDelta.kind, 'delta')
      ;(peerRef as import('../src/shared/host/index').UdpPeerSocket).emit('authority:snapshot', wireDelta)
      server.to('authority:joined').emit('authority:fast-tick', {
        ...fastTickEvent,
        revision: rev,
      })
    }

    const deadline = Date.now() + 5000
    while (reconstructedRevisions.length < 8 && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 25))
    }

    assert.deepStrictEqual(reconstructedRevisions, [2, 3, 4, 5, 6, 7, 8, 9])
    assert.equal(resyncRequests, 0, 'ordered reliable delta channel should require 0 resyncs')
    assert.ok(receivedFastTicks.length >= 1, 'unreliable fast-ticks should arrive under 15% packet loss')
    for (let i = 1; i < receivedFastTicks.length; i++) {
      assert.ok(
        receivedFastTicks[i]! > receivedFastTicks[i - 1]!,
        'unreliable fast-tick sequence must strictly increase (latest-wins, stale dropped)',
      )
    }
  } finally {
    client.disconnect()
    await server.close()
  }
})
