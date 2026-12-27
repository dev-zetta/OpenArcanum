import { record, errorMessage } from './AuthorityTypes'
import type { AuthorityOptions, AuthorityServer } from './AuthorityServer'
import fs from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { createAuthorityServer, DEFAULT_MAP, PROTOCOL_VERSION } from './AuthorityServer'
import { EditorAuthorityService } from './EditorAuthorityService'
import type { StudioAuthorityRequest } from '../../shared/editor/StudioProtocol'
import { authorityProfile, PROFILE_IPC_VERSION, profileNowUs, readProfileRequest } from '../../shared/profiler/runtime'
import { mergeProfileCapture } from '../../shared/profiler/capture'
import { writeProfilePair } from '../../shared/profiler/write-report'

let server: AuthorityServer | undefined
let studioAuthority: EditorAuthorityService | undefined
let starting = false
let shuttingDown = false
let pendingStop = false
let startCapture: ReturnType<typeof setTimeout> | undefined
let endCapture: ReturnType<typeof setTimeout> | undefined
let finishCapture: ((reason: 'timed' | 'shutdown') => Promise<void>) | undefined

interface HeadlessCapture {
  directory: string
  delayMs: number
  durationMs: number
}
function scheduleHeadlessCapture(options: HeadlessCapture) {
  const session = crypto.randomUUID()
  const version = PROFILE_IPC_VERSION
  startCapture = setTimeout(() => {
    const startUs = profileNowUs()
    authorityProfile.request({ version, session, requestId: 1, action: 'start' })
    let saved: Promise<void> | undefined
    finishCapture = reason =>
      (saved ??= (async () => {
        const reply = authorityProfile.request({ version, session, requestId: 2, action: 'pause' })
        const capture = mergeProfileCapture(
          session,
          startUs,
          true,
          reply.snapshot ? [reply.snapshot] : [],
          ['authority'],
          reason,
        )
        authorityProfile.request({ version, session, requestId: 3, action: 'stop' })
        await writeProfilePair(options.directory, capture)
      })())
    endCapture = setTimeout(() => {
      void finishCapture?.('timed').catch(reportCaptureError)
    }, options.durationMs)
    endCapture.unref()
  }, options.delayMs)
  startCapture.unref()
}

function reportCaptureError(error: unknown) {
  console.error('Authority profiler export failed:', errorMessage(error))
  process.exitCode = 1
}

function authorityOptions(value: unknown): AuthorityOptions {
  if (!record(value) || typeof value.dataPath !== 'string') throw new Error('A converted dataPath is required')
  for (const key of [
    'mapId',
    'host',
    'ownerToken',
    'observerToken',
    'checkpointPath',
    'savesDir',
    'sessionFile',
    'scriptManifestPath',
  ]) {
    if (value[key] !== undefined && typeof value[key] !== 'string') throw new Error(`${key} must be a string`)
  }
  for (const key of ['port', 'tickMs']) {
    if (value[key] !== undefined && typeof value[key] !== 'number') throw new Error(`${key} must be a number`)
  }
  if (value.allowPause !== undefined && typeof value.allowPause !== 'boolean')
    throw new Error('allowPause must be a boolean')
  if (value.studioMode !== undefined && typeof value.studioMode !== 'boolean')
    throw new Error('studioMode must be a boolean')
  return value as unknown as AuthorityOptions
}

async function stop() {
  pendingStop = true
  if (starting || shuttingDown) return
  shuttingDown = true
  try {
    clearTimeout(startCapture)
    clearTimeout(endCapture)
    const dump = finishCapture?.('shutdown').catch(reportCaptureError)
    studioAuthority?.dispose()
    studioAuthority = undefined
    await server?.stop()
    await dump
  } finally {
    if (process.connected) process.disconnect()
    process.exitCode ??= 0
  }
}

async function start(input: unknown, child = false, capture?: HeadlessCapture) {
  if (starting || server || pendingStop) return
  starting = true
  try {
    const config = authorityOptions(input)
    server = createAuthorityServer(config)
    const ready = await server.start()
    if (child && config.studioMode === true) {
      studioAuthority = new EditorAuthorityService(server)
    }
    starting = false
    if (pendingStop) {
      await stop()
      return
    }
    if (capture) scheduleHeadlessCapture(capture)
    if (child)
      process.send?.({
        type: 'ready',
        protocolVersion: PROTOCOL_VERSION,
        version: PROTOCOL_VERSION,
        url: ready.url,
        port: ready.port,
        udpUrl: ready.udpUrl,
        udpPort: ready.udpPort,
        mapId: ready.mapId,
      })
    else {
      // CLI tokens are deliberately never printed. A private session file can
      // be supplied when a developer needs to connect a separate local client.
      if (config.sessionFile) {
        await fs.mkdir(path.dirname(path.resolve(config.sessionFile)), { recursive: true })
        await fs.writeFile(config.sessionFile, `${JSON.stringify(ready, null, 2)}\n`, { mode: 0o600, flag: 'wx' })
      }
      console.info(`OpenArcanum authority v${PROTOCOL_VERSION} listening on ${ready.url}; map=${ready.mapId}`)
    }
  } catch (error) {
    starting = false
    studioAuthority?.dispose()
    studioAuthority = undefined
    if (child && process.connected) process.send?.({ type: 'error', message: errorMessage(error) })
    else console.error(`Authority startup failed: ${errorMessage(error)}`)
    await server?.stop()
    if (process.connected) process.disconnect()
    process.exitCode = 1
  }
}

