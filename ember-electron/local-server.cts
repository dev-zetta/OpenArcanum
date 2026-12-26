import { fork as forkProcess, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { performance } from 'node:perf_hooks'
import path from 'node:path'
import { types } from 'node:util'
import { errorMessage } from './desktop-contracts.cjs'

// Desktop is built as its own CommonJS root. The focused contract test keeps
// this scalar aligned with the canonical shared AuthorityProtocol source.
export const LOCAL_AUTHORITY_PROTOCOL_VERSION = 52 as const

export interface ListenHostMasterServerOptions {
  readonly masterUrl: string
  readonly serverToken?: string
  readonly publicEndpoint?: string
  readonly serverId?: string
  readonly arenaId?: string
  readonly arenaName?: string
  readonly region?: string
  readonly ticketsRequired?: boolean
}

export interface ListenHostOptions {
  readonly bindHost?: string
  readonly port?: number
  readonly maxPlayers?: number
  readonly serverName?: string
  readonly password?: string
  readonly allowObservers?: boolean
  readonly pvpEnabled?: boolean
  readonly friendlyFire?: boolean
  readonly masterServer?: ListenHostMasterServerOptions
}

export function validateListenHostOptions(input: unknown): Readonly<ListenHostOptions> | undefined {
  if (input === undefined || input === null) return undefined
  if (typeof input !== 'object' || Array.isArray(input) || types.isProxy(input)) {
    throw new Error('Invalid co-op listen host options')
  }
  const raw = input as Record<string, unknown>
  const bindHost =
    raw.bindHost === undefined
      ? '127.0.0.1'
      : typeof raw.bindHost === 'string' && /^[0-9A-Za-z.:-]+$/.test(raw.bindHost)
        ? raw.bindHost
        : null
  if (!bindHost) throw new Error('Invalid listen host bind address')
  const port =
    raw.port === undefined
      ? 0
      : typeof raw.port === 'number' &&
          Number.isSafeInteger(raw.port) &&
          (raw.port === 0 || (raw.port >= 1024 && raw.port <= 65535))
        ? raw.port
        : -1
  if (port < 0) throw new Error('Invalid listen host port')
  const maxPlayers =
    raw.maxPlayers === undefined
      ? 4
      : typeof raw.maxPlayers === 'number' &&
          Number.isSafeInteger(raw.maxPlayers) &&
          raw.maxPlayers >= 1 &&
          raw.maxPlayers <= 32
        ? raw.maxPlayers
        : -1
  if (maxPlayers < 1) throw new Error('Listen host maxPlayers must be between 1 and 32')
  const serverName =
    raw.serverName === undefined
      ? 'OpenArcanum Co-op'
      : typeof raw.serverName === 'string' && raw.serverName.trim().length > 0 && raw.serverName.length <= 64
        ? raw.serverName.trim()
        : null
  if (!serverName) throw new Error('Invalid listen host server name')
  const password =
    raw.password === undefined || raw.password === ''
      ? undefined
      : typeof raw.password === 'string' && raw.password.length <= 64
        ? raw.password
        : null
  if (password === null) throw new Error('Invalid listen host password')
  let masterServer: ListenHostMasterServerOptions | undefined
  if (raw.masterServer !== undefined && raw.masterServer !== null) {
    if (typeof raw.masterServer !== 'object' || Array.isArray(raw.masterServer) || types.isProxy(raw.masterServer)) {
      throw new Error('Invalid listen host masterServer options')
    }
    const rawMaster = raw.masterServer as Record<string, unknown>
    if (typeof rawMaster.masterUrl !== 'string' || !rawMaster.masterUrl.trim()) {
      throw new Error('Invalid listen host masterUrl')
    }
    const parsedMaster = new URL(rawMaster.masterUrl.trim())
    const masterHost = parsedMaster.hostname.replace(/^\[|\]$/g, '').toLowerCase()
    const loopback = masterHost === 'localhost' || masterHost === '127.0.0.1' || masterHost === '::1'
    if (
      parsedMaster.username ||
      parsedMaster.password ||
      (parsedMaster.protocol !== 'https:' && !(parsedMaster.protocol === 'http:' && loopback))
    ) {
      throw new Error('Listen host masterUrl must be HTTPS or loopback HTTP without credentials')
    }
    const serverToken =
      rawMaster.serverToken === undefined || rawMaster.serverToken === ''
        ? undefined
        : typeof rawMaster.serverToken === 'string' &&
            rawMaster.serverToken.trim().length >= 8 &&
            rawMaster.serverToken.length <= 512
          ? rawMaster.serverToken.trim()
          : null
    if (serverToken === null) throw new Error('Invalid listen host master server token')
    const publicEndpoint =
      rawMaster.publicEndpoint === undefined || rawMaster.publicEndpoint === ''
        ? undefined
        : typeof rawMaster.publicEndpoint === 'string' &&
            /^https?:\/\//i.test(rawMaster.publicEndpoint.trim()) &&
            rawMaster.publicEndpoint.length <= 256
          ? rawMaster.publicEndpoint.trim()
          : null
    if (publicEndpoint === null) throw new Error('Invalid listen host publicEndpoint')
    masterServer = Object.freeze({
      masterUrl: parsedMaster.toString().replace(/\/$/, ''),
      ...(serverToken ? { serverToken } : {}),
      ...(publicEndpoint ? { publicEndpoint } : {}),
      ...(typeof rawMaster.serverId === 'string' && rawMaster.serverId.trim()
        ? { serverId: rawMaster.serverId.trim().slice(0, 80) }
        : {}),
      ...(typeof rawMaster.arenaId === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(rawMaster.arenaId)
        ? { arenaId: rawMaster.arenaId }
        : {}),
      ...(typeof rawMaster.arenaName === 'string' && rawMaster.arenaName.trim()
        ? { arenaName: rawMaster.arenaName.trim().slice(0, 64) }
        : {}),
      ...(typeof rawMaster.region === 'string' && rawMaster.region.trim()
        ? { region: rawMaster.region.trim().slice(0, 32) }
        : {}),
      ticketsRequired: rawMaster.ticketsRequired === true,
    })
  }
  return Object.freeze({
    bindHost,
    port,
    maxPlayers,
    serverName,
    ...(password ? { password } : {}),
    allowObservers: raw.allowObservers !== false,
    pvpEnabled: raw.pvpEnabled === true,
    friendlyFire: raw.friendlyFire === true,
    ...(masterServer ? { masterServer } : {}),
  })
}

export interface LocalSessionDescriptor {
  url: string
  udpUrl?: string
  udpPort?: number
  token: string
  observerToken: string
  protocolVersion: typeof LOCAL_AUTHORITY_PROTOCOL_VERSION
  pid: number | undefined
  mapId: string
}

export interface LocalServerState {
  state: 'stopped' | 'starting' | 'running' | 'stopping'
  pid: number | null
  mapId: string
}

type RunState = 'starting' | 'running' | 'stopping' | 'failed'
interface LifecycleMoment {
  atMs: number
  stateAtEvent: RunState | 'stopped'
}
interface LifecycleExit extends LifecycleMoment {
  code: number | null
  signal: NodeJS.Signals | null
}
/** Administrative diagnostics only: fixed-size scalars, no process or session references. */
export interface LocalServerLifecycle {
  startedAtMs: number
  spawnedAtMs: number | null
  readyAtMs: number | null
  pid: number | null
  firstStopRequest: LifecycleMoment | null
  exit: LifecycleExit | null
  close: LifecycleExit | null
}

export type InitialScriptFlags = Readonly<Record<string, Readonly<Record<number, 0 | 1>>>>
export interface SourcePcMotionPolicy {
  readonly profile: 'selected-source-pc16086-private-walk-v1'
}
export interface SourceNpcAgendaPolicies {
  readonly npcMotion: Readonly<{ profile: 'source-critter-motion-v1' }>
  readonly npcRun: Readonly<{ profile: 'source-critter-scripted-movement-v1' }>
  readonly npcAgenda: Readonly<{ profile: 'source-critter-recurring-agenda-v1' }>
}
export interface SourceNativeCombatPolicies {
  readonly nativeCombat: Readonly<{ profile: 'declared-source-native-combat-v1'; actorId: string }>
  readonly nativeCombatAi?: Readonly<{
    profile: 'module-hostile-player-v1'
    sightRangeTiles: number
    thinkGameMs: number
  }>
}

/** Host-only bootstrap; the renderer receives public poses, never these policies. */
export function validateSourceNativeCombatPolicies(
  pcMotion: unknown,
  value: unknown,
): Readonly<SourceNativeCombatPolicies> {
  if (pcMotion === undefined) throw new Error('Native combat requires --source-pc-walk')
  validateSourcePcMotionPolicy(pcMotion)
  const fail = (): never => {
    throw new Error('Invalid Source native combat policies')
  }
  const data = (raw: unknown, keys: readonly string[]): Record<string, unknown> => {
    if (
      !raw ||
      typeof raw !== 'object' ||
      types.isProxy(raw) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) ||
      Reflect.ownKeys(raw).length !== keys.length
    )
      return fail()
    const output: Record<string, unknown> = Object.create(null)
    for (const key of keys) {
      const field = Object.getOwnPropertyDescriptor(raw, key)
      if (!field || !Object.hasOwn(field, 'value')) return fail()
      output[key] = field.value
    }
    return output
  }
  if (!value || typeof value !== 'object' || types.isProxy(value)) return fail()
  const policies = data(
    value,
    Object.hasOwn(value, 'nativeCombatAi') ? ['nativeCombat', 'nativeCombatAi'] : ['nativeCombat'],
  )
  const combat = data(policies.nativeCombat, ['profile', 'actorId']),
    id = combat.actorId
  if (
    combat.profile !== 'declared-source-native-combat-v1' ||
    typeof id !== 'string' ||
    id.length > 1024 ||
    !id.startsWith('Arcanum1-024-fixed/Sector/') ||
    !/\/Npc\/[^/]+\.json$/.test(id) ||
    /[\\\x00-\x1f\x7f]/.test(id) ||
    id.split('/').some(part => !part || part === '.' || part === '..')
  )
    return fail()
  const nativeCombat = Object.freeze({ profile: 'declared-source-native-combat-v1' as const, actorId: id })
  if (!Object.hasOwn(policies, 'nativeCombatAi')) return Object.freeze({ nativeCombat })
  const ai = data(policies.nativeCombatAi, ['profile', 'sightRangeTiles', 'thinkGameMs'])
  if (
    ai.profile !== 'module-hostile-player-v1' ||
    typeof ai.sightRangeTiles !== 'number' ||
    !Number.isSafeInteger(ai.sightRangeTiles) ||
    ai.sightRangeTiles < 1 ||
    ai.sightRangeTiles > 30 ||
    typeof ai.thinkGameMs !== 'number' ||
    !Number.isSafeInteger(ai.thinkGameMs) ||
    ai.thinkGameMs < 100 ||
    ai.thinkGameMs > 5000
  )
    return fail()
  return Object.freeze({
    nativeCombat,
    nativeCombatAi: Object.freeze({
      profile: 'module-hostile-player-v1' as const,
      sightRangeTiles: ai.sightRangeTiles,
      thinkGameMs: ai.thinkGameMs,
    }),
  })
}

