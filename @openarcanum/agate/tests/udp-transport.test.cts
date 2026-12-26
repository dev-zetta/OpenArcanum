// SPDX-License-Identifier: GPL-3.0-or-later
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const {
  MainAssetHost,
  UdpAuthorityServer,
  createUdpAuthoritySocket,
  discoverUdpServers,
  writeOamodArchive,
  encodeFlatBufferEnvelope,
  decodeFlatBufferEnvelope,
  FB_NET_IDENTIFIER,
  PayloadCodec,
  createNetworkImpairmentPreset,
} = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')

test('UdpAuthorityServer and UdpClientSocket deliver reliable RPCs and 18KB fragmented payloads under 15% packet loss', async () => {
  const server = new UdpAuthorityServer({
    simulateDropRate: 0.15,
    lanInfoProvider: () => ({ serverName: 'UDP Parity Arena', capacity: 16 }),
  })
  server.use((peer, next) => {
    if (peer.handshake.auth.token !== 'secret-token') {
      return next(Object.assign(new Error('Unauthorized'), { data: { code: 'UNAUTHORIZED' } }))
    }
    next()
  })

  const receivedEvents: string[] = []
  server.on('connection', peer => {
    peer.on('authority:command', (payload: { id: number; blob?: string }, ack?: (res: unknown) => void) => {
      receivedEvents.push(`cmd:${payload.id}:${payload.blob?.length ?? 0}`)
      ack?.({ ok: true, echoId: payload.id, echoLen: payload.blob?.length ?? 0 })
    })
  })

  const ready = await server.listen(0, '127.0.0.1')
  const client = createUdpAuthoritySocket(ready.url, {
    auth: { token: 'secret-token' },
    simulateDropRate: 0.15,
    timeout: 8000,
  })

  try {
    // Verify LAN discovery works over UDP
    const discovered = await discoverUdpServers(ready.port, { address: '127.0.0.1', timeoutMs: 300 })
    assert.equal(discovered.length >= 1, true)
    assert.equal(discovered[0]!.info.serverName, 'UDP Parity Arena')
    assert.equal(discovered[0]!.info.capacity, 16)

    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve())
      client.once('connect_error', reject)
      client.connect()
    })

    // Send 10 reliable ordered commands including an 18 KB fragmented snapshot payload
    const largeBlob = 'A'.repeat(18_432)
    for (let i = 1; i <= 10; i++) {
      const payload = i === 5 ? { id: i, blob: largeBlob } : { id: i, blob: `tick-${i}` }
      const reply = (await client.timeout(8000).emitWithAck('authority:command', payload)) as {
        ok: boolean
        echoId: number
        echoLen: number
      }
      assert.equal(reply.ok, true)
      assert.equal(reply.echoId, i)
      assert.equal(reply.echoLen, payload.blob.length)
    }

    assert.equal(receivedEvents.length, 10)
    assert.equal(receivedEvents[4], `cmd:5:${largeBlob.length}`)
  } finally {
    client.disconnect()
    await server.close()
  }
})

test('UdpAuthorityServer scales to 16 concurrent UDP players with reliable + unreliable channels', async () => {
  const server = new UdpAuthorityServer()
  const peers: import('../src/shared/host/index').UdpPeerSocket[] = []

  server.on('connection', peer => {
    peers.push(peer)
    peer.on('authority:join', (req: { name: string }, ack?: (res: unknown) => void) => {
      ack?.({ ok: true, assignedName: req.name, peersOnline: peers.length })
    })
  })

  const ready = await server.listen(0, '127.0.0.1')
  const clients = Array.from({ length: 16 }, (_, idx) =>
    createUdpAuthoritySocket(ready.url, { auth: { name: `Player-${idx + 1}` }, timeout: 5000 }),
  )

  try {
    await Promise.all(
      clients.map(
        c =>
          new Promise<void>((resolve, reject) => {
            c.once('connect', () => resolve())
            c.once('connect_error', reject)
            c.connect()
          }),
      ),
    )
    assert.equal(server.peerCount, 16)

    const joins = await Promise.all(
      clients.map(
        (c, idx) =>
          c.timeout(5000).emitWithAck('authority:join', { name: `Player-${idx + 1}` }) as Promise<{
            ok: boolean
            assignedName: string
          }>,
      ),
    )
    assert.equal(joins.every((j, idx) => j.ok && j.assignedName === `Player-${idx + 1}`), true)

    // Broadcast unreliable position updates to all 16 peers
    const posReceived = new Array<number>(16).fill(0)
    clients.forEach((c, idx) => {
      c.on('authority:position', () => {
        posReceived[idx] = (posReceived[idx] ?? 0) + 1
      })
    })
    for (const peer of peers) {
      peer.emitUnreliable('authority:position', { x: 42, y: 84 })
    }
    await new Promise(resolve => setTimeout(resolve, 60))
    assert.equal(posReceived.every(count => count >= 1), true)
  } finally {
    for (const c of clients) c.disconnect()
    await server.close()
  }
})

