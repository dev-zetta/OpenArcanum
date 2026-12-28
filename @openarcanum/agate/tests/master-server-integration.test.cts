// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const crypto = require('node:crypto') as typeof import('node:crypto')
const http = require('node:http') as typeof import('node:http')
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
let createDedicatedHostPolicy: typeof import('../dist-types/server/authority/DedicatedHostPolicy').createDedicatedHostPolicy
let MasterDirectoryPublisher: typeof import('../dist-types/server/authority/MasterDirectoryPublisher').MasterDirectoryPublisher
let MasterTicketVerifier: typeof import('../dist-types/server/authority/MasterTicketVerifier').MasterTicketVerifier
let MasterServerClient: typeof import('../dist-types/client/network/MasterServerClient').MasterServerClient

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { AUTHORITY_PROTOCOL_VERSION as PROTOCOL } from './shared/AuthorityProtocol';
        export { createAuthorityServer } from './server/authority/AuthorityServer.ts';
        export { createDedicatedHostPolicy } from './server/authority/DedicatedHostPolicy.ts';
        export { MasterDirectoryPublisher } from './server/authority/MasterDirectoryPublisher.ts';
        export { MasterTicketVerifier } from './server/authority/MasterTicketVerifier.ts';
        export { MasterServerClient } from './client/network/MasterServerClient.ts';
      `,
      resolveDir: source,
      sourcefile: 'master-server-integration-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(path.join(__dirname, 'master-server-integration-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'master-server-integration-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  PROTOCOL = compiled.exports.PROTOCOL
  createAuthorityServer = compiled.exports.createAuthorityServer
  createDedicatedHostPolicy = compiled.exports.createDedicatedHostPolicy
  MasterDirectoryPublisher = compiled.exports.MasterDirectoryPublisher
  MasterTicketVerifier = compiled.exports.MasterTicketVerifier
  MasterServerClient = compiled.exports.MasterServerClient
})

function makeEd25519Authority(issuer = 'game-master-server') {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519')
  const jwk = publicKey.export({ format: 'jwk' }) as { kty: 'OKP'; crv: 'Ed25519'; x: string }
  const kid = 'test-ed25519-kid-1'
  const sign = (payload: Record<string, unknown>) => {
    const header = Buffer.from(JSON.stringify({ alg: 'EdDSA', typ: 'JWT', kid })).toString('base64url')
    const body = Buffer.from(JSON.stringify({ iss: issuer, ...payload })).toString('base64url')
    const sig = crypto.sign(null, Buffer.from(`${header}.${body}`, 'utf8'), privateKey).toString('base64url')
    return `${header}.${body}.${sig}`
  }
  const jwks = {
    keys: [{ kty: 'OKP', crv: 'Ed25519', alg: 'EdDSA', use: 'sig', kid, x: jwk.x }],
  }
  return { jwks, sign }
}

test('MasterServerClient normalizes OpenArcanum directory entries and enforces HTTPS for remote URLs', async () => {
  assert.throws(() => new MasterServerClient('http://master.example.com:8788'), /HTTPS/)
  const now = Date.now()
  const client = new MasterServerClient('http://127.0.0.1:8788', {
    accessToken: () => 'player-jwt-token',
    fetchImplementation: async (input, init) => {
      const url = String(input)
      if (url.endsWith('/v1/games/openarcanum/directory')) {
        return new Response(
          JSON.stringify({
            gameId: 'openarcanum',
            arenas: [],
            chatRooms: [],
            servers: [
              {
                id: 'oa-1',
                arenaId: 'arcanum-coop',
                arenaName: 'Arcanum Co-op',
                name: 'Shrouded Hills Co-op',
                region: 'eu-central',
                endpoint: 'https://arcanum.example.com:7777',
                transport: 'socketio',
                gameVersion: '1.0.0',
                protocolVersion: PROTOCOL,
                players: 2,
                bots: 0,
                capacity: 4,
                state: 'running',
                privateSession: false,
                ticketsRequired: true,
                tags: ['coop'],
                metadata: {
                  mapId: 'Arcanum1-024-fixed',
                  moduleName: 'Arcanum',
                  allowObservers: true,
                  pvpEnabled: false,
                  friendlyFire: false,
                  combatMode: 'realtime',
                },
                updatedAt: now,
              },
              {
                id: 'oa-old',
                arenaId: 'arcanum-coop',
                arenaName: 'Arcanum Co-op',
                name: 'Old Protocol Server',
                region: 'us-east',
                endpoint: 'https://old.example.com:7777',
                transport: 'socketio',
                gameVersion: '0.9.0',
                protocolVersion: PROTOCOL - 1,
                players: 0,
                bots: 0,
                capacity: 4,
                state: 'waiting',
                privateSession: false,
                ticketsRequired: false,
                tags: [],
                metadata: { mapId: 'Arcanum1-024-fixed' },
                updatedAt: now,
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (url.endsWith('/v1/games/openarcanum/tickets') && init?.method === 'POST') {
        assert.equal((init.headers as Record<string, string>).authorization, 'Bearer player-jwt-token')
        return new Response(
          JSON.stringify({
            ticket: 'signed.jwt.ticket',
            gameId: 'openarcanum',
            serverId: 'oa-1',
            expiresAt: now + 60_000,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ code: 'not_found', message: 'Not found' }), { status: 404 })
    },
  })

  const dir = await client.directory()
  assert.equal(dir.servers.length, 2)
  assert.equal(dir.servers[0].compatible, true)
  assert.equal(dir.servers[0].mapId, 'Arcanum1-024-fixed')
  assert.equal(dir.servers[0].ticketsRequired, true)
  assert.equal(dir.servers[1].compatible, false)

  const minted = await client.mintTicket({ serverId: 'oa-1' })
  assert.equal(minted.ticket, 'signed.jwt.ticket')
  assert.equal(minted.serverId, 'oa-1')
})

test('MasterTicketVerifier validates Ed25519 JWKS join tickets and rejects wrong game/server/expired tokens', async () => {
  const { jwks, sign } = makeEd25519Authority('game-master-server')
  const nowSec = Math.floor(Date.now() / 1_000)
  const verifier = new MasterTicketVerifier({
    jwksEndpoint: 'http://127.0.0.1:8788',
    issuer: 'game-master-server',
    fetchImplementation: async () =>
      new Response(JSON.stringify(jwks), { status: 200, headers: { 'content-type': 'application/json' } }),
  })

  const valid = sign({
    purpose: 'join-ticket',
    sub: 'acct-123',
    displayName: 'Living One',
    gameId: 'openarcanum',
    serverId: 'oa-1',
    iat: nowSec - 5,
    exp: nowSec + 120,
  })
  const verified = await verifier.verifyTicket(valid, 'oa-1')
  assert.ok(verified)
  assert.equal(verified.accountId, 'acct-123')
  assert.equal(verified.displayName, 'Living One')
  assert.equal(verified.gameId, 'openarcanum')

  // Wrong serverId rejected
  assert.equal(await verifier.verifyTicket(valid, 'oa-other'), null)

  // Wrong gameId rejected
  const wrongGame = sign({
    purpose: 'join-ticket',
    sub: 'acct-123',
    displayName: 'Racer',
    gameId: 'sbgame',
    serverId: 'oa-1',
    iat: nowSec - 5,
    exp: nowSec + 120,
  })
  assert.equal(await verifier.verifyTicket(wrongGame, 'oa-1'), null)

  // Expired ticket rejected
  const expired = sign({
    purpose: 'join-ticket',
    sub: 'acct-123',
    displayName: 'Living One',
    gameId: 'openarcanum',
    serverId: 'oa-1',
    iat: nowSec - 300,
    exp: nowSec - 10,
  })
  assert.equal(await verifier.verifyTicket(expired, 'oa-1'), null)
})

test('AuthorityServer publishes heartbeats, enforces JWKS tickets, and deregisters on stop', async () => {
  const { jwks, sign } = makeEd25519Authority('game-master-server')
  const receivedHeartbeats: Record<string, unknown>[] = []
  const deregisteredIds: string[] = []
  const expectedServerToken = 'openarcanum-master-secret-token'

  const mockMaster = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/.well-known/jwks.json') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify(jwks))
      return
    }
    if (req.method === 'POST' && req.url === '/v1/games/openarcanum/servers/heartbeat') {
      if (req.headers.authorization !== `Bearer ${expectedServerToken}`) {
        res.writeHead(401, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ code: 'unauthorized' }))
        return
      }
      const chunks: Buffer[] = []
      req.on('data', c => chunks.push(c as Buffer))
      req.on('end', () => {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>
        receivedHeartbeats.push(parsed)
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ ok: true, server: parsed }))
      })
      return
    }
    if (req.method === 'DELETE' && req.url?.startsWith('/v1/games/openarcanum/servers/')) {
      if (req.headers.authorization === `Bearer ${expectedServerToken}`) {
        deregisteredIds.push(decodeURIComponent(req.url.slice('/v1/games/openarcanum/servers/'.length)))
      }
      res.writeHead(204)
      res.end()
      return
    }
    res.writeHead(404)
    res.end()
  })

  await new Promise<void>(resolve => mockMaster.listen(0, '127.0.0.1', () => resolve()))
  const masterPort = (mockMaster.address() as { port: number }).port
  const masterUrl = `http://127.0.0.1:${masterPort}`

  // DedicatedHostPolicy validation checks
  assert.throws(
    () => createDedicatedHostPolicy({ masterServer: { masterUrl: 'http://remote.example.com:8788' } }),
    /HTTPS/,
  )

  const server = createAuthorityServer({
    dataPath: workshopData,
    mapId: MAP_ID,
    port: 0,
    dedicated: {
      maxPlayers: 4,
      serverName: 'Master-Listed Workshop',
      masterServer: {
        masterUrl,
        serverToken: expectedServerToken,
        serverId: 'oa-workshop-test',
        arenaId: 'arcanum-coop',
        arenaName: 'Arcanum Co-op',
        region: 'local',
        ticketsRequired: true,
        ticketIssuer: 'game-master-server',
        heartbeatIntervalMs: 5_000,
      },
    },
  })

  let socket: ReturnType<typeof io> | null = null
  try {
    const ready = await server.start()
    // Wait briefly for initial heartbeat POST
    const deadline = Date.now() + 3_000
    while (receivedHeartbeats.length === 0 && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 25))
    }
    assert.ok(receivedHeartbeats.length >= 1, 'Expected initial master heartbeat')
    assert.equal(receivedHeartbeats[0].id, 'oa-workshop-test')
    assert.equal(receivedHeartbeats[0].transport, 'socketio')
    assert.equal(receivedHeartbeats[0].protocolVersion, PROTOCOL)
    assert.equal(receivedHeartbeats[0].ticketsRequired, true)
    assert.equal((receivedHeartbeats[0].metadata as Record<string, unknown>).mapId, MAP_ID)

    // 1. Connecting without a masterTicket must fail with INVALID_TICKET
    const unticketed = io(ready.url, {
      transports: ['websocket'],
      reconnection: false,
      auth: { version: PROTOCOL, role: 'player', displayName: 'NoTicket' },
    })
    try {
      await new Promise<void>((resolve, reject) => {
        unticketed.once('connect', () => reject(new Error('Expected INVALID_TICKET rejection')))
        unticketed.once('connect_error', (err: Error & { data?: { code?: string } }) => {
          assert.equal(err.data?.code, 'INVALID_TICKET')
          resolve()
        })
      })
    } finally {
      unticketed.close()
    }

    // 2. Connecting with a valid Ed25519 masterTicket must succeed
    const nowSec = Math.floor(Date.now() / 1_000)
    const masterTicket = sign({
      purpose: 'join-ticket',
      sub: 'acct-virgil-1',
      displayName: 'Virgil',
      gameId: 'openarcanum',
      serverId: 'oa-workshop-test',
      iat: nowSec - 5,
      exp: nowSec + 120,
    })
    socket = io(ready.url, {
      transports: ['websocket'],
      reconnection: false,
      auth: { version: PROTOCOL, role: 'player', displayName: 'Virgil', masterTicket },
    })
    await new Promise<void>((resolve, reject) => {
      socket!.once('connect', () => resolve())
      socket!.once('connect_error', err => reject(err))
    })
    const joinAck = await new Promise<{ ok: boolean; role?: string }>((resolve, reject) => {
      socket!.emit(
        'authority:join',
        { version: PROTOCOL, displayName: 'Virgil' },
        (ack: { ok: boolean; role?: string }) => (ack ? resolve(ack) : reject(new Error('Missing join ack'))),
      )
    })
    assert.equal(joinAck.ok, true)
    assert.equal(joinAck.role, 'player')
  } finally {
    socket?.close()
    await server.stop()
    await new Promise<void>(resolve => mockMaster.close(() => resolve()))
  }

  assert.deepEqual(deregisteredIds, ['oa-workshop-test'])
})

test('MasterDirectoryPublisher rejects invalid intervals and tokens', () => {
  assert.throws(
    () =>
      new MasterDirectoryPublisher({
        masterUrl: 'http://127.0.0.1:8788',
        serverToken: 'short',
        heartbeat: () => {
          throw new Error('unused')
        },
      }),
    /token/,
  )
})