/** Both --option=value and --option value work in the ordinary desktop launcher. */
export function sourceNativeCombatOptions(
  args: readonly string[],
  pcMotion: unknown,
): Readonly<SourceNativeCombatPolicies> | undefined {
  let actorId: string | undefined,
    ai = false
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!
    if (arg === '--source-native-ai') {
      if (ai) throw new Error('Duplicate --source-native-ai')
      ai = true
    } else if (arg.startsWith('--source-native-ai=')) {
      throw new Error('--source-native-ai takes no value')
    } else if (arg === '--source-native-combat' || arg.startsWith('--source-native-combat=')) {
      if (actorId !== undefined) throw new Error('Duplicate --source-native-combat')
      actorId = arg === '--source-native-combat' ? args[++i] : arg.slice('--source-native-combat='.length)
      if (!actorId || actorId.startsWith('--')) throw new Error('--source-native-combat requires a Source actor ID')
    }
  }
  if (actorId === undefined && !ai) return undefined
  if (actorId === undefined) throw new Error('--source-native-ai requires --source-native-combat')
  return validateSourceNativeCombatPolicies(pcMotion, {
    nativeCombat: { profile: 'declared-source-native-combat-v1', actorId },
    ...(ai ? { nativeCombatAi: { profile: 'module-hostile-player-v1', sightRangeTiles: 20, thinkGameMs: 250 } } : {}),
  })
}