test('MainAssetHost.readFiles decodes large .oamod batches in parallel via AssetWorkerPool', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-worker-pool-'))
  await fs.mkdir(path.join(dir, 'archives'), { recursive: true })
  const archivePath = path.join(dir, 'archives', 'test-pack.oamod')
  try {
    const entries = Array.from({ length: 24 }, (_, idx) => ({
      path: `Gfx/Tile/tile-${idx}.json`,
      data: Buffer.from(JSON.stringify({ id: idx, name: `tile-${idx}` }), 'utf8'),
    }))
    await writeOamodArchive(archivePath, entries, { defaultTextCompression: 'deflate' })

    const host = new MainAssetHost(dir, { workerCount: 4 })
    try {
      const paths = entries.map(e => e.path)
      const results = await host.readFiles(paths)
      assert.equal(results.length, 24)
      for (let i = 0; i < 24; i++) {
        assert.ok(results[i], `Missing decoded result for slot ${i}`)
        const parsed = JSON.parse(Buffer.from(results[i]!).toString('utf8')) as { id: number; name: string }
        assert.equal(parsed.id, i)
        assert.equal(parsed.name, `tile-${i}`)
      }
    } finally {
      host.dispose()
    }
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('UdpFlatBuffersCodec encodes hot UDP packets with OANP FlatBuffers schema and round-trips losslessly', () => {
  const cases = [
    {
      name: 'MoveCommand',
      expectedCodec: PayloadCodec.MoveCommand,
      input: {
        k: 'e' as const,
        n: 'authority:command',
        i: 42,
        d: { version: 52, id: 7, actorId: 'pc-19', mapEpoch: 1, type: 'move', target: [128, 256] },
      },
    },
    {
      name: 'MoveAck',
      expectedCodec: PayloadCodec.MoveAck,
      input: {
        k: 'a' as const,
        i: 42,
        d: {
          ok: true,
          version: 52,
          id: 7,
          actorId: 'pc-19',
          status: 'completed',
          revision: 99,
          path: [
            [126, 254],
            [127, 255],
            [128, 256],
          ],
        },
      },
    },
    {
      name: 'ChatCommand',
      expectedCodec: PayloadCodec.ChatCommand,
      input: {
        k: 'e' as const,
        n: 'authority:command',
        i: 43,
        d: { version: 52, id: 8, actorId: '0', mapEpoch: 1, type: 'chat', channel: 'party', text: 'Hello Tarant!' },
      },
    },
    {
      name: 'ChatBroadcast',
      expectedCodec: PayloadCodec.ChatBroadcast,
      input: {
        k: 'e' as const,
        n: 'authority:chat',
        d: {
          version: 52,
          message: {
            id: 'msg-1',
            senderId: 'owner',
            senderName: 'Host-Bot',
            channel: 'party',
            text: 'Hello Tarant!',
            sentAtMs: 1797880000123,
            revision: 101,
          },
        },
      },
    },
    {
      name: 'PositionEvent',
      expectedCodec: PayloadCodec.PositionEvent,
      input: {
        k: 'e' as const,
        n: 'authority:position',
        d: { version: 52, actorId: 'pc-4', x: 65663, y: 62178, revision: 102, mapId: 'Arcanum1-024-fixed' },
      },
    },
  ]

  for (const tc of cases) {
    const encoded = encodeFlatBufferEnvelope(tc.input)
    assert.equal(encoded.codec, tc.expectedCodec, `${tc.name} should use expected FlatBuffers codec`)
    assert.equal(encoded.buffer.subarray(4, 8).toString('ascii'), FB_NET_IDENTIFIER)
    const decoded = decodeFlatBufferEnvelope(encoded.buffer)
    assert.ok(decoded, `${tc.name} failed to decode`)
    assert.equal(decoded.codec, tc.expectedCodec)
    assert.equal(decoded.k, tc.input.k)
    assert.deepEqual(decoded.d, tc.input.d)
  }
})

test('UdpAuthorityServer and UdpClientSocket handle bad-wifi preset (latency, jitter, burst loss, reorder, dup) and live preset switching', async () => {
  const server = new UdpAuthorityServer()
  const receivedOrder: number[] = []
  server.on('connection', peer => {
    peer.on('authority:command', (payload: { seq: number; pad?: string }, ack?: (res: unknown) => void) => {
      receivedOrder.push(payload.seq)
      ack?.({ ok: true, seq: payload.seq, padLen: payload.pad?.length ?? 0 })
    })
  })

  const ready = await server.listen(0, '127.0.0.1')
  const client = createUdpAuthoritySocket(ready.url, {
    auth: { name: 'BadWifiTester' },
    impairment: createNetworkImpairmentPreset('bad-wifi', 2026),
    timeout: 10000,
  })

  try {
    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve())
      client.once('connect_error', reject)
      client.connect()
    })

    const largePad = 'X'.repeat(12_000)
    for (let i = 1; i <= 8; i++) {
      const payload = i === 4 ? { seq: i, pad: largePad } : { seq: i }
      const res = (await client.timeout(10000).emitWithAck('authority:command', payload)) as {
        ok: boolean
        seq: number
        padLen: number
      }
      assert.equal(res.ok, true)
      assert.equal(res.seq, i)
      assert.equal(res.padLen, i === 4 ? largePad.length : 0)
    }

    assert.deepEqual(receivedOrder, [1, 2, 3, 4, 5, 6, 7, 8])
    const impStats = client.getNetworkImpairmentStats()
    assert.equal(impStats.enabled, true)
    assert.equal(impStats.preset, 'bad-wifi')
    assert.ok(impStats.sentDelayed > 0 && impStats.receivedDelayed > 0)
    assert.ok(impStats.avgDelayMs >= 20, `expected bad-wifi delay, got ${impStats.avgDelayMs}`)

    // Live switch back to LAN zero-overhead mode
    client.setNetworkImpairmentPreset('lan')
    assert.equal(client.getNetworkImpairmentStats().enabled, false)
    assert.equal(client.getNetworkImpairmentStats().preset, 'lan')
    const fastRes = (await client.timeout(3000).emitWithAck('authority:command', { seq: 9 })) as { ok: boolean; seq: number }
    assert.equal(fastRes.ok, true)
    assert.equal(fastRes.seq, 9)
  } finally {
    client.disconnect()
    await server.close()
  }
})