process.once('SIGINT', stop)
process.once('SIGTERM', stop)
if (process.send) {
  process.on('message', message => {
    if (record(message) && message.type === 'start') start(message.config, true)
    else if (record(message) && message.type === 'stop') stop()
    else if (record(message) && message.type === 'microprofiler-request' && server && !starting && !shuttingDown) {
      const request = readProfileRequest(message.request)
      if (request && process.connected) {
        const reply = authorityProfile.request(request)
        process.send?.({ type: 'microprofiler-reply', reply }, () => {})
      }
    } else if (
      record(message) &&
      message.type === 'studio-request' &&
      studioAuthority &&
      server &&
      !starting &&
      !shuttingDown
    ) {
      const requestId = typeof message.requestId === 'string' ? message.requestId : ''
      const req = message.request as StudioAuthorityRequest | undefined
      if (requestId && req && typeof req.type === 'string') {
        void studioAuthority.handleRequest(req).then(
          reply => {
            if (process.connected) process.send?.({ type: 'studio-reply', requestId, reply }, () => {})
          },
          err => {
            if (process.connected) {
              process.send?.(
                {
                  type: 'studio-reply',
                  requestId,
                  reply: { ok: false, code: 'STUDIO_IPC_FAILURE', error: errorMessage(err) },
                },
                () => {},
              )
            }
          },
        )
      }
    }
  })
  process.once('disconnect', stop)
} else main()