/** Trusted host bootstrap only. The experimental driver has a fixed scope. */
export function validateSourcePcMotionPolicy(value: unknown): Readonly<SourcePcMotionPolicy> {
  const descriptor = value && typeof value === 'object' ? Object.getOwnPropertyDescriptor(value, 'profile') : undefined
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Reflect.ownKeys(value).length !== 1 ||
    !descriptor ||
    !Object.hasOwn(descriptor, 'value') ||
    descriptor.value !== 'selected-source-pc16086-private-walk-v1'
  ) {
    throw new Error('Invalid source PC motion policy')
  }
  return Object.freeze({ profile: 'selected-source-pc16086-private-walk-v1' })
}

/** Explicit trusted desktop opt-in only; never a renderer-selected policy. */
export function validateSourceNpcAgendaPolicies(pcMotion: unknown, value: unknown): Readonly<SourceNpcAgendaPolicies> {
  if (pcMotion === undefined) throw new Error('Source NPC agenda requires --source-pc-walk selected PC policy')
  validateSourcePcMotionPolicy(pcMotion)
  const expected = {
    npcMotion: 'source-critter-motion-v1',
    npcRun: 'source-critter-scripted-movement-v1',
    npcAgenda: 'source-critter-recurring-agenda-v1',
  } as const
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Reflect.ownKeys(value).length !== 3 ||
    (Object.keys(expected) as (keyof SourceNpcAgendaPolicies)[]).some(key => {
      const field = Object.getOwnPropertyDescriptor(value, key),
        policy = field && Object.hasOwn(field, 'value') ? field.value : undefined,
        profile = policy && typeof policy === 'object' ? Object.getOwnPropertyDescriptor(policy, 'profile') : undefined
      return (
        !policy ||
        typeof policy !== 'object' ||
        Array.isArray(policy) ||
        Reflect.ownKeys(policy).length !== 1 ||
        !profile ||
        !Object.hasOwn(profile, 'value') ||
        profile.value !== expected[key]
      )
    })
  )
    throw new Error('Invalid Source NPC agenda policies')
  return Object.freeze({
    npcMotion: Object.freeze({ profile: 'source-critter-motion-v1' }),
    npcRun: Object.freeze({ profile: 'source-critter-scripted-movement-v1' }),
    npcAgenda: Object.freeze({ profile: 'source-critter-recurring-agenda-v1' }),
  })
}

/** Trusted host bootstrap data; no renderer or socket command can set flags. */
export function validateInitialScriptFlags(value: unknown): InitialScriptFlags {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length > 64)
    throw new Error('Invalid initial script flags')
  const output: Record<string, Readonly<Record<number, 0 | 1>>> = {}
  for (const [namespace, raw] of Object.entries(value)) {
    if (
      !/^[a-z][a-z0-9_-]*$/.test(namespace) ||
      !raw ||
      typeof raw !== 'object' ||
      Array.isArray(raw) ||
      Object.keys(raw).length > 65536
    )
      throw new Error('Invalid initial script flag namespace')
    const flags: Record<number, 0 | 1> = {}
    for (const [key, state] of Object.entries(raw)) {
      const id = Number(key)
      if (!/^(0|[1-9][0-9]*)$/.test(key) || !Number.isSafeInteger(id) || id > 65535 || (state !== 0 && state !== 1))
        throw new Error('Invalid initial script flag value')
      flags[id] = state
    }
    output[namespace] = Object.freeze(flags)
  }
  return Object.freeze(output)
}