test('UdpClientSocket recovers reliable delivery after a temporary blackout stall', async () => {
  const server = new UdpAuthorityServer()
  server.on('connection', peer => {
    peer.on('authority:command', (payload: { id: number }, ack?: (res: unknown) => void) => {
      ack?.({ ok: true, id: payload.id })
    })
  })

  const ready = await server.listen(0, '127.0.0.1')
  const client = createUdpAuthoritySocket(ready.url, {
    auth: { name: 'BlackoutTester' },
    impairment: {
      enabled: true,
      seed: 77,
      uplink: { latencyMs: 10, jitterMs: 2, lossRate: 0, blackoutIntervalMs: 600, blackoutDurationMs: 220 },
      downlink: { latencyMs: 10, jitterMs: 2, lossRate: 0, blackoutIntervalMs: 600, blackoutDurationMs: 220 },
    },
    timeout: 8000,
  })

  try {
    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve())
      client.once('connect_error', reject)
      client.connect()
    })

    // Wait into the blackout window (~400ms after construction) and send an RPC;
    // reliable retransmission must recover once the blackout ends.
    await new Promise(resolve => setTimeout(resolve, 410))
    const res = (await client.timeout(8000).emitWithAck('authority:command', { id: 42 })) as { ok: boolean; id: number }
    assert.equal(res.ok, true)
    assert.equal(res.id, 42)
    assert.ok(client.getNetworkImpairmentStats().sentDropped >= 1 || client.getStats().retransmits >= 1)
  } finally {
    client.disconnect()
    await server.close()
  }
})