async function main() {
  try {
    const { values } = parseArgs({
      options: {
        'data-path': { type: 'string' },
        'map-id': { type: 'string' },
        host: { type: 'string' },
        port: { type: 'string' },
        config: { type: 'string' },
        'session-file': { type: 'string' },
        help: { type: 'boolean' },
        'checkpoint-path': { type: 'string' },
        'saves-dir': { type: 'string' },
        'max-players': { type: 'string' },
        'server-name': { type: 'string' },
        'password-file': { type: 'string' },
        'manifest-hash': { type: 'string' },
        'master-url': { type: 'string' },
        'master-token-file': { type: 'string' },
        'public-endpoint': { type: 'string' },
        'server-id': { type: 'string' },
        'arena-id': { type: 'string' },
        'arena-name': { type: 'string' },
        region: { type: 'string' },
        'require-master-tickets': { type: 'boolean' },
        'save-on-shutdown': { type: 'boolean' },
        'no-pause': { type: 'boolean' },
        'no-observers': { type: 'boolean' },
        pvp: { type: 'boolean' },
        'friendly-fire': { type: 'boolean' },
        'source-pc-walk': { type: 'boolean' },
        'source-native-combat': { type: 'string' },
        'source-native-ai': { type: 'boolean' },
        'profile-output': { type: 'string' },
        'profile-delay': { type: 'string' },
        'profile-duration': { type: 'string' },
      },
    })
    if (values.help) {
      console.info(
        'Usage: node authority.cjs --data-path PATH [--map-id NAME] [--host 127.0.0.1] [--port 0] [--max-players 1..16] [--server-name NAME] [--password-file PATH] [--manifest-hash SHA256] [--master-url URL] [--master-token-file PATH] [--public-endpoint URL] [--server-id ID] [--arena-id SLUG] [--arena-name NAME] [--region REGION] [--require-master-tickets] [--saves-dir DIR] [--save-on-shutdown] [--no-pause] [--no-observers] [--pvp] [--friendly-fire] [--session-file PRIVATE_PATH] [--checkpoint-path PATH] [--config JSON_PATH] [--source-pc-walk] [--source-native-combat SOURCE_ACTOR_ID] [--source-native-ai] [--profile-output DIRECTORY [--profile-delay SECONDS] [--profile-duration SECONDS]]',
      )
    } else {
      const input: unknown = values.config ? JSON.parse(await fs.readFile(values.config, 'utf8')) : {}
      if (!record(input)) throw new Error('Authority config must be an object')
      const config = input
      const existingDedicated = record(config.dedicated) ? config.dedicated : {}
      let password: string | undefined =
        typeof existingDedicated.password === 'string' ? existingDedicated.password : undefined
      if (values['password-file']) {
        password = (await fs.readFile(values['password-file'], 'utf8')).replace(/\r?\n$/, '')
      } else if (process.env.OPENARCANUM_SERVER_PASSWORD) {
        password = process.env.OPENARCANUM_SERVER_PASSWORD
      }
      const existingMaster = record(existingDedicated.masterServer) ? existingDedicated.masterServer : {}
      const masterUrl =
        values['master-url'] ??
        process.env.OPENARCANUM_MASTER_URL?.trim() ??
        (typeof existingMaster.masterUrl === 'string' ? existingMaster.masterUrl : undefined)
      let masterToken: string | undefined =
        typeof existingMaster.serverToken === 'string' ? existingMaster.serverToken : undefined
      if (values['master-token-file']) {
        masterToken = (await fs.readFile(values['master-token-file'], 'utf8')).replace(/\r?\n$/, '')
      } else if (process.env.OPENARCANUM_MASTER_TOKEN) {
        masterToken = process.env.OPENARCANUM_MASTER_TOKEN.trim()
      }
      const masterServer = masterUrl
        ? {
            ...existingMaster,
            masterUrl,
            ...(masterToken !== undefined ? { serverToken: masterToken } : {}),
            ...(values['public-endpoint'] !== undefined ? { publicEndpoint: values['public-endpoint'] } : {}),
            ...(values['server-id'] !== undefined ? { serverId: values['server-id'] } : {}),
            ...(values['arena-id'] !== undefined ? { arenaId: values['arena-id'] } : {}),
            ...(values['arena-name'] !== undefined ? { arenaName: values['arena-name'] } : {}),
            ...(values.region !== undefined ? { region: values.region } : {}),
            ...(values['require-master-tickets'] ? { ticketsRequired: true } : {}),
          }
        : undefined
      const maxPlayers =
        values['max-players'] !== undefined ? Number(values['max-players']) : existingDedicated.maxPlayers
      const dedicated = {
        ...existingDedicated,
        ...(values.host !== undefined ? { bindHost: values.host } : {}),
        ...(maxPlayers !== undefined ? { maxPlayers } : {}),
        ...(values['server-name'] !== undefined ? { serverName: values['server-name'] } : {}),
        ...(password !== undefined ? { password } : {}),
        ...(values['manifest-hash'] !== undefined ? { manifestHash: values['manifest-hash'] } : {}),
        ...(masterServer ? { masterServer } : {}),
        ...(values['save-on-shutdown'] ? { saveOnShutdown: true } : {}),
        ...(values['no-observers'] ? { allowObservers: false } : {}),
        ...(values.pvp ? { pvpEnabled: true } : {}),
        ...(values['friendly-fire'] ? { friendlyFire: true } : {}),
      }
      const directory = values['profile-output'],
        delay = values['profile-delay'],
        duration = values['profile-duration']
      const delayMs = Number(delay ?? '0') * 1000,
        durationMs = Number(duration ?? '10') * 1000
      if (
        (directory !== undefined && !directory.trim()) ||
        (directory === undefined && (delay !== undefined || duration !== undefined)) ||
        delay === '' ||
        duration === '' ||
        !Number.isFinite(delayMs) ||
        delayMs < 0 ||
        delayMs > 3_600_000 ||
        !Number.isFinite(durationMs) ||
        durationMs <= 0 ||
        durationMs > 30_000
      )
        throw Error('Invalid timed profiler options')
      await start(
        {
          ...config,
          dataPath: values['data-path'] || config.dataPath,
          ...(values.host !== undefined ? { host: values.host } : {}),
          ...(values['saves-dir'] !== undefined ? { savesDir: values['saves-dir'] } : {}),
          ...(values['no-pause'] ? { allowPause: false } : {}),
          ...(Object.keys(dedicated).length ? { dedicated } : {}),
          ...(values['source-pc-walk'] ? { pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' } } : {}),
          ...(values['source-native-combat']
            ? { nativeCombat: { profile: 'declared-source-native-combat-v1', actorId: values['source-native-combat'] } }
            : {}),
          ...(values['source-native-ai']
            ? { nativeCombatAi: { profile: 'module-hostile-player-v1', sightRangeTiles: 20, thinkGameMs: 250 } }
            : {}),
          mapId: values['map-id'] || config.mapId || DEFAULT_MAP,
          port: values.port === undefined ? config.port || 0 : Number(values.port),
          sessionFile: values['session-file'] || config.sessionFile,
          checkpointPath: values['checkpoint-path'] || config.checkpointPath,
        },
        false,
        directory ? { directory, delayMs, durationMs } : undefined,
      )
    }
  } catch (error) {
    console.error(`Authority arguments failed: ${errorMessage(error)}`)
    process.exitCode = 1
  }
}