export interface LocalServerOptions {
  entryPath: string
  dataPath: string
  mapId: string
  checkpointPath?: string
  scriptManifestPath?: string
  initialScriptFlags?: InitialScriptFlags
  pcMotion?: SourcePcMotionPolicy
  npcMotion?: SourceNpcAgendaPolicies['npcMotion']
  npcRun?: SourceNpcAgendaPolicies['npcRun']
  npcAgenda?: SourceNpcAgendaPolicies['npcAgenda']
  nativeCombat?: SourceNativeCombatPolicies['nativeCombat']
  nativeCombatAi?: SourceNativeCombatPolicies['nativeCombatAi']
  fork?: typeof forkProcess
  startupTimeoutMs?: number
  stopTimeoutMs?: number
  killTimeoutMs?: number
}

interface ServerRun {
  state: RunState
  child: ChildProcess | null
  exited: boolean
  closed: boolean
  startupTimer: ReturnType<typeof setTimeout> | null
  session: LocalSessionDescriptor | null
  startPromise: Promise<LocalSessionDescriptor>
  stopPromise?: Promise<void> | null
  closePromise: Promise<void>
  resolve: (session: LocalSessionDescriptor) => void
  reject: (error: Error) => void
  resolveClose: () => void
  onData?: (chunk: Buffer | string) => void
  onError?: (error: Error) => void
  onExit?: (code: number | null, signal: NodeJS.Signals | null, fromClose?: boolean) => void
  onClose?: (code: number | null, signal: NodeJS.Signals | null) => void
  onMessage?: (message: unknown) => void
  onSpawn?: () => void
}

function createRun(): ServerRun {
  let resolve!: ServerRun['resolve']
  let reject!: ServerRun['reject']
  const startPromise = new Promise<LocalSessionDescriptor>((accept, fail) => {
    resolve = accept
    reject = fail
  })
  let resolveClose!: ServerRun['resolveClose']
  const closePromise = new Promise<void>(accept => {
    resolveClose = accept
  })
  return {
    state: 'starting',
    child: null,
    exited: false,
    closed: false,
    startupTimer: null,
    session: null,
    startPromise,
    closePromise,
    resolve,
    reject,
    resolveClose,
  }
}

function isMessage(message: unknown): message is Record<string, unknown> {
  return message !== null && typeof message === 'object'
}

const DIAGNOSTIC_LIMIT = 16 * 1024

function localServerHeapLimitMiB(): number {
  let limit = 2048
  // Inherit only a numeric heap ceiling, never preload/debug options. Focused
  // diagnostics deliberately lower the launcher's cap (usually to 512 MiB).
  for (const options of [process.env.NODE_OPTIONS || '', process.execArgv.join(' ')]) {
    const expression = /(?:^|\s|")--max[-_]old[-_]space[-_]size(?:=|\s+)"?(\d+)"?(?=$|\s|")/g
    for (const match of options.matchAll(expression)) {
      const candidate = Number(match[1])
      if (Number.isSafeInteger(candidate) && candidate > 0) limit = Math.min(limit, candidate)
    }
  }
  return limit
}

// Select only a trusted numeric ceiling; never forward inherited option text.
// Native/Source children use at most8MiB, preserving a smaller valid parent cap.
function localServerSemiSpaceLimitMiB(): number {
  let limit = 8
  for (const options of [process.env.NODE_OPTIONS || '', process.execArgv.join(' ')]) {
    const expression = /(?:^|\s|")--max[-_]semi[-_]space[-_]size(?:=|\s+)"?(\d+)"?(?=$|\s|")/g
    for (const match of options.matchAll(expression)) {
      const candidate = Number(match[1])
      if (Number.isSafeInteger(candidate) && candidate > 0) limit = Math.min(limit, candidate)
    }
  }
  return limit
}

function positiveTimeout(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback
}

function waitForClose(run: ServerRun, timeout: number): Promise<boolean> {
  if (run.closed) return Promise.resolve(true)
  return new Promise<boolean>(resolve => {
    const timer = setTimeout(() => resolve(false), timeout)
    run.closePromise.then(() => {
      clearTimeout(timer)
      resolve(true)
    })
  })
}

/** Owns the private local server process; credentials travel only over its IPC pipe. */
export class LocalServerHost extends EventEmitter<{ failure: [Error] }> {
  #profileRun?: {
    session: string
    run: ServerRun
    pauseRequest?: number
    frozen?: import('@openarcanum/agate/microprofiler').ProfilerContextSnapshot
  }

  async requestProfile(
    request: import('@openarcanum/agate/microprofiler').ProfileRequest,
  ): Promise<import('@openarcanum/agate/microprofiler').ProfileResponse> {
    const unavailable = {
      version: request.version,
      session: request.session,
      requestId: request.requestId,
      status: 'unavailable',
    } as const
    const run = this._run,
      child = run?.child
    if (!run || run.state !== 'running' || !child?.connected) return unavailable
    if (request.action === 'clock' && (this.#profileRun?.run !== run || this.#profileRun.session !== request.session))
      this.#profileRun = { session: request.session, run }
    const binding = this.#profileRun
    if (binding?.run !== run || binding.session !== request.session) return unavailable
    if (request.action === 'snapshot' && request.fromUs === undefined && binding.frozen)
      return { ...unavailable, status: 'ok', paused: true, snapshot: binding.frozen }
    if (request.action === 'pause') binding.pauseRequest = request.requestId
    if (
      request.action === 'clear' ||
      request.action === 'resume' ||
      request.action === 'start' ||
      request.action === 'stop'
    ) {
      binding.pauseRequest = undefined
      binding.frozen = undefined
    }
    return new Promise(resolve => {
      const deadline = setTimeout(() => (request.action === 'pause' ? resolve(unavailable) : finish()), 500)
      // Retain one late freeze reply briefly so export can recover the exact
      // frozen capture without retrying pause or appending subsequent events.
      const expiry = request.action === 'pause' ? setTimeout(() => finish(), 5000) : undefined
      const finish = (response = unavailable as import('@openarcanum/agate/microprofiler').ProfileResponse) => {
        clearTimeout(deadline)
        clearTimeout(expiry)
        child.off('message', receive)
        child.off('disconnect', disconnect)
        resolve(response)
      }
      const disconnect = () => finish()
      const receive = (message: unknown) => {
        if (!isMessage(message) || message.type !== 'microprofiler-reply') return
        const reply = message.reply as import('@openarcanum/agate/microprofiler').ProfileResponse | undefined
        if (
          !reply ||
          reply.version !== request.version ||
          reply.session !== request.session ||
          reply.requestId !== request.requestId
        )
          return
        if (this._run !== run || run.state !== 'running' || this.#profileRun !== binding) return finish()
        if (request.action === 'pause' && binding.pauseRequest === request.requestId && reply.paused === true)
          binding.frozen = reply.snapshot
        finish(reply)
      }
      child.on('message', receive)
      child.once('disconnect', disconnect)
      try {
        child.send({ type: 'microprofiler-request', request }, error => {
          if (error) finish()
        })
      } catch {
        finish()
      }
    })
  }

  studioRequest(
    request: import('@openarcanum/agate/host-services').StudioAuthorityRequest,
    timeoutMs = 8000,
  ): Promise<import('@openarcanum/agate/host-services').StudioAuthorityReply> {
    const run = this._run
    const child = run?.child
    if (!run || run.state !== 'running' || !child || !child.connected || run.exited) {
      return Promise.resolve({
        ok: false,
        code: 'STUDIO_SERVER_UNAVAILABLE',
        error: 'Local Studio authority server is not running',
      })
    }
    const requestId = `studio-${Date.now()}-${randomBytes(4).toString('hex')}`
    return new Promise(resolve => {
      let settled = false
      const finish = (reply: import('@openarcanum/agate/host-services').StudioAuthorityReply) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        child.off('message', receive)
        child.off('disconnect', onDisconnect)
        resolve(reply)
      }
      const onDisconnect = () =>
        finish({ ok: false, code: 'STUDIO_IPC_DISCONNECTED', error: 'Local Studio authority disconnected' })
      const receive = (message: unknown) => {
        if (!isMessage(message) || message.type !== 'studio-reply' || message.requestId !== requestId) return
        const reply = message.reply as import('@openarcanum/agate/host-services').StudioAuthorityReply | undefined
        finish(reply ?? { ok: false, code: 'STUDIO_EMPTY_REPLY', error: 'Empty Studio authority reply' })
      }
      const timer = setTimeout(
        () => finish({ ok: false, code: 'STUDIO_TIMEOUT', error: 'Studio authority request timed out' }),
        Math.max(250, timeoutMs),
      )
      child.on('message', receive)
      child.once('disconnect', onDisconnect)
      try {
        child.send({ type: 'studio-request', requestId, request }, err => {
          if (err) finish({ ok: false, code: 'STUDIO_SEND_ERROR', error: errorMessage(err) })
        })
      } catch (err) {
        finish({ ok: false, code: 'STUDIO_SEND_ERROR', error: errorMessage(err) })
      }
    })
  }
  declare readonly entryPath: string
  declare readonly dataPath: string
  declare readonly mapId: string
  declare readonly checkpointPath: string | undefined
  declare readonly scriptManifestPath: string | undefined
  declare readonly initialScriptFlags: InitialScriptFlags | undefined
  declare readonly pcMotion: Readonly<SourcePcMotionPolicy> | undefined
  declare readonly npcMotion: SourceNpcAgendaPolicies['npcMotion'] | undefined
  declare readonly npcRun: SourceNpcAgendaPolicies['npcRun'] | undefined
  declare readonly npcAgenda: SourceNpcAgendaPolicies['npcAgenda'] | undefined
  declare readonly nativeCombat: SourceNativeCombatPolicies['nativeCombat'] | undefined
  declare readonly nativeCombatAi: SourceNativeCombatPolicies['nativeCombatAi'] | undefined
  declare private readonly _fork: typeof forkProcess
  declare private readonly _startupTimeout: number
  declare private readonly _stopTimeout: number
  declare private readonly _killTimeout: number
  declare private _run: ServerRun | null
  declare private _diagnostics: string
  declare private _lifecycle: LocalServerLifecycle | null
  declare private _secrets: string[]

  constructor({
    entryPath,
    dataPath,
    mapId,
    checkpointPath,
    scriptManifestPath,
    initialScriptFlags,
    pcMotion,
    npcMotion,
    npcRun,
    npcAgenda,
    nativeCombat,
    nativeCombatAi,
    fork = forkProcess,
    startupTimeoutMs,
    stopTimeoutMs,
    killTimeoutMs,
  }: LocalServerOptions) {
    super()
    if (typeof entryPath !== 'string' || !entryPath) throw new Error('A local server entry path is required')
    if (typeof dataPath !== 'string' || !dataPath) throw new Error('A local server data path is required')
    if (typeof mapId !== 'string' || !mapId) throw new Error('A local server map ID is required')
    this.entryPath = path.resolve(entryPath)
    this.dataPath = path.resolve(dataPath)
    this.mapId = mapId
    if (checkpointPath !== undefined && (typeof checkpointPath !== 'string' || !checkpointPath)) {
      throw new Error('A configured checkpoint path must be a nonempty string')
    }
    this.checkpointPath = checkpointPath === undefined ? undefined : path.resolve(checkpointPath)
    if (scriptManifestPath !== undefined && (typeof scriptManifestPath !== 'string' || !scriptManifestPath)) {
      throw new Error('A configured script manifest path must be a nonempty string')
    }
    this.scriptManifestPath = scriptManifestPath === undefined ? undefined : path.resolve(scriptManifestPath)
    this.initialScriptFlags =
      initialScriptFlags === undefined ? undefined : validateInitialScriptFlags(initialScriptFlags)
    this.pcMotion = pcMotion === undefined ? undefined : validateSourcePcMotionPolicy(pcMotion)
    const npcPolicies =
      npcMotion === undefined && npcRun === undefined && npcAgenda === undefined
        ? undefined
        : validateSourceNpcAgendaPolicies(this.pcMotion, { npcMotion, npcRun, npcAgenda })
    this.npcMotion = npcPolicies?.npcMotion
    this.npcRun = npcPolicies?.npcRun
    this.npcAgenda = npcPolicies?.npcAgenda
    const nativePolicies =
      nativeCombat === undefined && nativeCombatAi === undefined
        ? undefined
        : validateSourceNativeCombatPolicies(this.pcMotion, {
            nativeCombat,
            ...(nativeCombatAi === undefined ? {} : { nativeCombatAi }),
          })
    if (nativePolicies && npcPolicies)
      throw new Error('Native combat and Source NPC agenda cannot share a motion owner')
    this.nativeCombat = nativePolicies?.nativeCombat
    this.nativeCombatAi = nativePolicies?.nativeCombatAi
    this._fork = fork
    this._startupTimeout = positiveTimeout(startupTimeoutMs, 60000)
    this._stopTimeout = positiveTimeout(stopTimeoutMs, 3000)
    this._killTimeout = positiveTimeout(killTimeoutMs, 1000)
    this._run = null
    this._diagnostics = ''
    this._lifecycle = null
    this._secrets = []
  }

  get diagnostics() {
    return this._redact(this._diagnostics)
  }

  get lifecycle(): LocalServerLifecycle | null {
    const current = this._lifecycle
    return current
      ? {
          ...current,
          firstStopRequest: current.firstStopRequest ? { ...current.firstStopRequest } : null,
          exit: current.exit ? { ...current.exit } : null,
          close: current.close ? { ...current.close } : null,
        }
      : null
  }

  getState(): LocalServerState {
    const run = this._run
    return {
      state: !run ? 'stopped' : run.state === 'failed' ? 'stopping' : run.state,
      pid: run && run.child && !run.exited ? run.child.pid || null : null,
      mapId: this.mapId,
    }
  }

  private _redact(value: unknown): string {
    let result = String(value)
    for (const secret of this._secrets) result = result.split(secret).join('[redacted]')
    return result.slice(-DIAGNOSTIC_LIMIT)
  }

  private _error(message: unknown): Error {
    return new Error(this._redact(message))
  }

  start(listenHost?: ListenHostOptions): Promise<LocalSessionDescriptor> {
    const validatedHost = validateListenHostOptions(listenHost)
    if (this._run) {
      if (this._run.state === 'starting') return this._run.startPromise
      if (this._run.state === 'running') return Promise.resolve({ ...this._run.session! })
      return (this._run.stopPromise || this.stop()).then(() => this.start(validatedHost))
    }

    const ownerToken = randomBytes(32).toString('hex')
    const observerToken = randomBytes(32).toString('hex')
    this._diagnostics = ''
    this._secrets = [
      ownerToken,
      observerToken,
      ...(validatedHost?.password ? [validatedHost.password] : []),
      ...(validatedHost?.masterServer?.serverToken ? [validatedHost.masterServer.serverToken] : []),
    ]
    const lifecycle: LocalServerLifecycle = {
      startedAtMs: performance.now(),
      spawnedAtMs: null,
      readyAtMs: null,
      pid: null,
      firstStopRequest: null,
      exit: null,
      close: null,
    }
    this._lifecycle = lifecycle
    const run = createRun()
    this._run = run

    const env: NodeJS.ProcessEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
    // The child executes our built entry, without inherited Node preload/debug
    // flags. Pass only trusted numeric generation ceilings to Electron's Node child.
    const heapLimitMiB = localServerHeapLimitMiB(),
      semiSpaceLimitMiB = localServerSemiSpaceLimitMiB()
    delete env.NODE_OPTIONS
    delete env.NODE_PATH
    delete env.NODE_TEST_CONTEXT
    try {
      run.child = this._fork(this.entryPath, [], {
        cwd: path.resolve(__dirname, '..'),
        execPath: process.execPath,
        // Let V8 schedule background collection on the one bounded helper.
        // Disabling it at small heap sizes caused long pauses during Walk.
        execArgv: [
          `--max-old-space-size=${heapLimitMiB}`,
          `--max-semi-space-size=${semiSpaceLimitMiB}`,
          '--v8-pool-size=1',
        ],
        env,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      })
    } catch (error) {
      this._run = null
      run.reject(this._error(`Unable to start local server: ${errorMessage(error)}`))
      return run.startPromise
    }

    const child = run.child
    lifecycle.pid = child.pid || null
    run.onData = chunk => {
      // An old pipe may close after a fresh run starts. Never mix its tail or
      // credentials into the new run's diagnostic ring.
      if (this._lifecycle !== lifecycle) return
      this._diagnostics = (this._diagnostics + String(chunk)).slice(-DIAGNOSTIC_LIMIT)
    }
    run.onError = error => {
      if (run.state === 'starting')
        this._failStartup(run, this._error(`Local server process failed: ${errorMessage(error)}`))
      else if (run.state === 'running') {
        this.emit('failure', this._error(`Local server process failed: ${errorMessage(error)}`))
        this.stop().catch(failure => this.emit('failure', failure))
      }
    }
    run.onExit = (code, signal, fromClose = false) => {
      run.exited = true
      if (!fromClose) lifecycle.exit = { atMs: performance.now(), code, signal, stateAtEvent: run.state }
      if (run.state === 'starting') {
        this._failStartup(
          run,
          this._error(`Local server exited before becoming ready (code ${code}, signal ${signal || 'none'})`),
        )
      } else if (run.state === 'running') {
        run.state = 'failed'
        this.emit('failure', this._error(`Local server exited unexpectedly (code ${code}, signal ${signal || 'none'})`))
      }
    }
    // A failed exec emits error and close, without an exit event or a PID.
    run.onClose = (code, signal) => {
      run.closed = true
      lifecycle.close = { atMs: performance.now(), code, signal, stateAtEvent: run.state }
      if (!run.exited) run.onExit?.(code, signal, true)
      // Node emits close only after the stdout/stderr pipes have closed. Keep
      // their bounded tail until here, including an exit that raced UI stop.
      run.resolveClose()
      this._cleanup(run)
    }
    run.onMessage = message => {
      if (run.state !== 'starting' || !isMessage(message)) return
      if (message.type === 'error') {
        this._failStartup(
          run,
          this._error(`Local server startup failed: ${String(message.message || 'Unknown error')}`),
        )
        return
      }
      if (message.type !== 'ready') return
      let url: URL | undefined
      try {
        if (typeof message.url === 'string') url = new URL(message.url)
      } catch (_) {
        /* Invalid readiness is handled below. */
      }
      const allowedHost =
        validatedHost?.bindHost && validatedHost.bindHost !== '0.0.0.0' ? validatedHost.bindHost : '127.0.0.1'
      if (
        !url ||
        url.protocol !== 'http:' ||
        (url.hostname !== '127.0.0.1' && url.hostname !== allowedHost && url.hostname !== '0.0.0.0') ||
        Number(url.port) <= 0 ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        url.pathname !== '/' ||
        message.protocolVersion !== LOCAL_AUTHORITY_PROTOCOL_VERSION ||
        message.mapId !== this.mapId
      ) {
        this._failStartup(run, this._error('Local server sent invalid readiness information'))
        return
      }
      if (run.startupTimer) clearTimeout(run.startupTimer)
      run.state = 'running'
      lifecycle.readyAtMs = performance.now()
      let udpUrl: string | undefined
      let udpPort: number | undefined
      if (typeof message.udpUrl === 'string') {
        try {
          const parsedUdp = new URL(message.udpUrl)
          if (
            parsedUdp.protocol === 'udp:' &&
            (parsedUdp.hostname === '127.0.0.1' ||
              parsedUdp.hostname === allowedHost ||
              parsedUdp.hostname === '0.0.0.0') &&
            Number(parsedUdp.port) > 0
          ) {
            udpUrl = `udp://${parsedUdp.hostname}:${parsedUdp.port}`
            udpPort = Number(parsedUdp.port)
          }
        } catch {
          /* Ignore malformed optional UDP URL */
        }
      }
      run.session = {
        url: url.origin,
        ...(udpUrl ? { udpUrl, udpPort } : {}),
        token: ownerToken,
        observerToken,
        protocolVersion: LOCAL_AUTHORITY_PROTOCOL_VERSION,
        pid: child.pid,
        mapId: this.mapId,
      }
      run.resolve({ ...run.session })
    }
    run.onSpawn = () => {
      lifecycle.spawnedAtMs = performance.now()
      lifecycle.pid = child.pid || null
      if (run.state !== 'starting') return
      const isLoopback =
        !validatedHost ||
        validatedHost.bindHost === '127.0.0.1' ||
        validatedHost.bindHost === 'localhost' ||
        validatedHost.bindHost === '::1'
      child.send(
        {
          type: 'start',
          config: {
            dataPath: this.dataPath,
            mapId: this.mapId,
            studioMode: isLoopback,
            ...(validatedHost
              ? {
                  host: validatedHost.bindHost,
                  port: validatedHost.port,
                  dedicated: {
                    bindHost: validatedHost.bindHost,
                    port: validatedHost.port,
                    maxPlayers: validatedHost.maxPlayers,
                    serverName: validatedHost.serverName,
                    ...(validatedHost.password ? { password: validatedHost.password } : {}),
                    allowObservers: validatedHost.allowObservers,
                    pvpEnabled: validatedHost.pvpEnabled,
                    friendlyFire: validatedHost.friendlyFire,
                    saveOnShutdown: true,
                    ...(validatedHost.masterServer ? { masterServer: validatedHost.masterServer } : {}),
                  },
                }
              : {}),
            ...(this.scriptManifestPath ? { scriptManifestPath: this.scriptManifestPath } : {}),
            ...(this.initialScriptFlags ? { initialScriptFlags: this.initialScriptFlags } : {}),
            ...(this.pcMotion ? { pcMotion: this.pcMotion } : {}),
            ...(this.npcAgenda ? { npcMotion: this.npcMotion, npcRun: this.npcRun, npcAgenda: this.npcAgenda } : {}),
            ...(this.nativeCombat ? { nativeCombat: this.nativeCombat } : {}),
            ...(this.nativeCombatAi ? { nativeCombatAi: this.nativeCombatAi } : {}),
            ...(this.checkpointPath ? { checkpointPath: this.checkpointPath } : {}),
            ownerToken,
            observerToken,
          },
        },
        error => {
          if (error && run.state === 'starting')
            this._failStartup(run, this._error(`Unable to configure local server: ${errorMessage(error)}`))
        },
      )
    }
    child.on('error', run.onError)
    child.once('exit', run.onExit)
    child.once('close', run.onClose)
    child.on('message', run.onMessage)
    child.once('spawn', run.onSpawn)
    if (child.stdout) child.stdout.on('data', run.onData)
    if (child.stderr) child.stderr.on('data', run.onData)
    run.startupTimer = setTimeout(() => {
      this._failStartup(run, this._error('Local server startup timed out'))
    }, this._startupTimeout)
    return run.startPromise
  }

  private _failStartup(run: ServerRun, error: Error): void {
    if (run.state !== 'starting') return
    run.state = 'failed'
    if (run.startupTimer) clearTimeout(run.startupTimer)
    this.stop().then(
      () => run.reject(error),
      cleanupError => {
        run.reject(this._error(`${errorMessage(error)}; ${errorMessage(cleanupError)}`))
      },
    )
  }

  private _cleanup(run: ServerRun): void {
    if (this.#profileRun?.run === run) this.#profileRun = undefined
    // Keep ownership and pipe listeners until close. A stopped replica can
    // request host cleanup before the final child stderr chunk is delivered.
    if (!run.closed) return
    if (run.startupTimer) clearTimeout(run.startupTimer)
    const child = run.child
    if (child) {
      if (run.onError) child.off('error', run.onError)
      if (run.onExit) child.off('exit', run.onExit)
      if (run.onClose) child.off('close', run.onClose)
      if (run.onMessage) child.off('message', run.onMessage)
      if (run.onSpawn) child.off('spawn', run.onSpawn)
      if (child.stdout && run.onData) child.stdout.off('data', run.onData)
      if (child.stderr && run.onData) child.stderr.off('data', run.onData)
    }
    if (this._run === run) this._run = null
  }

  stop(): Promise<void> {
    const run = this._run
    if (this._lifecycle && !this._lifecycle.firstStopRequest) {
      this._lifecycle.firstStopRequest = { atMs: performance.now(), stateAtEvent: run?.state || 'stopped' }
    }
    if (!run) return Promise.resolve()
    if (run.stopPromise) return run.stopPromise
    const cancelledStartup = run.state === 'starting'
    run.state = 'stopping'
    if (run.startupTimer) clearTimeout(run.startupTimer)
    run.stopPromise = (async () => {
      if (!run.exited && run.child?.connected) {
        try {
          run.child.send({ type: 'stop' }, () => {})
        } catch (_) {
          /* A closed IPC pipe still needs process cleanup. */
        }
      }
      if (!(await waitForClose(run, this._stopTimeout))) {
        if (!run.exited) run.child?.kill('SIGTERM')
        if (!(await waitForClose(run, this._killTimeout))) {
          if (!run.exited) run.child?.kill('SIGKILL')
          if (!(await waitForClose(run, this._killTimeout)))
            throw this._error('Local server did not close after forced termination')
        }
      }
      this._cleanup(run)
    })()
    run.stopPromise.then(
      () => {
        if (cancelledStartup) run.reject(this._error('Local server startup was cancelled'))
      },
      error => {
        if (cancelledStartup) run.reject(error instanceof Error ? error : this._error(error))
        // Retain ownership so a failed stop can be retried instead of losing the child.
        run.stopPromise = null
      },
    )
    return run.stopPromise
  }
}
